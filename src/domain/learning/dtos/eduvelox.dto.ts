// ── EduVelox API response shapes ──────────────────────────────────────────
// Based on the OpenAPI 3.0.3 spec for EduVelox Integration API v1.

/** Standard error shape returned by EduVelox on failure. */
export interface EduveloxError {
  code: string;
  message: string;
  details?: Record<string, any>;
}

/**
 * Per the OpenAPI spec:
 *  - Single-entity responses return the entity bare (e.g. GET /courses/{courseId} → Course).
 *  - Paginated-list responses return { data: T[], pagination: Pagination }.
 *  - Error responses return { success: false, error: { code, message } }.
 *
 * Use the appropriate response type per endpoint:
 *  - EntityEndpoint → EduveloxResponse<Entity>
 *  - ListEndpoint   → EduveloxListResponse<Entity>
 */

/** Response shape for a single-entity endpoint (bare entity or error). */
export type EduveloxResponse<T> = T | EduveloxErrorResponse;

/** Response shape for a paginated-list endpoint ({data[], pagination} or error). */
export type EduveloxListResponse<T> = PaginatedData<T> | EduveloxErrorResponse;

/** Shape of an error response from EduVelox. */
export interface EduveloxErrorResponse {
  success: false;
  error: EduveloxError;
}

/** Type guard: true if the response is an error. */
export function isEduveloxError<T>(res: EduveloxResponse<T> | EduveloxListResponse<T>): res is EduveloxErrorResponse {
  return (res as any)?.success === false;
}

// ── Pagination ────────────────────────────────────────────────────────────

export interface Pagination {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface PaginatedData<T> {
  data: T[];
  pagination: Pagination;
}

// ── Courses ───────────────────────────────────────────────────────────────

export interface CourseCategory {
  slug: string;
  name: string;
}

export interface Course {
  courseId: string;
  code: string | null;
  title: string;
  description: string | null;
  category: string | null;
  categories: CourseCategory[];
  durationMinutes: number | null;
  certification: boolean;
  validityMonths: number | null;
  isActive: boolean;
  status: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED' | 'DISCONTINUED';
  externalEnrollment: boolean;
  priceType: 'FREE' | 'PAID';
  price: number;
  currency: string;
  courseUrl: string;
  updatedAt: string;
}

// ── Learners ──────────────────────────────────────────────────────────────

export interface LearnerInput {
  externalUserId: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string;
  metadata?: Record<string, any>;
  sendWelcomeEmail?: boolean;
}

export interface Learner {
  learnerId: string;
  externalUserId: string;
  status: 'ACTIVE' | 'BLOCKED';
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string | null;
  metadata: Record<string, any>;
  createdAt: string;
  updatedAt: string;
  created?: boolean;
}

// ── Enrollments ───────────────────────────────────────────────────────────

export interface EnrollmentAssessment {
  status: 'NOT_REQUIRED' | 'PENDING' | 'PASSED' | 'FAILED';
  required?: number;
  passed?: number;
}

export interface EnrollmentCertificate {
  status: 'NONE' | 'PENDING' | 'VALID' | 'EXPIRED' | 'REVOKED';
  certificateId?: string | null;
}

export interface Enrollment {
  enrollmentId: string;
  learnerId: string;
  externalUserId: string;
  courseId: string;
  courseTitle: string;
  externalReference: string | null;
  status: 'ENROLLED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  progressPercentage: number;
  enrolledAt: string;
  completedAt: string | null;
  courseUrl: string;
  access: 'OPEN' | 'PAYMENT_REQUIRED';
  assessment: EnrollmentAssessment;
  certificate: EnrollmentCertificate;
  created?: boolean;
}

export interface CreateEnrollmentPayload {
  learnerId: string;
  courseId: string;
  externalReference?: string;
}

// ── Certificates ──────────────────────────────────────────────────────────

export interface Certificate {
  certificateId: string;
  certificateNumber: string;
  learnerId: string;
  externalUserId: string;
  courseId: string;
  courseTitle: string;
  issuer: string;
  status: 'VALID' | 'EXPIRED' | 'REVOKED';
  issuedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  revocationReason: string | null;
  certificateUrl: string;
  verificationUrl: string;
}

// ── Events ────────────────────────────────────────────────────────────────

export interface EduveloxEvent {
  eventId: string;
  eventType: string;
  occurredAt: string;
  deliveryStatus: 'PENDING' | 'DELIVERED' | 'FAILED';
  attempts: number;
  lastAttemptAt: string | null;
  nextAttemptAt: string | null;
  deliveredAt: string | null;
  data: Record<string, any>;
}

// ── Webhook payloads ──────────────────────────────────────────────────────

/** The body of the webhook POST (parsed JSON). */
export interface EduveloxWebhookPayload {
  eventId: string;
  eventType: string;
  timestamp: string;
  data: Record<string, any>;
}

export interface EnrollmentCreatedData {
  learnerId: string;
  externalUserId: string;
  courseId: string;
  courseUrl: string;
  enrollmentId: string;
}

export interface ProgressUpdatedData {
  learnerId: string;
  externalUserId: string;
  courseId: string;
  enrollmentId: string;
  progress: number;
}

export interface CourseCompletedData {
  learnerId: string;
  externalUserId: string;
  courseId: string;
  enrollmentId: string;
  completedAt: string;
}

export interface EnrollmentCancelledData {
  learnerId: string;
  externalUserId: string;
  courseId: string;
  enrollmentId: string;
}

export interface AssessmentResultData {
  learnerId: string;
  externalUserId: string;
  courseId: string;
  enrollmentId: string;
  passed: boolean;
  score?: number;
}

export interface CertificateData {
  learnerId: string;
  externalUserId: string;
  courseId: string;
  enrollmentId: string;
  certificateId: string;
  certificateNumber?: string;
  status: string;
  issuedAt?: string;
  expiresAt?: string;
}
