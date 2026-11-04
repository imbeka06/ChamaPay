export type Role = 'admin' | 'member';

export interface User {
  id: string;
  name: string;
  /** Normalised E.164 (2547…). */
  phone: string;
  role: Role;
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
  recordedBy?: string;
  reference?: string;
  /** M-Pesa STK push id — used to reconcile the webhook. */
  checkoutRequestId?: string;
  /** M-Pesa receipt number, set only after provider verification. */
  mpesaReceipt?: string;
  createdAt: string;
}

export interface Event {
  id: string;
  title: string;
  description?: string;
  organizerName?: string;
  targetKes?: number;
  deadline?: string;
  isOpen: boolean;
  inviteCode?: string;
  createdAt: string;
}

/** Public user shape — never leak the password hash. */
export type PublicUser = Omit<User, 'passwordHash'>;
