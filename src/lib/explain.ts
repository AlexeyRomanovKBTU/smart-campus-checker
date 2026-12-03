import type { Decision } from '@/types';

export type ReasonCode =
  | 'AVAILABLE'
  | 'NO_ROOM'
  | 'OUT_OF_RANGE'
  | 'START_NOT_BEFORE_END'
  | 'PAST_START'
  | 'TOO_LONG'
  | 'BLOCKED'
  | 'OVERLAP';

export interface ExplainInput {
  roomLabel: string;
  start: number;
  end: number;
  isAvailable: boolean;
  reasonCode: ReasonCode;
}

export type ExplainResult =
  | { ok: true; explanation: string }
  | { ok: false; fallback: string };

export interface LLMAdapter {
  generate(prompt: string): Promise<string>;
}

const FALLBACK = 'Explanation unavailable. The result above is the confirmed decision.';

const REASON_CODES: readonly ReasonCode[] = [
  'AVAILABLE',
  'NO_ROOM',
  'OUT_OF_RANGE',
  'START_NOT_BEFORE_END',
  'PAST_START',
  'TOO_LONG',
  'BLOCKED',
  'OVERLAP',
];

const UNAVAILABLE_CODES: readonly ReasonCode[] = [
  'NO_ROOM',
  'OUT_OF_RANGE',
  'START_NOT_BEFORE_END',
  'PAST_START',
  'TOO_LONG',
  'BLOCKED',
  'OVERLAP',
];

/** Map a Decision from checkAvailability to a stable reason code.
 *  Returns null when the reason is not recognised. */
export function getReasonCode(decision: Decision): ReasonCode | null {
  if (decision.available) return 'AVAILABLE';
  const reason = decision.reason;

  if (reason === 'Please select a room.') return 'NO_ROOM';
  if (reason === 'The start and end times must each fall between 00:00 and 24:00.') return 'OUT_OF_RANGE';
  if (reason === 'The start time must be earlier than the end time.') return 'START_NOT_BEFORE_END';
  if (reason === 'The start time must be in the future (after the current time).') return 'PAST_START';
  if (reason === 'This room is currently blocked and cannot be booked.') return 'BLOCKED';
  if (reason.startsWith('Bookings cannot exceed ') && reason.includes(' minutes.')) return 'TOO_LONG';
  if (reason.startsWith('This interval overlaps an existing booking (') && reason.endsWith(').')) return 'OVERLAP';

  return null;
}

/** Validate the structured input fed to the explainer.
 *  Returns an error message string, or null when valid. */
export function validateExplainInput(input: ExplainInput): string | null {
  if (typeof input.roomLabel !== 'string' || input.roomLabel.trim() === '') {
    return 'roomLabel must be a non-empty string.';
  }
  if (input.roomLabel.length > 60) {
    return 'roomLabel must be at most 60 characters.';
  }
  if (!Number.isInteger(input.start) || input.start < 0 || input.start > 1440) {
    return 'start must be an integer in 0–1440.';
  }
  if (!Number.isInteger(input.end) || input.end < 0 || input.end > 1440) {
    return 'end must be an integer in 0–1440.';
  }
  if (typeof input.isAvailable !== 'boolean') {
    return 'isAvailable must be a boolean.';
  }
  if (!REASON_CODES.includes(input.reasonCode)) {
    return 'reasonCode is not a known value.';
  }
  if (input.reasonCode === 'AVAILABLE' && !input.isAvailable) {
    return 'reasonCode AVAILABLE contradicts isAvailable false.';
  }
  if (UNAVAILABLE_CODES.includes(input.reasonCode) && input.isAvailable) {
    return `reasonCode ${input.reasonCode} contradicts isAvailable true.`;
  }
  return null;
}

/** Build a constrained system prompt plus the structured input as JSON. */
export function buildPrompt(input: ExplainInput): string {
  const systemInstruction =
    'You explain a campus room availability decision that has ALREADY been made by a rule engine. ' +
    'You cannot change it. Rules: use only the JSON facts; at most two short, polite sentences; plain text only. ' +
    'start and end are minutes after midnight — write them as HH:MM (e.g. 660 = 11:00, 1440 = 24:00). ' +
    'If isAvailable is false, never say the room is available or free. ' +
    'Do not mention other bookings, people or times. ' +
    'Reason codes: AVAILABLE = room is free; OVERLAP = clashes with an existing booking; BLOCKED = room is blocked; ' +
    'PAST_START = start time is not after the current time; TOO_LONG = longer than 120 minutes; ' +
    'START_NOT_BEFORE_END = start is not before end; OUT_OF_RANGE = time outside 00:00–24:00; NO_ROOM = no room selected.';

  return `${systemInstruction}\n\n${JSON.stringify(input)}`;
}

const TIME_PATTERN = /\b(\d{1,2}):(\d{2})\b/g;

function formatHHMM(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const NEGATIVE_PHRASES: readonly string[] = [
  'not available',
  "isn't available",
  'is not available',
  'unavailable',
  'not free',
  "isn't free",
  'cannot be booked',
  "can't be booked",
  'cannot be used',
  'already booked',
  'blocked',
  'occupied',
];

const POSITIVE_PHRASES: readonly string[] = [
  'is available',
  'is free',
  'not booked',
  'can be booked',
  'can book',
];

/** Detect whether the text asserts a status that contradicts isAvailable.
 *  Negative phrases (asserting unavailable) are found and removed first,
 *  then the remaining text is searched for positive phrases (asserting available).
 *  Typographic apostrophes (’ ‘) are normalised to ASCII ' before checking. */
function contradictsStatus(text: string, isAvailable: boolean): boolean {
  const lower = text.toLowerCase().replace(/[‘’]/g, "'");
  const hasNegative = NEGATIVE_PHRASES.some((p) => lower.includes(p));

  let remaining = lower;
  for (const phrase of NEGATIVE_PHRASES) {
    remaining = remaining.split(phrase).join('');
  }
  const hasPositive = POSITIVE_PHRASES.some((p) => remaining.includes(p));

  if (isAvailable && hasNegative) return true;
  if (!isAvailable && hasPositive) return true;
  return false;
}

/** Validate the model's explanation text.
 *  Returns an error message string, or null when valid. */
export function validateExplanation(text: string, input: ExplainInput): string | null {
  if (typeof text !== 'string' || text.trim() === '') {
    return 'Explanation must not be empty.';
  }
  if (text.length > 300) {
    return 'Explanation must be at most 300 characters.';
  }

  // Count sentences: split on . ! ? followed by end-of-string or whitespace+capital.
  const sentences = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/[.!?]+(?:\s|$)/)
    .filter((s) => s.trim().length > 0);
  if (sentences.length > 2) {
    return 'Explanation must be at most two sentences.';
  }

  if (contradictsStatus(text, input.isAvailable)) {
    return 'Explanation contradicts the availability status.';
  }

  // Any HH:MM time other than the supplied start/end is forbidden.
  const allowed = new Set([formatHHMM(input.start), formatHHMM(input.end)]);
  let m: RegExpExecArray | null;
  TIME_PATTERN.lastIndex = 0;
  while ((m = TIME_PATTERN.exec(text)) !== null) {
    const found = `${m[1].padStart(2, '0')}:${m[2]}`;
    if (!allowed.has(found)) {
      return `Explanation contains a time (${found}) not in the supplied start/end.`;
    }
  }

  return null;
}

/** Orchestrate the explanation: validate input, build prompt, call adapter with a timeout,
 *  validate output, and never throw. Clears the timeout timer after the race. */
export async function explainAvailability(
  input: ExplainInput,
  adapter: LLMAdapter,
  options: { timeoutMs?: number } = {},
): Promise<ExplainResult> {
  const timeoutMs = options.timeoutMs ?? 3000;

  const inputError = validateExplainInput(input);
  if (inputError) return { ok: false, fallback: FALLBACK };

  const prompt = buildPrompt(input);

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Explanation request timed out.')), timeoutMs);
    });

    const rawText = await Promise.race([
      adapter.generate(prompt),
      timeoutPromise,
    ]);
    if (timer) clearTimeout(timer);

    const outputError = validateExplanation(rawText, input);
    if (outputError) return { ok: false, fallback: FALLBACK };

    return { ok: true, explanation: rawText.trim() };
  } catch {
    if (timer) clearTimeout(timer);
    return { ok: false, fallback: FALLBACK };
  }
}
