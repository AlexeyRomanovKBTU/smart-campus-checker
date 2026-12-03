import { useMemo, useState } from 'react';
import { Clock, CheckCircle2, XCircle, RefreshCw, CalendarClock, Sparkles, Loader2 } from 'lucide-react';
import { rooms, bookings, MAX_BOOKING_MINUTES } from '@/data';
import { checkAvailability, parseTime, formatTime, currentTimeMinutes, toInterval } from '@/lib/availability';
import { RoomCard } from '@/components/RoomCard';
import { Timeline } from '@/components/Timeline';
import { explainAvailability, getReasonCode, type ExplainInput, type ExplainResult } from '@/lib/explain';
import { createMockAdapter, type MockMode } from '@/lib/mockAdapter';

function App() {
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [startTime, setStartTime] = useState<string>('09:00');
  const [endTime, setEndTime] = useState<string>('10:00');
  const [nowInput, setNowInput] = useState<string>(() => formatTime(currentTimeMinutes()));
  const currentTime = parseTime(nowInput);

  const [explainMode, setExplainMode] = useState<MockMode>('ok');
  const [explainResult, setExplainResult] = useState<ExplainResult | null>(null);
  const [explaining, setExplaining] = useState(false);

  const selectedRoom = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId),
    [selectedRoomId],
  );

  const candidate = toInterval(startTime, endTime);

  const decision = useMemo(() => {
    if (!candidate || isNaN(currentTime)) return null;
    return checkAvailability(candidate, selectedRoom, bookings, currentTime);
  }, [candidate, selectedRoom, currentTime]);

  const duration = candidate ? candidate.end - candidate.start : 0;

  const refreshTime = () => {
    setNowInput(formatTime(currentTimeMinutes()));
  };

  const reset = () => {
    setSelectedRoomId('');
    setStartTime('09:00');
    setEndTime('10:00');
    setExplainResult(null);
  };

  const handleExplain = async () => {
    if (!decision || !candidate || !selectedRoom) return;
    const code = getReasonCode(decision);
    if (code === null) {
      setExplainResult({ ok: false, fallback: 'Explanation unavailable. The result above is the confirmed decision.' });
      return;
    }
    const input: ExplainInput = {
      roomLabel: selectedRoom.name,
      start: candidate.start,
      end: candidate.end,
      isAvailable: decision.available,
      reasonCode: code,
    };
    setExplaining(true);
    setExplainResult(null);
    try {
      const result = await explainAvailability(input, createMockAdapter(explainMode));
      setExplainResult(result);
    } finally {
      setExplaining(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-200">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
              <CalendarClock className="text-white" size={22} />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-800 leading-tight">
                Smart Campus Room Availability
              </h1>
              <p className="text-xs sm:text-sm text-slate-500">
                Check if a room is free before you book it.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1.5 text-sm text-slate-600 bg-slate-100 rounded-lg px-3 py-2">
              <Clock size={14} className="text-slate-400" />
              <span className="hidden sm:inline text-slate-500">Now:</span>
              <input
                type="time"
                value={nowInput}
                onChange={(e) => setNowInput(e.target.value)}
                className="font-mono font-semibold tabular-nums bg-transparent border-none outline-none cursor-pointer text-slate-800"
                aria-label="Current time"
              />
            </div>
            <button
              type="button"
              onClick={refreshTime}
              title="Reset to real current time"
              className="flex items-center justify-center text-slate-500 bg-slate-100 hover:bg-slate-200 rounded-lg p-2 transition-colors"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Room selection */}
        <section>
          <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">
            1. Choose a room
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {rooms.map((room) => (
              <RoomCard
                key={room.id}
                room={room}
                selected={selectedRoomId === room.id}
                onSelect={() => setSelectedRoomId(room.id)}
              />
            ))}
          </div>
        </section>

        {/* Time selection */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-4">
            2. Pick a time
          </h2>
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="flex-1">
              <label htmlFor="start-time" className="block text-sm font-medium text-slate-600 mb-1.5">
                Start time
              </label>
              <div className="relative">
                <Clock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="start-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="flex-1">
              <label htmlFor="end-time" className="block text-sm font-medium text-slate-600 mb-1.5">
                End time
              </label>
              <div className="relative">
                <Clock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="end-time"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="flex-1 sm:flex-none">
              <p className="text-xs text-slate-500 sm:text-right">
                Duration: <span className="font-semibold text-slate-700">{duration > 0 ? `${duration} min` : '—'}</span>
                <br />
                Max: {MAX_BOOKING_MINUTES} min
              </p>
            </div>
          </div>
        </section>

        {/* Timeline */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-4">
            3. Room schedule (07:00 – 21:00)
          </h2>
          <Timeline
            room={selectedRoom}
            candidate={candidate}
            available={decision?.available ?? false}
          />
        </section>

        {/* Decision */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">
              4. Result
            </h2>
            <button
              type="button"
              onClick={reset}
              className="text-sm text-slate-500 hover:text-slate-700 transition-colors"
            >
              Reset
            </button>
          </div>

          {!decision && (
            <div className="text-center py-6 text-slate-400 text-sm">
              Select a room and enter a time to check availability.
            </div>
          )}

          {decision && candidate && decision.available && (
            <div className="flex items-start gap-3 rounded-lg bg-emerald-50 border border-emerald-200 p-4">
              <CheckCircle2 className="text-emerald-600 shrink-0 mt-0.5" size={24} />
              <div>
                <p className="font-semibold text-emerald-800">Available</p>
                <p className="text-sm text-emerald-700 mt-0.5">
                  {selectedRoom?.name} is free from {formatTime(candidate.start)} to {formatTime(candidate.end)}.
                  This is a check only — no booking is created.
                </p>
              </div>
            </div>
          )}

          {decision && !decision.available && (
            <div className="flex items-start gap-3 rounded-lg bg-red-50 border border-red-200 p-4">
              <XCircle className="text-red-600 shrink-0 mt-0.5" size={24} />
              <div>
                <p className="font-semibold text-red-800">Unavailable</p>
                <p className="text-sm text-red-700 mt-0.5">{decision.reason}</p>
              </div>
            </div>
          )}

          {decision && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <button
                  type="button"
                  onClick={handleExplain}
                  disabled={explaining}
                  className="flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-4 py-2.5 transition-colors"
                >
                  {explaining ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                  {explaining ? 'Explaining…' : 'Explain availability'}
                </button>
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <label htmlFor="mock-mode" className="whitespace-nowrap">Mock mode:</label>
                  <select
                    id="mock-mode"
                    value={explainMode}
                    onChange={(e) => setExplainMode(e.target.value as MockMode)}
                    disabled={explaining}
                    className="rounded-lg border border-slate-300 text-slate-700 bg-white px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                  >
                    <option value="ok">ok</option>
                    <option value="slow">slow</option>
                    <option value="error">error</option>
                    <option value="no-key">no-key</option>
                    <option value="bad-output">bad-output</option>
                  </select>
                </div>
              </div>

              {explainResult && (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                    AI-generated explanation (mock) — not a booking decision
                  </p>
                  {explainResult.ok ? (
                    <p className="text-sm text-slate-700 leading-relaxed">{explainResult.explanation}</p>
                  ) : (
                    <p className="text-sm text-slate-500 italic">{explainResult.fallback}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        <footer className="text-center text-xs text-slate-400 pt-2 pb-4">
          Fictional sample data — for demonstration only. No bookings are actually saved.
        </footer>
      </main>
    </div>
  );
}

export default App;
