import { config } from '../config';
import type { Contribution, Event, Membership, User } from '../types';
import { hashPassword } from '../services/auth.service';

/** Seed data created on first run. Dev-only — replace with real onboarding later. */
export function seedDb(): {
  users: User[];
  events: Event[];
  contributions: Contribution[];
  memberships: Membership[];
} {
  const now = new Date().toISOString();

  const users: User[] = [
    {
      id: 'usr_admin_1',
      name: config.seed.adminName,
      phone: config.seed.adminPhone,
      role: 'admin',
      passwordHash: hashPassword(config.seed.adminPassword),
    },
    {
      id: 'usr_member_1',
      name: config.seed.memberName,
      phone: config.seed.memberPhone,
      role: 'member',
      passwordHash: hashPassword(config.seed.memberPassword),
    },
  ];

  const events: Event[] = [
    {
      id: 'evt_1',
      title: 'Harambee — School Fees Drive',
      description: 'Raising funds for the group’s annual school-fees kitty.',
      organizerName: config.seed.adminName,
      targetKes: 250000,
      deadline: '2026-12-31T23:59:59Z',
      isOpen: true,
      inviteCode: 'CP-HARAMBEE',
      createdBy: 'usr_admin_1',
      createdAt: now,
    },
    {
      id: 'evt_2',
      title: 'Merry-Go-Round — December',
      description: 'Monthly merry-go-round contribution.',
      organizerName: config.seed.adminName,
      targetKes: 0,
      isOpen: false,
      inviteCode: 'CP-MGR-DEC',
      createdBy: 'usr_admin_1',
      createdAt: now,
    },
  ];

  const memberships: Membership[] = [
    { id: 'mem_seed_1', eventId: 'evt_1', userId: 'usr_member_1', joinedAt: now },
    { id: 'mem_seed_2', eventId: 'evt_2', userId: 'usr_member_1', joinedAt: now },
  ];

  const contributions: Contribution[] = [
    {
      id: 'ctb_1',
      eventId: 'evt_1',
      contributorName: config.seed.memberName,
      phone: config.seed.memberPhone,
      amountKes: 5000,
      method: 'mpesa',
      status: 'success',
      isManual: false,
      contributorId: 'usr_member_1',
      reference: 'RCT7X2K9PL',
      mpesaReceipt: 'RCT7X2K9PL',
      paidAt: now,
      createdAt: now,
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
      paidAt: now,
      createdAt: now,
    },
  ];

  return { users, events, contributions, memberships };
}
