# AGENTS.md — Smart Campus Room Availability Checker

## Project
Smart Campus room availability checker (React + TypeScript + Vite, built in Bolt.new).
A student picks a room and a time interval and sees an Available / Unavailable decision.
Fictional sample data only: 5 fictional rooms in src/data.ts. Known deviation: the course brief describes one room; the multi-room catalog is kept on purpose (Practice #06 design). Do not add or remove rooms.

## Structure
- `src/lib/availability.ts` — booking rules: `checkAvailability(interval, room, existingBookings, currentTime)`, `intervalsOverlap(a, b)`, and `toInterval(startText, endText)` (turns the time inputs into an interval; an end of 00:00 means 1440); also time helpers (`parseTime`, `formatTime`, `currentTimeMinutes`).
- `src/lib/availability.test.ts` — Vitest regression suite (T01–T21 plus the `toInterval` tests; see the test file for the current count).
- `src/App.tsx` — page: room cards, time inputs, schedule, result.
- `src/components/` — `RoomCard.tsx`, `Timeline.tsx`.
- `src/data.ts` — fictional rooms, bookings, `MAX_BOOKING_MINUTES`, `MINUTES_IN_DAY`.
- `src/types.ts` — `Room`, `Booking`, `Interval`, `Decision`.

## Acceptance criteria (must be preserved)
- AC1: reject start >= end, times outside 0–1440, and a start that is not after the current time.
- AC2: reject durations longer than 120 minutes (exactly 120 is allowed).
- AC3: reject a blocked room.
- AC4: reject overlaps; allow bookings that only touch at endpoints.
- AC5: return Available / Unavailable without changing booking data.
- AC6: keep clear validation feedback on desktop and narrow/mobile width.

## Constraints
- No backend, login, database or saved booking creation.
- Do not change the visible UI or any user-facing message unless asked.
- Do not change the acceptance criteria or the behaviour of `checkAvailability`.
- No secrets, API keys or credentials in code, config or committed files.
- No deployments, publishing, external services or network calls.
- Do not add, remove or upgrade dependencies without explicit approval.

## Engineering rules
- Prefer pure functions and minimal changes; one problem per change.
- Use at most 2 design patterns, and only with a written justification. No Singleton, Factory or class hierarchies without a concrete need.
- Do not mutate booking fixtures or the `bookings` array.
- Do not weaken, skip or delete existing test assertions.

## Commands
- Install: `npm install`
- Tests: `npm test` (runs `vitest run`, Vitest 2)
- Type check: `npm run typecheck`
- Lint: `npm run lint`
- Build: `npm run build`
- Dev server: `npm run dev`

## Verification
- Run `npm test` before and after every change; all existing tests must still pass.
- Add focused regression tests for any extracted or changed function.
- Report: changed files, rationale (problem -> pattern -> benefit), and the real test output.

## Review gate
- Before proposing acceptance, run `npm test`, `npm run typecheck`, `npm run lint` and `npm run build`, and report their real output.
- Never claim a command passed unless it was actually executed in this session.
- Show the diff and wait for human approval before applying changes outside the agreed scope.
- Never edit or weaken tests just to make them pass.