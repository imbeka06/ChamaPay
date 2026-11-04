/**
 * DEVELOPMENT FIXTURES ONLY.
 * These fake accounts/events/contributions stand in for a backend during Phase 2.
 * Keep them out of production paths and clearly label them as demo data.
 * Do not treat these as real users, amounts, or payment records.
 */
import type { Contribution, Event, User } from './models';

export const DEV_USERS: (User & { password: string })[] = [
  {
    id: 'usr_admin_1',
    name: 'Wanjiku Kamau',
    phone: '254712345678',
    role: 'admin',
    password: 'admin123',
  },
  {
    id: 'usr_member_1',
    name: 'Brian Otieno',
    phone: '254723456789',
    role: 'member',
    password: 'member123',
  },
];

export const DEV_EVENTS: Event[] = [
  {
    id: 'evt_1',
    title: 'Harambee — School Fees Drive',
    description: 'Raising funds for the group’s annual school-fees kitty.',
    organizerName: 'Wanjiku Kamau',
    targetKes: 250000,
    deadline: '2026-12-31T23:59:59Z',
    isOpen: true,
    inviteCode: 'CP-HARAMBEE',
    createdAt: '2026-11-01T09:00:00Z',
  },
  {
    id: 'evt_2',
    title: 'Merry-Go-Round — December',
    description: 'Monthly merry-go-round contribution.',
    organizerName: 'Wanjiku Kamau',
    targetKes: 0,
    isOpen: false,
    inviteCode: 'CP-MGR-DEC',
    createdAt: '2026-10-01T09:00:00Z',
  },
];

export const DEV_CONTRIBUTIONS: Contribution[] = [
  {
    id: 'ctb_1',
    eventId: 'evt_1',
    contributorName: 'Brian Otieno',
    phone: '254723456789',
    amountKes: 5000,
    method: 'mpesa',
    status: 'success',
    isManual: false,
    reference: 'RCT7X2K9PL',
    createdAt: '2026-11-02T10:15:00Z',
  },
  {
    id: 'ctb_2',
    eventId: 'evt_1',
    contributorName: 'Amina Yusuf',
    phone: '254711111111',
    amountKes: 10000,
    method: 'cash',
    status: 'success',
    isManual: true,
    recordedBy: 'usr_admin_1',
    createdAt: '2026-11-02T11:40:00Z',
  },
];
