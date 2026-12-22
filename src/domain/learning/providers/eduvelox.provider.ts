import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as crypto from 'crypto';
import {
  EduveloxResponse,
  CreateLearnerRequest,
  CreateLearnerResponse,
  CreateEnrollmentRequest,
  CreateEnrollmentResponse,
  ListCoursesResponse,
  CertificateResponse,
  ListEventsResponse,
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
    method: 'GET' | 'POST',
    path: string,
    data?: unknown,
  ): Promise<EduveloxResponse<T>> {
    const url = `${this.baseUrl}${path}`;
    this.logger.debug(`${method} ${url}`);

    const observable =
      method === 'GET'
        ? this.http.get<EduveloxResponse<T>>(url, { headers: this.headers })
        : this.http.post<EduveloxResponse<T>>(url, data, { headers: this.headers });

    const { data: response } = await firstValueFrom(observable);
    return response;
  }

  // ── Webhook signature verification ──────────────────────────────────────

  /**
   * Verifies an EduVelox webhook signature.
   *
   * Steps:
   *  1. Check `X-Webhook-Timestamp` is within 5 minutes of now.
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

  // ── Learner API ─────────────────────────────────────────────────────────

  async createLearner(externalUserId: string): Promise<EduveloxResponse<CreateLearnerResponse>> {
    return this.request<CreateLearnerResponse>('POST', '/learners', {
      externalUserId,
    } satisfies CreateLearnerRequest);
  }

  // ── Enrollment API ──────────────────────────────────────────────────────

  async createEnrollment(
    learnerId: string,
    courseId: string,
  ): Promise<EduveloxResponse<CreateEnrollmentResponse>> {
    return this.request<CreateEnrollmentResponse>('POST', '/enrollments', {
      learnerId,
      courseId,
    } satisfies CreateEnrollmentRequest);
  }

  // ── Courses API ─────────────────────────────────────────────────────────

  async listCourses(
    page = 0,
    size = 20,
  ): Promise<EduveloxResponse<ListCoursesResponse>> {
    return this.request<ListCoursesResponse>(
      'GET',
      `/courses?page=${page}&size=${Math.min(Math.max(size, 1), 100)}`,
    );
  }

  // ── Certificates API ────────────────────────────────────────────────────

  async getCertificate(certificateId: string): Promise<EduveloxResponse<CertificateResponse>> {
    return this.request<CertificateResponse>('GET', `/certificates/${certificateId}`);
  }

  // ── Events API (for replay) ─────────────────────────────────────────────

  async listFailedEvents(
    page = 0,
    size = 20,
  ): Promise<EduveloxResponse<ListEventsResponse>> {
    return this.request<ListEventsResponse>(
      'GET',
      `/events?status=failed&page=${page}&size=${Math.min(Math.max(size, 1), 100)}`,
    );
  }

  async replayEvent(eventId: string): Promise<EduveloxResponse<unknown>> {
    return this.request<unknown>('POST', `/events/${eventId}/replay`);
  }

  // ── Maintenance ─────────────────────────────────────────────────────────

  /** Evicts stale deduplication entries. Call on a cron schedule. */
  evictStaleDedupEntries(): void {
    this.dedup.evict();
  }
}
