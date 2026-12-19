/**
 * Domain models for ChamaPay. These are aligned with the GUIDELINES §4 / §7 concepts.
 * Financial amounts use integer whole Kenyan Shillings (KES) — no floats — per §7
 * ("integer minor units or another backend-agreed representation"). KES contributions
 * are whole-shilling, so we store `*Kes` as integer shillings.
 */

export interface User {
  id: string;
  name: string;
  /** Normalised E.164 (2547…) or omitted for privacy. */
  phone?: string;
}

export interface Session {
  token: string;
  user: User;
}

/**
 * Payment status model (GUIDELINES §4.4). The mobile client must never mark a
 * payment `success` itself — only the backend, after provider verification, does.
 */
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
  /** Masked in public views. */
  phone?: string;
  /** Whole KES shillings, integer. */
  amountKes: number;
  method: ContributionMethod;
  status: PaymentStatus;
  /** True when an admin recorded it manually (vs provider-confirmed). */
  isManual: boolean;
  /** Stable contributor identity for member contributions. */
  contributorId?: string;
  /** Admin who recorded a manual entry (audit metadata). */
  recordedBy?: string;
  /** Provider/backend reference (never fabricated client-side). */
  reference?: string;
  /** Paystack reference used to reconcile the webhook. */
  paymentReference?: string;
  /** Every Paystack reference tried for this contribution (retries append). */
  paymentReferences?: string[];
  /** M-Pesa receipt number, set only after provider verification. */
  mpesaReceipt?: string;
  /** Provider reason when a charge fails. */
  failureReason?: string;
  /** ISO-8601 provider confirmation timestamp. */
  paidAt?: string;
  /** Organiser who reversed the entry, and why. */
  voidedBy?: string;
  voidReason?: string;
  /** Automatic payout to the organiser's saved destination. */
  payoutStatus?: PayoutStatus;
  payoutReference?: string;
  payoutTransferCode?: string;
  payoutFailureReason?: string;
  payoutAt?: string;
  /** ISO-8601 server timestamp. */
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
  /** Whole KES shillings; 0 / undefined = no target. */
  targetKes?: number;
  /** ISO-8601 deadline, optional. */
  deadline?: string;
  /** Open = contributions accepted (subject to the deadline). */
  isOpen: boolean;
  /** Invite/join code for group members. */
  inviteCode?: string;
  /** The user who organises the event. */
  createdBy?: string;
  createdAt: string;
}
