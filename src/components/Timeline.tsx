import { bookings } from '@/data';
import { formatTime } from '@/lib/availability';
import type { Room } from '@/types';
import type { Interval } from '@/types';

interface TimelineProps {
  room: Room | undefined;
  candidate: Interval | null;
  available: boolean;
}

const DAY_START = 7 * 60; // 07:00
const DAY_END = 21 * 60; // 21:00
const SPAN = DAY_END - DAY_START;

export function Timeline({ room, candidate, available }: TimelineProps) {
  if (!room) {
    return (
      <div className="text-sm text-slate-400 text-center py-8">
        Select a room to see its schedule.
      </div>
    );
  }

  const roomBookings = bookings.filter((b) => b.roomId === room.id);

  return (
    <div className="space-y-3">
      <div className="relative h-16 rounded-lg bg-slate-100 overflow-hidden">
        {/* Hour grid lines */}
        {Array.from({ length: SPAN / 60 + 1 }).map((_, i) => {
          const pct = (i * 60) / SPAN * 100;
          const hour = (DAY_START / 60 + i) % 24;
          return (
            <div
              key={i}
              className="absolute top-0 bottom-0 border-l border-slate-200 flex items-end pb-0.5"
              style={{ left: `${pct}%` }}
            >
              <span className="text-[9px] text-slate-400 -translate-x-1/2 ml-0.5">
                {String(hour).padStart(2, '0')}:00
              </span>
            </div>
          );
        })}

        {/* Existing bookings */}
        {roomBookings.map((b) => {
          const left = clampPct(((b.start - DAY_START) / SPAN) * 100);
          const width = clampPct(((b.end - b.start) / SPAN) * 100);
          return (
            <div
              key={b.id}
              className="absolute top-1.5 bottom-1.5 rounded-md bg-slate-400/80 flex items-center justify-center overflow-hidden"
              style={{ left: `${left}%`, width: `${width}%` }}
              title={`${formatTime(b.start)}–${formatTime(b.end)} ${b.bookedBy}`}
            >
              <span className="text-[10px] text-white font-medium truncate px-1">
                {b.bookedBy}
              </span>
            </div>
          );
        })}

        {/* Candidate interval */}
        {candidate && candidate.start >= 0 && candidate.end <= 1440 && candidate.start < candidate.end && (
          <div
            className={`absolute top-0.5 bottom-0.5 rounded-md border-2 flex items-center justify-center ${
              available
                ? 'bg-emerald-300/50 border-emerald-500'
                : 'bg-amber-300/50 border-amber-500'
            }`}
            style={{
              left: `${clampPct(((candidate.start - DAY_START) / SPAN) * 100)}%`,
              width: `${clampPct(((candidate.end - candidate.start) / SPAN) * 100)}%`,
            }}
          >
            <span className="text-[10px] font-bold text-slate-700 truncate px-1">
              {available ? 'Available' : 'Conflict'}
            </span>
          </div>
        )}
      </div>

      {candidate && candidate.start >= 0 && candidate.end <= 1440 && candidate.start < candidate.end && (candidate.end <= DAY_START || candidate.start >= DAY_END) && (
        <p className="text-xs text-slate-400">
          Showing 07:00–21:00. Your request ({formatTime(candidate.start)}–{formatTime(candidate.end)}) falls outside this window — see the result below.
        </p>
      )}

      <div className="flex items-center gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-slate-400 inline-block" />
          Existing booking
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded border-2 border-emerald-500 bg-emerald-300/50 inline-block" />
          Your request
        </span>
      </div>
    </div>
  );
}

function clampPct(v: number): number {
  return Math.max(0, Math.min(100, v));
}
