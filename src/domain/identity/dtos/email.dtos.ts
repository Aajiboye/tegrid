// ─── Auth Emails ─────────────────────────────────────────────────────────────

export class UserWelcomeEmail {
  to: string;
  subject: string;
  otp: string;
  name: string;
}

export class ForgotPassword {
  to: string;
  subject: string;
  otp: string;
  name: string;
}

export class PhoneVerificationEmail {
  to: string;
  subject: string;
  otp: string;
  name: string;
}

// ─── Job / Quotation Emails ──────────────────────────────────────────────────

export class JobQuotationReceivedEmail {
  to: string;
  subject: string;
  name: string;
  jobTitle: string;
  quoteId: string;
  amount: number;
  currency: string;
  cta_url: string;
}

export class JobQuotationAcceptedEmail {
  to: string;
  subject: string;
  name: string;
  jobTitle: string;
  quoteId: string;
  amount: number;
  currency: string;
}

export class JobContractStartedEmail {
  to: string;
  subject: string;
  name: string;
  jobTitle: string;
  tradePersonName: string;
  amount: number;
  currency: string;
}

export class JobCompletedEmail {
  to: string;
  subject: string;
  name: string;
  jobTitle: string;
  completedAt: string;
  amount: number;
  currency: string;
  completionMessage: string;
  cta_url?: string;
  cta_text?: string;
}

// ─── Store Order Emails ──────────────────────────────────────────────────────

export class OrderConfirmationEmail {
  to: string;
  subject: string;
  name: string;
  orderNumber: string;
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  currency: string;
  orderUrl: string;
}

export class OrderShippedEmail {
  to: string;
  subject: string;
  name: string;
  orderNumber: string;
  carrier?: string;
  trackingNumber?: string;
  shippingAddress: string;
  orderUrl: string;
}

export class OrderDeliveredEmail {
  to: string;
  subject: string;
  name: string;
  orderNumber: string;
  deliveredAt: string;
  totalAmount: number;
  currency: string;
}

// ─── KYC Emails ──────────────────────────────────────────────────────────────

export class KycApprovedEmail {
  to: string;
  subject: string;
  name: string;
  additionalMessage?: string;
  cta_url?: string;
  cta_text?: string;
}

export class KycRejectedEmail {
  to: string;
  subject: string;
  name: string;
  rejectionReason: string;
  cta_url?: string;
  cta_text?: string;
}

// ─── Community Emails ────────────────────────────────────────────────────────

export class GroupInviteEmail {
  to: string;
  subject: string;
  name: string;
  inviteLink: string;
  groupName: string;
}

// ─── Admin Emails ────────────────────────────────────────────────────────────

export class ComplaintFiledEmail {
  to: string;
  subject: string;
  complaintId: string;
  category: string;
  complainantName: string;
  jobTitle: string;
  description: string;
  cta_url?: string;
}

// ─── LMS Emails ──────────────────────────────────────────────────────────────

export class LmsRegisteredEmail {
  to: string;
  subject: string;
  name: string;
  cta_url?: string;
  cta_text?: string;
}
