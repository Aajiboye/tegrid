import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as crypto from 'crypto';
import {
  EduveloxResponse,
  PaginatedData,
  Course,
  LearnerInput,
  Learner,
  CreateEnrollmentPayload,
  Enrollment,
  Certificate,
  EduveloxEvent,
} from '../dtos/eduvelox.dto';

/**
 * Minimal in-memory deduplication store for webhook event IDs.
 * Entries expire after the TTL (default 1 hour) to prevent unbounded growth.
 */
class DedupStore {
  private readonly store = new Map<string, number>();

  /** Returns true if `eventId` has already been processed. */
  has(eventId: string): boolean {
    return this.store.has(eventId);
  }

  /** Marks `eventId` as processed with the current timestamp. */
  set(eventId: string): void {
    this.store.set(eventId, Date.now());
  }

  /** Evicts entries older than `ttlMs`. Call periodically. */
  evict(ttlMs = 3_600_000): void {
    const cutoff = Date.now() - ttlMs;
    for (const [key, ts] of this.store) {
      if (ts < cutoff) this.store.delete(key);
    }
  }
}

@Injectable()
export class EduveloxProvider {
  private readonly logger = new Logger(EduveloxProvider.name);
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly webhookSecret: string;
  private readonly dedup = new DedupStore();

  constructor(
    private readonly config: ConfigService,
    private readonly http: HttpService,
  ) {
    this.baseUrl = this.config.get<string>('eduvelox.baseUrl') || '';
    this.apiKey = this.config.get<string>('eduvelox.apiKey') || '';
    this.webhookSecret = this.config.get<string>('eduvelox.webhookSecret') || '';
  }

  // ── Private helpers ─────────────────────────────────────────────────────

  private get headers() {
    return {
      Authorization: `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
    };
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    data?: unknown,
  ): Promise<EduveloxResponse<T>> {
    const url = `${this.baseUrl}${path}`;
    this.logger.debug(`${method} ${url}`);

    const observable = (() => {
      switch (method) {
        case 'GET':
          return this.http.get<EduveloxResponse<T>>(url, { headers: this.headers });
        case 'POST':
          return this.http.post<EduveloxResponse<T>>(url, data, { headers: this.headers });
        case 'PATCH':
          return this.http.patch<EduveloxResponse<T>>(url, data, { headers: this.headers });
        case 'DELETE':
          return this.http.delete<EduveloxResponse<T>>(url, { headers: this.headers });
      }
    })();

    const { data: response } = await firstValueFrom(observable);
    return response;
  }

  // ── Webhook signature verification ──────────────────────────────────────

  /**
   * Verifies an EduVelox webhook signature.
   *
   * Headers from EduVelox:
   *   X-Webhook-Id: <eventId>
   *   X-Webhook-Event: <eventType>
   *   X-Webhook-Timestamp: <unix seconds>
   *   X-Webhook-Signature: sha256=<hex>
   *
   * Steps:
   *  1. Check timestamp is within 5 minutes of now.
   *  2. Compute HMAC-SHA256 of `<timestamp>.<rawBody>` using the shared secret.
   *  3. Compare the result with `sha256=<expected>` using constant-time comparison.
   *  4. Skip if `eventId` has already been processed (deduplication).
   *
   * @returns `{ valid, eventId }` where `valid` is true when the signature passes.
   */
  verifyWebhookSignature(
    rawBody: string,
    signatureHeader: string,
    timestampHeader: string,
    eventId: string,
  ): { valid: boolean; eventId: string } {
    // 1. Timestamp freshness check (5-minute window)
    const now = Math.floor(Date.now() / 1000);
    const ts = parseInt(timestampHeader, 10);
    if (Number.isNaN(ts) || Math.abs(now - ts) > 300) {
      this.logger.warn(`Webhook timestamp expired or invalid: ${timestampHeader}`);
      return { valid: false, eventId };
    }

    // 2. Compute expected signature
    const payload = `${timestampHeader}.${rawBody}`;
    const expected = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(payload)
      .digest('hex');

    // 3. Extract the sha256=... value from the header
    const received = signatureHeader?.replace(/^sha256=/, '');

    if (!received || received.length !== expected.length) {
      return { valid: false, eventId };
    }

    // Constant-time comparison
    const valid = crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected));

    if (!valid) {
      this.logger.warn(`Webhook signature mismatch for event ${eventId}`);
      return { valid: false, eventId };
    }

    // 4. Deduplication
    if (this.dedup.has(eventId)) {
      this.logger.warn(`Duplicate webhook event ignored: ${eventId}`);
      return { valid: false, eventId };
    }

    this.dedup.set(eventId);
    return { valid: true, eventId };
  }

  // ── Utility ────────────────────────────────────────────────────────────

  /** GET /ping — check that the API key works. */
  async ping(): Promise<EduveloxResponse<Record<string, any>>> {
    return this.request('GET', '/ping');
  }

  // ── Learner API ─────────────────────────────────────────────────────────

  /** POST /learners — create or retrieve a learner by externalUserId. */
  async createLearner(input: LearnerInput): Promise<EduveloxResponse<Learner>> {
    return this.request<Learner>('POST', '/learners', input);
  }

  /** GET /learners — list learners, optionally filter by externalUserId. */
  async listLearners(
    externalUserId?: string,
    page = 0,
    size = 20,
  ): Promise<EduveloxResponse<PaginatedData<Learner>>> {
    const params = `?page=${page}&size=${Math.min(Math.max(size, 1), 100)}${
      externalUserId ? `&externalUserId=${encodeURIComponent(externalUserId)}` : ''
    }`;
    return this.request<PaginatedData<Learner>>('GET', `/learners${params}`);
  }

  /** GET /learners/{learnerId} — retrieve one learner. */
  async getLearner(learnerId: string): Promise<EduveloxResponse<Learner>> {
    return this.request<Learner>('GET', `/learners/${learnerId}`);
  }

  /** PATCH /learners/{learnerId} — update a learner's profile or metadata. */
  async updateLearner(
    learnerId: string,
    input: Partial<LearnerInput>,
  ): Promise<EduveloxResponse<Learner>> {
    return this.request<Learner>('PATCH', `/learners/${learnerId}`, input);
  }

  // ── Enrollment API ──────────────────────────────────────────────────────

  /** POST /enrollments — enrol a learner in a course. */
  async createEnrollment(
    payload: CreateEnrollmentPayload,
  ): Promise<EduveloxResponse<Enrollment>> {
    return this.request<Enrollment>('POST', '/enrollments', payload);
  }

  /** GET /enrollments/{enrollmentId} — retrieve an enrolment. */
  async getEnrollment(enrollmentId: string): Promise<EduveloxResponse<Enrollment>> {
    return this.request<Enrollment>('GET', `/enrollments/${enrollmentId}`);
  }

  /** DELETE /enrollments/{enrollmentId} — cancel an enrolment that is not yet completed. */
  async cancelEnrollment(enrollmentId: string): Promise<EduveloxResponse<Enrollment>> {
    return this.request<Enrollment>('DELETE', `/enrollments/${enrollmentId}`);
  }

  /** GET /learners/{learnerId}/enrollments — list a learner's enrolments. */
  async listLearnerEnrollments(
    learnerId: string,
    page = 0,
    size = 20,
  ): Promise<EduveloxResponse<PaginatedData<Enrollment>>> {
    return this.request<PaginatedData<Enrollment>>(
      'GET',
      `/learners/${learnerId}/enrollments?page=${page}&size=${Math.min(Math.max(size, 1), 100)}`,
    );
  }

  // ── Courses API ─────────────────────────────────────────────────────────

  /** GET /courses — list available courses. */
  async listCourses(
    params?: {
      category?: string;
      includeInactive?: boolean;
      page?: number;
      size?: number;
    },
  ): Promise<EduveloxResponse<PaginatedData<Course>>> {
    const { category, includeInactive, page = 0, size = 20 } = params || {};
    const query = new URLSearchParams();
    query.set('page', String(page));
    query.set('size', String(Math.min(Math.max(size, 1), 100)));
    if (category) query.set('category', category);
    if (includeInactive) query.set('includeInactive', 'true');
    return this.request<PaginatedData<Course>>('GET', `/courses?${query.toString()}`);
  }

  /** GET /courses/{courseId} — retrieve one course. */
  async getCourse(courseId: string): Promise<EduveloxResponse<Course>> {
    return this.request<Course>('GET', `/courses/${courseId}`);
  }

  // ── Certificates API ────────────────────────────────────────────────────

  /** GET /certificates/{certificateId} — retrieve and verify a certificate. */
  async getCertificate(certificateId: string): Promise<EduveloxResponse<Certificate>> {
    return this.request<Certificate>('GET', `/certificates/${certificateId}`);
  }

  /** GET /learners/{learnerId}/certificates — list a learner's certificates. */
  async listLearnerCertificates(
    learnerId: string,
    page = 0,
    size = 20,
  ): Promise<EduveloxResponse<PaginatedData<Certificate>>> {
    return this.request<PaginatedData<Certificate>>(
      'GET',
      `/learners/${learnerId}/certificates?page=${page}&size=${Math.min(Math.max(size, 1), 100)}`,
    );
  }

  // ── Events API (for replay & missed events) ─────────────────────────────

  /** GET /events — list events with optional filters. */
  async listEvents(
    params?: {
      status?: 'pending' | 'delivered' | 'failed';
      eventType?: string;
      since?: string;
      page?: number;
      size?: number;
    },
  ): Promise<EduveloxResponse<PaginatedData<EduveloxEvent>>> {
    const { status, eventType, since, page = 0, size = 20 } = params || {};
    const query = new URLSearchParams();
    query.set('page', String(page));
    query.set('size', String(Math.min(Math.max(size, 1), 100)));
    if (status) query.set('status', status);
    if (eventType) query.set('eventType', eventType);
    if (since) query.set('since', since);
    return this.request<PaginatedData<EduveloxEvent>>(
      'GET',
      `/events?${query.toString()}`,
    );
  }

  /** GET /events/{eventId} — retrieve one event. */
  async getEvent(eventId: string): Promise<EduveloxResponse<EduveloxEvent>> {
    return this.request<EduveloxEvent>('GET', `/events/${eventId}`);
  }

  /** POST /events/{eventId}/replay — send an event to the webhook again, now. */
  async replayEvent(eventId: string): Promise<EduveloxResponse<EduveloxEvent>> {
    return this.request<EduveloxEvent>('POST', `/events/${eventId}/replay`);
  }

  // ── Maintenance ─────────────────────────────────────────────────────────

  /** Evicts stale deduplication entries. Call on a cron schedule. */
  evictStaleDedupEntries(): void {
    this.dedup.evict();
  }
}
