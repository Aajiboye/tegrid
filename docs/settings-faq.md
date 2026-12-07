# Settings & FAQ Module

## Overview

This document describes the Settings and FAQ modules added to TradeExpertGrid.

---

## Settings Module

The Settings module provides per-user notification toggles and privacy/terms switches. Settings are stored as an **embedded sub-document** directly on the `HomeOwner` and `TradePerson` user records — no separate collection is needed.

### Structure

```typescript
interface UserSettings {
  notifications: {
    jobUpdates: boolean;          // Get notifications for new job submissions
    quoteAlerts: boolean;         // Get notifications when new quotation is submitted
    messages: boolean;            // Notifications for new messages and replies
    reviewsAndRatings: boolean;   // Notification for reviews
  };
  privacy: {
    shareLocation: boolean;       // Allow sharing of location for job discovery
    publicProfile: boolean;       // Make your profile visible to other users
    usageAnalytics: boolean;      // Share your app usage data with us
  };
}
```

### Default Values

All settings default to **`true`**, preserving backwards compatibility with existing users.

### API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/v1/settings/defaults` | None | Get default settings values |
| `GET` | `/v1/settings` | AuthGuard | Get current user's settings |
| `PATCH` | `/v1/settings` | AuthGuard | Update settings (partial update) |

### Where Each Setting Takes Effect

#### 1. `notifications.jobUpdates`
When **OFF**: Trade persons will NOT receive `JOB_MATCHED` push notifications when:
- A homeowner creates a private job assigned to them
- A new public job is posted near their location matching their trade category

**Gated in:**
- `src/domain/jobs/services/jobs.service.ts` — both the private-job notification (line ~134) and the public-job nearby notification loop (line ~169) check `settingsChecker.canNotify(userId, 'TRADESPERSON', 'jobUpdates')` before sending.

#### 2. `notifications.quoteAlerts`
When **OFF**: Trade persons will NOT receive notifications for:
- `QUOTE_APPROVED` / `QUOTE_REJECTED` (admin review decision)
- `QUOTE_ACCEPTED` (homeowner accepted quote)
- `QUOTE_REJECTED` (homeowner rejected quote)
- `QUOTE_PAID` (homeowner paid for quote)
- `PAYMENT_RELEASED` (admin released payment)

**Gated in:**
- `src/domain/jobs/services/job-request-quotation.service.ts` — all 5 notification calls check `settingsChecker.canNotify(tradePersonId, 'TRADESPERSON', 'quoteAlerts')`.

#### 3. `notifications.messages`
When **OFF**: Recipients will NOT receive `NEW_MESSAGE` push notifications when a new message is sent to them.

**Gated in:**
- `src/domain/messaging/services/messaging.service.ts` — `createMessageNotification()` checks `settingsChecker.canNotify(recipientId, recipientType, 'messages')` before sending.

#### 4. `notifications.reviewsAndRatings`
When **OFF**: Trade persons will NOT receive `NEW_REVIEW` push notifications when a homeowner submits a review.

**Gated in:**
- `src/domain/jobs/services/job-request-quotation.service.ts` — `createReview()` checks `settingsChecker.canNotify(tradePersonId, 'TRADESPERSON', 'reviewsAndRatings')` before sending the new `NEW_REVIEW` notification.

#### 5. `privacy.shareLocation`
When **OFF**: Trade persons listing jobs via `GET /v1/jobs` will NOT use their KYC profile location for geospatial filtering. They will fall back to only seeing private jobs explicitly assigned to them.

**Gated in:**
- `src/domain/jobs/services/jobs.service.ts` — `listForUser()` checks `settingsChecker.hasPrivacy(userId, 'TRADESPERSON', 'shareLocation')` before fetching KYC profile location coordinates for geo-filtering.

#### 6. `privacy.publicProfile`
When **OFF**: Trade persons will NOT appear in the public trade person directory (`GET /v1/trade-persons`).

**Gated in:**
- `src/domain/identity/services/trade-person-kyc.service.ts` — `listApprovedTradePersons()` filters out profiles where `user.settings.privacy.publicProfile === false`.

#### 7. `privacy.usageAnalytics`
When **OFF**: No analytics collection is currently implemented. This field is reserved for future use when analytics tracking is added. The consent flag is stored and ready.

### Example Requests

**Get current settings:**
```bash
GET /v1/settings
Authorization: Bearer <token>
```

**Disable job update notifications:**
```bash
PATCH /v1/settings
Content-Type: application/json
Authorization: Bearer <token>

{
  "notifications": {
    "jobUpdates": false
  }
}
```

**Disable location sharing:**
```bash
PATCH /v1/settings
Content-Type: application/json
Authorization: Bearer <token>

{
  "privacy": {
    "shareLocation": false
  }
}
```

**Restore all defaults:**
```bash
PATCH /v1/settings
Content-Type: application/json
Authorization: Bearer <token>

{
  "notifications": {
    "jobUpdates": true,
    "quoteAlerts": true,
    "messages": true,
    "reviewsAndRatings": true
  },
  "privacy": {
    "shareLocation": true,
    "publicProfile": true,
    "usageAnalytics": true
  }
}
```

### Backwards Compatibility

- All new settings default to `true`
- Existing user documents without the `settings` field return defaults (`true` for everything)
- The `SettingsCheckerService.canNotify()` and `hasPrivacy()` methods return `true` on any error or missing data
- No migration is needed — Mongoose schema-on-write handles the default

---

## FAQ Module

### Model

```typescript
interface FAQ {
  _id: ObjectId;
  question: string;
  answer: string;
  category: string;     // e.g. 'general', 'payments', 'kyc', 'jobs'
  sortOrder: number;    // For ordering display
  isPublished: boolean; // For draft/publish workflow
}
```

### API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/v1/faqs` | None | List published FAQs (optional `?category=` filter) |
| `GET` | `/v1/faqs/:id` | None | Get FAQ detail |
| `POST` | `/v1/admin/faqs` | Admin | Create FAQ |
| `GET` | `/v1/admin/faqs` | Admin | List all FAQs (including unpublished) |
| `GET` | `/v1/admin/faqs/:id` | Admin | Get FAQ detail |
| `PATCH` | `/v1/admin/faqs/:id` | Admin | Update FAQ |
| `DELETE` | `/v1/admin/faqs/:id` | Admin | Delete FAQ |

### Query Parameters

**`GET /v1/faqs`** and **`GET /v1/admin/faqs`**:
| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `category` | string | — | Filter by category |
| `page` | number | 1 | Page number |
| `size` | number | 20 | Items per page |

### Example Requests

**List published FAQs:**
```bash
GET /v1/faqs?category=jobs&page=1&size=20
```

**Create FAQ (Admin):**
```bash
POST /v1/admin/faqs
Content-Type: application/json
Authorization: Bearer <admin-token>

{
  "question": "How do I create a job request?",
  "answer": "Log in to your account, navigate to Posts, and click Create Job Request.",
  "category": "jobs",
  "sortOrder": 1
}
```

---

## Files Created

| File | Purpose |
|------|---------|
| `src/domain/settings/settings.module.ts` | Module registration |
| `src/domain/settings/controllers/settings.controller.ts` | Settings API routes (GET/PATCH) |
| `src/domain/settings/controllers/faq.controller.ts` | Public FAQ routes |
| `src/domain/settings/controllers/admin-faq.controller.ts` | Admin FAQ CRUD routes |
| `src/domain/settings/services/settings.service.ts` | Settings read/update logic |
| `src/domain/settings/services/settings-checker.service.ts` | Lightweight settings gating helper |
| `src/domain/settings/services/faq.service.ts` | FAQ CRUD logic |
| `src/domain/settings/models/faq.model.ts` | FAQ Mongoose schema |
| `src/domain/settings/repositories/faq.repo.ts` | FAQ database operations |
| `src/domain/settings/dtos/update-settings.dto.ts` | Settings update DTO |
| `src/domain/settings/dtos/default-settings.ts` | Default settings constants |
| `src/domain/settings/dtos/faq.dto.ts` | FAQ create/update/list DTOs |

## Files Modified

| File | Change |
|------|--------|
| `src/domain/identity/models/trade-person-user.model.ts` | Added `settings` sub-document |
| `src/domain/identity/models/home-owner-user.model.ts` | Added `settings` sub-document |
| `src/domain/notifications/models/notification.model.ts` | Added `'NEW_REVIEW'` to NotificationType |
| `src/domain/jobs/services/jobs.service.ts` | Injectable + gated JOB_MATCHED notifications on `jobUpdates` setting; gated location-based job discovery on `shareLocation` setting |
| `src/domain/jobs/services/job-request-quotation.service.ts` | Injected SettingsCheckerService; gated 5 quote notifications on `quoteAlerts`; added NEW_REVIEW notification gated on `reviewsAndRatings` |
| `src/domain/messaging/services/messaging.service.ts` | Injected SettingsCheckerService; gated NEW_MESSAGE on `messages` setting |
| `src/domain/identity/services/trade-person-kyc.service.ts` | Filtered out trade persons with `publicProfile: false` from directory |
| `src/app.module.ts` | Registered `SettingsModule` |
| `postman/missing-apis.collection.json` | Added 15. Settings folder (7 endpoints) and 16. FAQ folder (6 endpoints) |
