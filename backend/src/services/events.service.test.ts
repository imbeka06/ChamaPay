import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { setDbForTests } from '../db/store';
import {
  createContribution,
  createEvent,
  createManualContribution,
  deleteEvent,
  findEventByInviteCode,
  getEvent,
  hasDeadlinePassed,
  canManageEvent,
  canViewEvent,
  isAcceptingContributions,
  isEventMember,
  joinEvent,
  listEventsForUser,
  publicContribution,
  updateEvent,
  voidContribution,
} from './events.service';

function reset(): void {
  setDbForTests({ users: [], events: [], contributions: [], memberships: [] });
}

const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const past = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

describe('events', () => {
  beforeEach(reset);

  it('creates an open event with a generated invite code', () => {
    const event = createEvent({ title: '  School Fees  ' });
    assert.equal(event.title, 'School Fees');
    assert.equal(event.isOpen, true);
    assert.match(event.inviteCode ?? '', /^CP-[A-Z0-9]{6}$/);
  });

  it('finds events by invite code case-insensitively', () => {
    const event = createEvent({ title: 'Harambee' });
    const found = findEventByInviteCode(`  ${(event.inviteCode ?? '').toLowerCase()} `);
    assert.equal(found?.id, event.id);
  });

  it('returns null for an unknown invite code', () => {
    assert.equal(findEventByInviteCode('CP-NOPE00'), null);
  });

  it('ignores a zero target when creating', () => {
    const event = createEvent({ title: 'No target', targetKes: 0 });
    assert.equal(event.targetKes, undefined);
  });

  it('treats a deadline in the past as passed', () => {
    const event = createEvent({ title: 'Late', deadline: past });
    assert.equal(hasDeadlinePassed(event), true);
    assert.equal(isAcceptingContributions(event), false);
  });

  it('accepts contributions before the deadline', () => {
    const event = createEvent({ title: 'Open', deadline: future });
    assert.equal(hasDeadlinePassed(event), false);
    assert.equal(isAcceptingContributions(event), true);
  });

  it('stops accepting contributions when closed', () => {
    const event = createEvent({ title: 'Closed' });
    const updated = updateEvent(event.id, { isOpen: false });
    assert.equal(updated?.isOpen, false);
    assert.equal(isAcceptingContributions(updated!), false);
  });

  it('clears optional fields with null', () => {
    const event = createEvent({
      title: 'Editable',
      description: 'hello',
      targetKes: 5000,
      deadline: future,
    });
    const updated = updateEvent(event.id, {
      description: null,
      targetKes: null,
      deadline: null,
      title: 'Renamed',
    });
    assert.equal(updated?.title, 'Renamed');
    assert.equal(updated?.description, undefined);
    assert.equal(updated?.targetKes, undefined);
    assert.equal(updated?.deadline, undefined);
  });

  it('returns null when updating a missing event', () => {
    assert.equal(updateEvent('missing', { title: 'x' }), null);
  });

  it('cascades contributions and memberships on delete', () => {
    const event = createEvent({ title: 'Doomed' });
    joinEvent(event, 'usr_1');
    createContribution({
      eventId: event.id,
      contributorName: 'Member',
      phone: '254700000001',
      amountKes: 100,
      method: 'mpesa',
    });

    assert.equal(deleteEvent(event.id), true);
    assert.equal(getEvent(event.id), null);
    assert.equal(isEventMember(event.id, 'usr_1'), false);
  });

  it('reports a missing event on delete', () => {
    assert.equal(deleteEvent('missing'), false);
  });
});

describe('memberships', () => {
  beforeEach(reset);

  it('joins once and reports the repeat', () => {
    const event = createEvent({ title: 'Group' });
    const first = joinEvent(event, 'usr_1');
    const second = joinEvent(event, 'usr_1');

    assert.equal(first.alreadyJoined, false);
    assert.equal(second.alreadyJoined, true);
    assert.equal(isEventMember(event.id, 'usr_1'), true);
  });

  it('scopes listings to joined events', () => {
    const joined = createEvent({ title: 'Joined' });
    createEvent({ title: 'Not joined' });
    joinEvent(joined, 'usr_1');

    const mine = listEventsForUser('usr_1');
    assert.deepEqual(mine.map((e) => e.title), ['Joined']);
  });

  it('shows one account both organised and joined groups', () => {
    createEvent({ title: 'Organised', createdBy: 'usr_1' });
    const joined = createEvent({ title: 'Joined', createdBy: 'usr_2' });
    createEvent({ title: 'Unrelated', createdBy: 'usr_2' });
    joinEvent(joined, 'usr_1');

    const mine = listEventsForUser('usr_1');
    assert.deepEqual(mine.map((e) => e.title).sort(), ['Joined', 'Organised']);
  });

  it('scopes management to the events the user created', () => {
    const mine = createEvent({ title: 'Mine', createdBy: 'usr_a' });
    const theirs = createEvent({ title: 'Theirs', createdBy: 'usr_b' });
    assert.equal(canManageEvent(mine, 'usr_a'), true);
    assert.equal(canManageEvent(theirs, 'usr_a'), false);
  });

  it('lets an organiser view their event without joining it', () => {
    const event = createEvent({ title: 'Mine', createdBy: 'usr_a' });
    assert.equal(canViewEvent(event, 'usr_a'), true);
    assert.equal(canViewEvent(event, 'usr_b'), false);
  });
});

describe('contributions', () => {
  beforeEach(reset);

  it('creates member contributions as pending', () => {
    const event = createEvent({ title: 'Event' });
    const contribution = createContribution({
      eventId: event.id,
      contributorName: '  Amina  ',
      phone: '254700000002',
      amountKes: 5000,
      method: 'mpesa',
      contributorId: 'usr_2',
    });

    assert.equal(contribution.status, 'pending');
    assert.equal(contribution.isManual, false);
    assert.equal(contribution.contributorName, 'Amina');
    assert.equal(contribution.contributorId, 'usr_2');
  });

  it('records manual entries as confirmed with an audit trail', () => {
    const event = createEvent({ title: 'Event' });
    const contribution = createManualContribution({
      eventId: event.id,
      contributorName: 'Cash Giver',
      amountKes: 2000,
      method: 'cash',
      recordedBy: 'usr_admin',
      reference: '  slip-1  ',
    });

    assert.equal(contribution.status, 'success');
    assert.equal(contribution.isManual, true);
    assert.equal(contribution.recordedBy, 'usr_admin');
    assert.equal(contribution.reference, 'slip-1');
    assert.ok(contribution.paidAt);
  });

  it('voids without deleting and keeps the reason', () => {
    const event = createEvent({ title: 'Event' });
    const contribution = createManualContribution({
      eventId: event.id,
      contributorName: 'Mistake',
      amountKes: 1000,
      method: 'bank',
      recordedBy: 'usr_admin',
    });

    const voided = voidContribution(contribution.id, 'usr_admin', 'Duplicate entry');
    assert.equal(voided?.status, 'reversed');
    assert.equal(voided?.voidedBy, 'usr_admin');
    assert.equal(voided?.voidReason, 'Duplicate entry');
  });

  it('is idempotent when voiding twice', () => {
    const event = createEvent({ title: 'Event' });
    const contribution = createManualContribution({
      eventId: event.id,
      contributorName: 'Mistake',
      amountKes: 1000,
      method: 'bank',
      recordedBy: 'usr_admin',
    });

    voidContribution(contribution.id, 'usr_admin', 'first');
    const second = voidContribution(contribution.id, 'usr_other', 'second');
    assert.equal(second?.voidedBy, 'usr_admin');
    assert.equal(second?.voidReason, 'first');
  });

  it('returns null when voiding a missing contribution', () => {
    assert.equal(voidContribution('missing', 'usr_admin'), null);
  });

  it('masks phones for non-organisers but not for the organiser', () => {
    const event = createEvent({ title: 'Event' });
    const contribution = createContribution({
      eventId: event.id,
      contributorName: 'Brian',
      phone: '254712345678',
      amountKes: 500,
      method: 'mpesa',
    });

    assert.equal(publicContribution(contribution, false).phone, '2547••••678');
    assert.equal(publicContribution(contribution, true).phone, '254712345678');
  });

  it('leaves rows without a phone untouched', () => {
    const event = createEvent({ title: 'Event' });
    const contribution = createManualContribution({
      eventId: event.id,
      contributorName: 'No phone',
      amountKes: 100,
      method: 'cash',
      recordedBy: 'usr_admin',
    });
    assert.equal(publicContribution(contribution, false).phone, undefined);
  });
});
