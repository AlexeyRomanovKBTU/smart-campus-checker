import type { Booking, Decision, Interval, Room } from '@/types';
import { MAX_BOOKING_MINUTES, MINUTES_IN_DAY } from '@/data';

/** Two intervals overlap when one starts before the other ends and vice-versa.
 *  Touching endpoints (e.g. 10:00–11:00 and 11:00–12:00) are allowed. */
export function intervalsOverlap(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Core check — evaluates all acceptance criteria in order. */
export function checkAvailability(
  interval: Interval,
  room: Room | undefined,
  existingBookings: Booking[],
  currentTime: number,
): Decision {
  if (!room) {
    return { available: false, reason: 'Please select a room.' };
  }

  const { start, end } = interval;

  // AC1: valid interval and start must be after current time
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    end > MINUTES_IN_DAY
  ) {
    return {
      available: false,
      reason: 'The start and end times must each fall between 00:00 and 24:00.',
    };
  }
  if (start >= end) {
    return {
      available: false,
      reason: 'The start time must be earlier than the end time.',
    };
  }
  if (start <= currentTime) {
    return {
      available: false,
      reason: 'The start time must be in the future (after the current time).',
    };
  }

  // AC2: max 120 minutes
  const duration = end - start;
  if (duration > MAX_BOOKING_MINUTES) {
    const excess = duration - MAX_BOOKING_MINUTES;
    return {
      available: false,
      reason: `Bookings cannot exceed ${MAX_BOOKING_MINUTES} minutes. Your selection is ${duration} minutes. Please shorten it by ${excess} minute${excess === 1 ? '' : 's'}.`,
    };
  }

  // AC3: blocked room
  if (room.blocked) {
    return { available: false, reason: 'This room is currently blocked and cannot be booked.' };
  }

  // AC4: no overlap with existing bookings (touching endpoints allowed)
  const roomBookings = existingBookings.filter((b) => b.roomId === room.id);
  const conflict = roomBookings.find((b) => intervalsOverlap(interval, b));
  if (conflict) {
    return {
      available: false,
      reason: `This interval overlaps an existing booking (${formatTime(conflict.start)}–${formatTime(conflict.end)} by ${conflict.bookedBy}).`,
    };
  }
  return { available: true };
}

/** Convert "HH:MM" string to minutes since midnight, or NaN when invalid. */
export function parseTime(value: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return NaN;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return NaN;
  return h * 60 + m;
}

/** Build a candidate interval from "HH:MM" inputs; an end of 00:00 means end of day. */
export function toInterval(startText: string, endText: string): Interval | null {
  const start = parseTime(startText);
  const rawEnd = parseTime(endText);
  const end = rawEnd === 0 ? MINUTES_IN_DAY : rawEnd;
  return !isNaN(start) && !isNaN(end) ? { start, end } : null;
}

/** Convert minutes since midnight to "HH:MM". */
export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Get the current time in minutes since midnight from a Date object. */
export function currentTimeMinutes(date = new Date()): number {
  return date.getHours() * 60 + date.getMinutes();
}
