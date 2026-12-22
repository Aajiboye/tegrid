// ── EduVelox API response shapes ──────────────────────────────────────────

/** Standard error shape returned by EduVelox on failure. */
export interface EduveloxError {
  code: string;
  message: string;
}

/** Wrapper for every EduVelox API response. */
export interface EduveloxResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: EduveloxError;
}

// ── Learners ──────────────────────────────────────────────────────────────

export interface CreateLearnerRequest {
  externalUserId: string;
}

export interface CreateLearnerResponse {
  learnerId: string;
}

// ── Enrollments ───────────────────────────────────────────────────────────

export interface CreateEnrollmentRequest {
  learnerId: string;
  courseId: string;
}

export interface CreateEnrollmentResponse {
  courseUrl: string;
}

// ── Courses ───────────────────────────────────────────────────────────────

export interface EduveloxCourse {
  id: string;
  title: string;
  description?: string;
  duration?: number;
  imageUrl?: string;
}

export interface ListCoursesResponse {
  courses: EduveloxCourse[];
  total: number;
  page: number;
  size: number;
}

// ── Certificates ──────────────────────────────────────────────────────────

export interface CertificateResponse {
  id: string;
  learnerId: string;
  courseId: string;
  status: string;
  issuedAt: string;
  expiresAt?: string;
  url?: string;
}

// ── Events (for replay) ───────────────────────────────────────────────────

export interface EduveloxEvent {
  id: string;
  type: string;
  status: string;
  createdAt: string;
}

export interface ListEventsResponse {
  events: EduveloxEvent[];
  total: number;
  page: number;
  size: number;
}

// ── Webhook payloads ──────────────────────────────────────────────────────

export interface EduveloxWebhookPayload {
  eventId: string;
  eventType: string;
  timestamp: string;
  data: Record<string, any>;
}

export interface EnrollmentCreatedData {
  learnerId: string;
  courseId: string;
  courseUrl: string;
  enrollmentId: string;
}

export interface ProgressUpdatedData {
  learnerId: string;
  courseId: string;
  enrollmentId: string;
  progress: number;
}

export interface CourseCompletedData {
  learnerId: string;
  courseId: string;
  enrollmentId: string;
  completedAt: string;
}

export interface EnrollmentCancelledData {
  learnerId: string;
  courseId: string;
  enrollmentId: string;
}

export interface AssessmentResultData {
  learnerId: string;
  courseId: string;
  enrollmentId: string;
  passed: boolean;
  score?: number;
}

export interface CertificateData {
  learnerId: string;
  courseId: string;
  certificateId: string;
  status: string;
  issuedAt?: string;
  expiresAt?: string;
  url?: string;
}
