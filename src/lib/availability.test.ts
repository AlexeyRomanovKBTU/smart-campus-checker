import { describe, it, expect } from 'vitest';
import { checkAvailability, toInterval } from '@/lib/availability';
import { getReasonCode } from '@/lib/explain';
import { MAX_BOOKING_MINUTES } from '@/data';
import type { Booking, Interval, Room } from '@/types';

// Improved suite (Practice #07). Changes from the first suite are marked "REVISED" or "ADDED".

const CURRENT_TIME = 540; // fixed clock: 09:00
const ROOM_ID = 'r1';

function makeRoom(overrides: Partial<Room> = {}): Room {
  return {
    id: ROOM_ID,
    name: 'Athena Hall',
    building: 'Building A',
    capacity: 40,
    blocked: false,
    ...overrides,
  };
}

function makeBookings(): Booking[] {
  return [{ id: 'b1', roomId: ROOM_ID, start: 600, end: 660, bookedBy: 'Prof. Abbot' }];
}

function interval(start: number, end: number): Interval {
  return { start, end };
}

// REVISED: every call also checks AC5. The bookings array must be the same
// object with the same contents after the check, for every case, not only T15.
function decide(iv: Interval, room: Room | undefined = makeRoom(), bookings: Booking[] = makeBookings()) {
  const ref = bookings;
  const snapshot = structuredClone(bookings);
  const decision = checkAvailability(iv, room, bookings, CURRENT_TIME);
  expect(bookings).toBe(ref);
  expect(bookings).toEqual(snapshot);
  return decision;
}

const OVERLAP_ABBOT = /This interval overlaps an existing booking \(10:00–11:00 by Prof\. Abbot\)\./;

describe('toInterval', () => {
  it('converts a normal HH:MM pair to minutes since midnight', () => {
    expect(toInterval('09:00', '10:00')).toEqual({ start: 540, end: 600 });
  });

  it('converts an end of 00:00 to end of day (1440), which AC1 allows', () => {
    expect(toInterval('23:00', '00:00')).toEqual({ start: 1380, end: 1440 });
  });

  it('converts only the end: a start of 00:00 stays 0', () => {
    expect(toInterval('00:00', '01:00')).toEqual({ start: 0, end: 60 });
  });

  it('returns null when the start is empty', () => {
    expect(toInterval('', '10:00')).toBeNull();
  });

  it('returns null when the end is empty', () => {
    expect(toInterval('09:00', '')).toBeNull();
  });

  it('does not validate order: a reversed pair is returned for checkAvailability to reject (AC1)', () => {
    expect(toInterval('10:00', '09:00')).toEqual({ start: 600, end: 540 });
  });
});

describe('checkAvailability', () => {
  // AC1 — valid interval bounds, start after current time
  describe('AC1: interval validity', () => {
    it('T03: start === end is rejected (720–720)', () => {
      expect(decide(interval(720, 720))).toEqual({
        available: false,
        reason: 'The start time must be earlier than the end time.',
      });
    });

    it('T04: start > end is rejected (750–720)', () => {
      expect(decide(interval(750, 720))).toEqual({
        available: false,
        reason: 'The start time must be earlier than the end time.',
      });
    });

    it('T05: end beyond 1440 is rejected (1380–1441)', () => {
      expect(decide(interval(1380, 1441))).toEqual({
        available: false,
        reason: 'The start and end times must each fall between 00:00 and 24:00.',
      });
    });

    it('T02: start not after current time is rejected (540–570)', () => {
      expect(decide(interval(540, 570))).toEqual({
        available: false,
        reason: 'The start time must be in the future (after the current time).',
      });
    });

    it('T16: start one minute after current time is allowed (541–570)', () => {
      expect(decide(interval(541, 570))).toEqual({ available: true });
    });

    // REVISED: moved from AC2 to AC1. It tests the inclusive end-of-day bound (end = 1440).
    it('T17: end exactly at 1440 is allowed (1320–1440)', () => {
      expect(decide(interval(1320, 1440))).toEqual({ available: true });
    });

    // ADDED: lower day bound. Expected from AC1 (0 <= start); only the decision is asserted.
    it('T18: negative start is rejected (-10–50)', () => {
      expect(decide(interval(-10, 50)).available).toBe(false);
    });

    // REJECTED from the first suite: "respects the MINUTES_IN_DAY constant".
    // It checked a constant, not a booking decision, so it could not detect a booking defect.
  });

  // AC2 — maximum duration 120 minutes
  describe('AC2: maximum duration', () => {
    it('T06: exactly 120 minutes is allowed (720–840)', () => {
      expect(decide(interval(720, 840))).toEqual({ available: true });
    });

    it('T07: 121 minutes is rejected (720–841)', () => {
      expect(decide(interval(720, 841))).toEqual({
        available: false,
        reason: `Bookings cannot exceed ${MAX_BOOKING_MINUTES} minutes. Your selection is 121 minutes. Please shorten it by 1 minute.`,
      });
    });

    // Issue #2: regression tests for the new duration message
    it('T23: 125 minutes is rejected with a plural shorten hint (720–845)', () => {
      expect(decide(interval(720, 845))).toEqual({
        available: false,
        reason: `Bookings cannot exceed ${MAX_BOOKING_MINUTES} minutes. Your selection is 125 minutes. Please shorten it by 5 minutes.`,
      });
    });

    it('T24: the 121-minute message still maps to reason code TOO_LONG', () => {
      expect(getReasonCode(decide(interval(720, 841)))).toBe('TOO_LONG');
    });

    it('T25: the 125-minute (plural) message also maps to TOO_LONG', () => {
      expect(getReasonCode(decide(interval(720, 845)))).toBe('TOO_LONG');
    });
  });

  // AC3 — blocked room
  describe('AC3: blocked room', () => {
    it('T13: a blocked room is rejected even with a valid free interval (660–720)', () => {
      expect(decide(interval(660, 720), makeRoom({ blocked: true }))).toEqual({
        available: false,
        reason: 'This room is currently blocked and cannot be booked.',
      });
    });

    // ADDED: the block must not depend on existing bookings.
    it('T19: a blocked room is rejected even with no bookings (660–720)', () => {
      expect(decide(interval(660, 720), makeRoom({ blocked: true }), []).available).toBe(false);
    });
  });

  // AC4 — overlaps rejected, touching endpoints allowed
  describe('AC4: overlap detection', () => {
    it('T01: touching at the end endpoint is allowed (660–720)', () => {
      expect(decide(interval(660, 720))).toEqual({ available: true });
    });

    it('T08: touching at the start endpoint is allowed (570–600)', () => {
      expect(decide(interval(570, 600))).toEqual({ available: true });
    });

    // REVISED (readability): the decision is asserted first, then the reason text.
    it('T09: partial overlap is rejected (630–690)', () => {
      expect(decide(interval(630, 690))).toEqual({
        available: false,
        reason: expect.stringMatching(OVERLAP_ABBOT),
      });
    });

    it('T10: interval spanning the booking is rejected (570–690)', () => {
      expect(decide(interval(570, 690))).toEqual({
        available: false,
        reason: expect.stringMatching(OVERLAP_ABBOT),
      });
    });

    it('T11: interval fully inside the booking is rejected (615–645)', () => {
      expect(decide(interval(615, 645))).toEqual({
        available: false,
        reason: expect.stringMatching(OVERLAP_ABBOT),
      });
    });

    it('T12: exact duplicate of an existing booking is rejected (600–660)', () => {
      expect(decide(interval(600, 660))).toEqual({
        available: false,
        reason: expect.stringMatching(OVERLAP_ABBOT),
      });
    });

    it('T14: a would-be overlap is allowed when no bookings exist (630–690)', () => {
      expect(decide(interval(630, 690), makeRoom(), [])).toEqual({ available: true });
    });

    // ADDED: the first suite used only one booking, so a defect that checks only the
    // first booking would survive. This overlaps only the SECOND booking.
    it('T20: overlap with the second of two bookings is rejected (780–840)', () => {
      const bookings: Booking[] = [
        ...makeBookings(),
        { id: 'b2', roomId: ROOM_ID, start: 800, end: 860, bookedBy: 'Prof. Bell' },
      ];
      expect(decide(interval(780, 840), makeRoom(), bookings).available).toBe(false);
    });

    // ADDED: touching two bookings at once (fits exactly in the gap).
    it('T21: exact gap between two bookings is allowed (660–700)', () => {
      const bookings: Booking[] = [
        ...makeBookings(),
        { id: 'b2', roomId: ROOM_ID, start: 700, end: 760, bookedBy: 'Prof. Bell' },
      ];
      expect(decide(interval(660, 700), makeRoom(), bookings)).toEqual({ available: true });
    });

    it('T22: a booking in a different room must not block this room (630–690)', () => {
      const bookings: Booking[] = [
        { id: 'b9', roomId: 'r2', start: 600, end: 660, bookedBy: 'Dr. Other' },
      ];
      expect(decide(interval(630, 690), makeRoom(), bookings)).toEqual({ available: true });
    });
  });

  // AC5 — pure function: booking data is not mutated
  describe('AC5: booking data unchanged', () => {
    // REVISED: the first version ignored the decision. Now it asserts the exact
    // decision as well as unchanged data (also checked by decide() in every test).
    it('T15: the bookings array is unchanged after a rejected check', () => {
      const bookings = makeBookings();
      const decision = checkAvailability(interval(630, 690), makeRoom(), bookings, CURRENT_TIME);
      expect(decision.available).toBe(false);
      expect(bookings).toHaveLength(1);
      expect(bookings[0]).toEqual({
        id: 'b1',
        roomId: ROOM_ID,
        start: 600,
        end: 660,
        bookedBy: 'Prof. Abbot',
      });
    });
  });
});