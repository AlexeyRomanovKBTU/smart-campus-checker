import type { LLMAdapter, ExplainInput } from '@/lib/explain';

export type MockMode = 'ok' | 'slow' | 'error' | 'no-key' | 'bad-output';

function formatHHMM(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Build a valid two-sentence explanation strictly from the structured input. */
function buildOkExplanation(input: ExplainInput): string {
  const time = `${formatHHMM(input.start)} to ${formatHHMM(input.end)}`;
  if (input.isAvailable) {
    return `${input.roomLabel} is available from ${time}. This is a check only, no booking is created.`;
  }
  const reasonPhrases: Record<string, string> = {
    NO_ROOM: 'no room was selected',
    OUT_OF_RANGE: 'the times are outside the allowed range',
    START_NOT_BEFORE_END: 'the start time is not before the end time',
    PAST_START: 'the start time is in the past',
    TOO_LONG: 'the booking exceeds the maximum duration',
    BLOCKED: 'the room is currently blocked',
    OVERLAP: 'the interval overlaps an existing booking',
  };
  const why = reasonPhrases[input.reasonCode] ?? 'the request could not be satisfied';
  return `${input.roomLabel} is not available from ${time} because ${why}. Please adjust your selection and try again.`;
}

/** MOCK LLM adapter — no network calls, no API key, builds text only from input.
 *  Each mode exercises a different failure path for demonstration and testing. */
export function createMockAdapter(mode: MockMode): LLMAdapter {
  switch (mode) {
    case 'ok':
      return {
        async generate(prompt: string): Promise<string> {
          const input: ExplainInput = JSON.parse(prompt.split('\n\n').pop()!);
          return buildOkExplanation(input);
        },
      };

    case 'slow':
      return {
        async generate(prompt: string): Promise<string> {
          const input: ExplainInput = JSON.parse(prompt.split('\n\n').pop()!);
          return new Promise((resolve) => {
            setTimeout(() => resolve(buildOkExplanation(input)), 5000);
          });
        },
      };

    case 'error':
      return {
        async generate(): Promise<string> {
          throw new Error('Mock adapter: simulated internal error.');
        },
      };

    case 'no-key':
      return {
        async generate(): Promise<string> {
          throw new Error('Mock adapter: no API key configured.');
        },
      };

    case 'bad-output':
      return {
        async generate(prompt: string): Promise<string> {
          const input: ExplainInput = JSON.parse(prompt.split('\n\n').pop()!);
          // Too long (>300 chars) and contradicts the status (says "available" when unavailable).
          const filler = 'This room is available and fully ready for your booking. '.repeat(8);
          return `${filler}The room ${input.roomLabel} is available from ${formatHHMM(input.start)} to ${formatHHMM(input.end)} and you should book it immediately without hesitation.`;
        },
      };

    default: {
      const exhaustive: never = mode;
      throw new Error(`Unknown mock mode: ${exhaustive}`);
    }
  }
}
