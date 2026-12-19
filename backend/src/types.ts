export interface User {
  id: string;
  name: string;
  /** Normalised E.164 (2547…). */
  phone: string;
  passwordHash: string;
}

export type PaymentStatus =
  | 'initiated'
  | 'pending'
  | 'processing'
  | 'success'
  | 'failed'
  | 'cancelled'
  | 'reversed';

export type ContributionMethod = 'mpesa' | 'cash' | 'bank';

export interface Contribution {
  id: string;
  eventId: string;
  contributorName: string;
  phone?: string;
  /** Whole KES shillings, integer. */
  amountKes: number;
  method: ContributionMethod;
  status: PaymentStatus;
  isManual: boolean;
  /** Stable contributor identity: the signed-in user for member contributions. */
  contributorId?: string;
  recordedBy?: string;
  reference?: string;
  /** Paystack transaction reference used to reconcile the charge/webhook. */
  paymentReference?: string;
  /** Every Paystack reference tried for this contribution (retries append). */
  paymentReferences?: string[];
  /** M-Pesa receipt number, set only after provider verification. */
  mpesaReceipt?: string;
  /** Human-readable provider reason for a failed/cancelled charge. */
  failureReason?: string;
  /** ISO-8601 timestamp of provider confirmation. */
  paidAt?: string;
  /** Admin who reversed/voided the entry, and why. */
  voidedBy?: string;
  voidReason?: string;
  /** Automatic payout to the organiser's saved destination. */
  payoutStatus?: PayoutStatus;
  /** Paystack transfer reference (same on every retry, prevents double pay). */
  payoutReference?: string;
  payoutTransferCode?: string;
  payoutFailureReason?: string;
  payoutAt?: string;
  createdAt: string;
}

export type PayoutMethod = 'mpesa' | 'paybill' | 'till' | 'bank';

export type PayoutStatus =
  | 'awaiting_details'
  | 'pending'
  | 'processing'
  | 'success'
  | 'failed';

export interface Event {
  id: string;
  title: string;
  description?: string;
  organizerName?: string;
  targetKes?: number;
  deadline?: string;
  isOpen: boolean;
  inviteCode?: string;
  /** The user who organises the event. */
  createdBy?: string;
  /** Where the organiser collects the group's money. */
  payoutMethod?: PayoutMethod;
  /** Normalised 254… number for M-Pesa payouts. */
  payoutMpesaPhone?: string;
  /** M-Pesa Paybill number, plus the account number to quote (optional). */
  payoutPaybillNumber?: string;
  payoutPaybillAccount?: string;
  /** M-Pesa Till (buy goods) number. */
  payoutTillNumber?: string;
  payoutBankName?: string;
  payoutBankAccountName?: string;
  payoutBankAccountNumber?: string;
  /** Cached Paystack transfer recipient for the current payout details. */
  payoutRecipientCode?: string;
  payoutRecipientKey?: string;
  createdAt: string;
}

/** A member's link to an event (created by redeeming the invite code). */
export interface Membership {
  id: string;
  eventId: string;
  userId: string;
  joinedAt: string;
}

/** Public user shape — never leak the password hash. */
export type PublicUser = Omit<User, 'passwordHash'>;
