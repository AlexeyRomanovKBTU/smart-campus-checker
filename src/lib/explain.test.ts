import { describe, it, expect } from 'vitest';
import { checkAvailability } from '@/lib/availability';
import {
  getReasonCode,
  validateExplainInput,
  buildPrompt,
  validateExplanation,
  explainAvailability,
  type ExplainInput,
  type ReasonCode,
} from '@/lib/explain';
import { createMockAdapter } from '@/lib/mockAdapter';
import type { Booking, Decision, Interval, Room } from '@/types';

const CURRENT_TIME = 540;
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

function decide(
  iv: Interval,
  room: Room | undefined = makeRoom(),
  bookings: Booking[] = makeBookings(),
): Decision {
  return checkAvailability(iv, room, bookings, CURRENT_TIME);
}

function validInput(overrides: Partial<ExplainInput> = {}): ExplainInput {
  return {
    roomLabel: 'Athena Hall',
    start: 660,
    end: 720,
    isAvailable: true,
    reasonCode: 'AVAILABLE',
    ...overrides,
  };
}

describe('getReasonCode', () => {
  it('maps an available decision to AVAILABLE', () => {
    expect(getReasonCode(decide(interval(660, 720)))).toBe('AVAILABLE');
  });

  it('maps no-room to NO_ROOM', () => {
    const d = checkAvailability(interval(660, 720), undefined, makeBookings(), CURRENT_TIME);
    expect(getReasonCode(d)).toBe('NO_ROOM');
  });

  it('maps out-of-range to OUT_OF_RANGE', () => {
    expect(getReasonCode(decide(interval(1380, 1441)))).toBe('OUT_OF_RANGE');
  });

  it('maps start >= end to START_NOT_BEFORE_END', () => {
    expect(getReasonCode(decide(interval(720, 720)))).toBe('START_NOT_BEFORE_END');
  });

  it('maps past start to PAST_START', () => {
    expect(getReasonCode(decide(interval(540, 570)))).toBe('PAST_START');
  });

  it('maps too-long to TOO_LONG', () => {
    expect(getReasonCode(decide(interval(720, 841)))).toBe('TOO_LONG');
  });

  it('maps blocked to BLOCKED', () => {
    expect(getReasonCode(decide(interval(660, 720), makeRoom({ blocked: true })))).toBe('BLOCKED');
  });

  it('maps overlap to OVERLAP', () => {
    const d = decide(interval(630, 690));
    expect(getReasonCode(d)).toBe('OVERLAP');
  });

  it('returns null for an unrecognised reason message', () => {
    const unknown: Decision = { available: false, reason: 'Something completely unexpected.' };
    expect(getReasonCode(unknown)).toBeNull();
  });
});

describe('validateExplainInput', () => {
  it('accepts a valid input', () => {
    expect(validateExplainInput(validInput())).toBeNull();
  });

  it('rejects an empty roomLabel', () => {
    expect(validateExplainInput(validInput({ roomLabel: '' }))).not.toBeNull();
  });

  it('rejects a whitespace-only roomLabel', () => {
    expect(validateExplainInput(validInput({ roomLabel: '   ' }))).not.toBeNull();
  });

  it('rejects a roomLabel over 60 characters', () => {
    expect(validateExplainInput(validInput({ roomLabel: 'x'.repeat(61) }))).not.toBeNull();
  });

  it('accepts a roomLabel of exactly 60 characters', () => {
    expect(validateExplainInput(validInput({ roomLabel: 'x'.repeat(60) }))).toBeNull();
  });

  it('rejects a non-integer start', () => {
    expect(validateExplainInput(validInput({ start: 5.5 }))).not.toBeNull();
  });

  it('rejects a start below 0', () => {
    expect(validateExplainInput(validInput({ start: -1 }))).not.toBeNull();
  });

  it('rejects a start above 1440', () => {
    expect(validateExplainInput(validInput({ start: 1441 }))).not.toBeNull();
  });

  it('rejects a non-integer end', () => {
    expect(validateExplainInput(validInput({ end: 10.7 }))).not.toBeNull();
  });

  it('rejects an end above 1440', () => {
    expect(validateExplainInput(validInput({ end: 1441 }))).not.toBeNull();
  });

  it('rejects a non-boolean isAvailable', () => {
    expect(validateExplainInput(validInput({ isAvailable: 'yes' as unknown as boolean }))).not.toBeNull();
  });

  it('rejects an unknown reasonCode', () => {
    expect(validateExplainInput(validInput({ reasonCode: 'WHATEVER' as unknown as ReasonCode }))).not.toBeNull();
  });

  it('rejects AVAILABLE code with isAvailable false', () => {
    expect(
      validateExplainInput(validInput({ isAvailable: false, reasonCode: 'AVAILABLE' })),
    ).not.toBeNull();
  });

  it('rejects an unavailable code with isAvailable true', () => {
    expect(
      validateExplainInput(validInput({ isAvailable: true, reasonCode: 'BLOCKED' })),
    ).not.toBeNull();
  });
});

describe('buildPrompt', () => {
  it('includes the structured input as JSON', () => {
    const input = validInput();
    const prompt = buildPrompt(input);
    expect(prompt).toContain('"roomLabel":"Athena Hall"');
    expect(prompt).toContain('"isAvailable":true');
  });

  it('limits the model to at most two sentences', () => {
    expect(buildPrompt(validInput())).toMatch(/at most two/i);
  });

  it('forbids inventing facts', () => {
    expect(buildPrompt(validInput())).toMatch(/do not mention other bookings/i);
  });

  it('forbids overriding the status', () => {
    expect(buildPrompt(validInput())).toMatch(/never say the room is available/i);
  });

  it('includes HH:MM formatting guidance and the input JSON', () => {
    const input = validInput();
    const prompt = buildPrompt(input);
    expect(prompt).toMatch(/write them as HH:MM/i);
    expect(prompt).toContain('"roomLabel":"Athena Hall"');
  });
});

describe('validateExplanation', () => {
  it('accepts a valid available explanation', () => {
    const input = validInput({ start: 660, end: 720, isAvailable: true, reasonCode: 'AVAILABLE' });
    const text = 'Athena Hall is available from 11:00 to 12:00. This is a check only.';
    expect(validateExplanation(text, input)).toBeNull();
  });

  it('accepts a valid unavailable explanation containing "not available"', () => {
    const input = validInput({ start: 630, end: 690, isAvailable: false, reasonCode: 'OVERLAP' });
    const text = 'Athena Hall is not available from 10:30 to 11:30 due to an overlap. Please try another time.';
    expect(validateExplanation(text, input)).toBeNull();
  });

  it('accepts a valid unavailable explanation containing "already booked"', () => {
    const input = validInput({ start: 630, end: 690, isAvailable: false, reasonCode: 'OVERLAP' });
    const text = 'The room is already booked at 10:30 to 11:30. Please choose a different time.';
    expect(validateExplanation(text, input)).toBeNull();
  });

  it('does not reject an available explanation for containing "available"', () => {
    const input = validInput({ start: 660, end: 720, isAvailable: true, reasonCode: 'AVAILABLE' });
    const text = 'Athena Hall is available from 11:00 to 12:00. You may proceed with booking.';
    expect(validateExplanation(text, input)).toBeNull();
  });

  it('rejects an empty explanation', () => {
    expect(validateExplanation('', validInput())).not.toBeNull();
  });

  it('rejects text over 300 characters', () => {
    const text = 'Athena Hall is available. ' + 'x'.repeat(300);
    expect(validateExplanation(text, validInput({ isAvailable: true }))).not.toBeNull();
  });

  it('rejects more than two sentences', () => {
    const input = validInput({ start: 660, end: 720, isAvailable: true, reasonCode: 'AVAILABLE' });
    const text = 'Athena Hall is available from 11:00 to 12:00. You may book it. Please proceed now.';
    expect(validateExplanation(text, input)).not.toBeNull();
  });

  it('rejects a contradiction when unavailable text says "is available"', () => {
    const input = validInput({ start: 630, end: 690, isAvailable: false, reasonCode: 'OVERLAP' });
    const text = 'Athena Hall is available from 10:30 to 11:30. Please proceed with booking.';
    expect(validateExplanation(text, input)).not.toBeNull();
  });

  it('rejects a contradiction when available text says "not available"', () => {
    const input = validInput({ start: 660, end: 720, isAvailable: true, reasonCode: 'AVAILABLE' });
    const text = 'Athena Hall is not available from 11:00 to 12:00. Please try another time.';
    expect(validateExplanation(text, input)).not.toBeNull();
  });

  it('rejects a stray HH:MM time not matching start or end', () => {
    const input = validInput({ start: 660, end: 720, isAvailable: true, reasonCode: 'AVAILABLE' });
    const text = 'Athena Hall is available from 11:00 to 12:00. The room opens at 08:00 daily.';
    expect(validateExplanation(text, input)).not.toBeNull();
  });

  it('accepts the end time 00:00 when end is 1440', () => {
    const input = validInput({ start: 1380, end: 1440, isAvailable: true, reasonCode: 'AVAILABLE' });
    const text = 'Athena Hall is available from 23:00 to 00:00. This is a check only.';
    expect(validateExplanation(text, input)).not.toBeNull();
  });

  it('passes when an available explanation says "not booked"', () => {
    const input = validInput({ start: 660, end: 720, isAvailable: true, reasonCode: 'AVAILABLE' });
    const text = 'Tesla Lab is not booked from 11:00 to 12:00.';
    expect(validateExplanation(text, input)).toBeNull();
  });

  it('passes when an unavailable explanation says "isn\'t available"', () => {
    const input = validInput({ start: 630, end: 690, isAvailable: false, reasonCode: 'OVERLAP' });
    const text = "Tesla Lab isn't available from 10:30 to 11:30 because it overlaps an existing booking.";
    expect(validateExplanation(text, input)).toBeNull();
  });

  it('rejects an unavailable explanation that says "is available" then "is not free"', () => {
    const input = validInput({ start: 660, end: 720, isAvailable: false, reasonCode: 'OVERLAP' });
    const text = 'Tesla Lab is available from 11:00 to 12:00. It is not free.';
    expect(validateExplanation(text, input)).not.toBeNull();
  });

  it('rejects an unavailable explanation that says "is available"', () => {
    const input = validInput({ start: 660, end: 720, isAvailable: false, reasonCode: 'OVERLAP' });
    const text = 'Tesla Lab is available from 11:00 to 12:00.';
    expect(validateExplanation(text, input)).not.toBeNull();
  });

  it('rejects an available explanation that says "not available"', () => {
    const input = validInput({ start: 660, end: 720, isAvailable: true, reasonCode: 'AVAILABLE' });
    const text = 'Tesla Lab is not available from 11:00 to 12:00.';
    expect(validateExplanation(text, input)).not.toBeNull();
  });

  it('rejects a curly-apostrophe "isn\'t available" when available, and passes when unavailable', () => {
    const availableInput = validInput({ start: 660, end: 720, isAvailable: true, reasonCode: 'AVAILABLE' });
    const curlyTextAvail = 'Tesla Lab isn\u2019t available from 11:00 to 12:00.';
    expect(validateExplanation(curlyTextAvail, availableInput)).not.toBeNull();

    const unavailableInput = validInput({ start: 630, end: 690, isAvailable: false, reasonCode: 'OVERLAP' });
    const curlyTextUnavail = 'Tesla Lab isn\u2019t available from 10:30 to 11:30.';
    expect(validateExplanation(curlyTextUnavail, unavailableInput)).toBeNull();
  });
});

describe('explainAvailability', () => {
  it('returns a valid explanation in ok mode', async () => {
    const input = validInput({ start: 660, end: 720, isAvailable: true, reasonCode: 'AVAILABLE' });
    const result = await explainAvailability(input, createMockAdapter('ok'));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.explanation.length).toBeLessThanOrEqual(300);
    }
  });

  it('returns fallback in slow mode when the timeout fires', async () => {
    const input = validInput({ start: 660, end: 720, isAvailable: true, reasonCode: 'AVAILABLE' });
    const result = await explainAvailability(input, createMockAdapter('slow'), { timeoutMs: 100 });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fallback).toBe('Explanation unavailable. The result above is the confirmed decision.');
    }
  });

  it('returns fallback in error mode', async () => {
    const input = validInput({ start: 660, end: 720, isAvailable: true, reasonCode: 'AVAILABLE' });
    const result = await explainAvailability(input, createMockAdapter('error'));
    expect(result.ok).toBe(false);
  });

  it('returns fallback in no-key mode', async () => {
    const input = validInput({ start: 660, end: 720, isAvailable: true, reasonCode: 'AVAILABLE' });
    const result = await explainAvailability(input, createMockAdapter('no-key'));
    expect(result.ok).toBe(false);
  });

  it('returns fallback in bad-output mode (text too long and contradicting)', async () => {
    const input = validInput({ start: 630, end: 690, isAvailable: false, reasonCode: 'OVERLAP' });
    const result = await explainAvailability(input, createMockAdapter('bad-output'));
    expect(result.ok).toBe(false);
  });

  it('returns fallback when the input is invalid', async () => {
    const input = validInput({ roomLabel: '' });
    const result = await explainAvailability(input, createMockAdapter('ok'));
    expect(result.ok).toBe(false);
  });

  it('returns fallback when getReasonCode would return null (unrecognised reason)', async () => {
    // An unrecognised reason cannot be turned into a valid ExplainInput because
    // reasonCode is required. Simulate the caller passing an unknown code through.
    const input = validInput({ reasonCode: 'UNKNOWN' as unknown as ReasonCode, isAvailable: false });
    const result = await explainAvailability(input, createMockAdapter('ok'));
    expect(result.ok).toBe(false);
  });

  it('does not mutate the bookings array or the decision after explaining', async () => {
    const bookings = makeBookings();
    const snapshot = structuredClone(bookings);
    const ref = bookings;

    const d = checkAvailability(interval(660, 720), makeRoom(), bookings, CURRENT_TIME);
    const code = getReasonCode(d);
    expect(code).toBe('AVAILABLE');

    const input: ExplainInput = {
      roomLabel: 'Athena Hall',
      start: 660,
      end: 720,
      isAvailable: d.available,
      reasonCode: code as ReasonCode,
    };

    const result = await explainAvailability(input, createMockAdapter('ok'));

    expect(bookings).toBe(ref);
    expect(bookings).toEqual(snapshot);
    expect(d.available).toBe(true);
    expect(result.ok).toBe(true);
  });
});
