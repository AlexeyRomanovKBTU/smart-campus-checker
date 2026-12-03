import { Users, Ban, MapPin } from 'lucide-react';
import type { Room } from '@/types';
import { bookings } from '@/data';

interface RoomCardProps {
  room: Room;
  selected: boolean;
  onSelect: () => void;
}

export function RoomCard({ room, selected, onSelect }: RoomCardProps) {
  const roomBookings = bookings.filter((b) => b.roomId === room.id);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`text-left rounded-xl border-2 p-4 transition-all duration-200 w-full ${
        selected
          ? 'border-blue-500 bg-blue-50 shadow-md'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-slate-800 truncate">{room.name}</h3>
          <div className="flex items-center gap-1 text-sm text-slate-500 mt-1">
            <MapPin size={14} className="shrink-0" />
            <span className="truncate">{room.building}</span>
          </div>
        </div>
        {room.blocked ? (
          <span className="flex items-center gap-1 rounded-full bg-red-100 text-red-700 text-xs font-medium px-2.5 py-1 shrink-0">
            <Ban size={12} />
            Blocked
          </span>
        ) : (
          <span className="flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-medium px-2.5 py-1 shrink-0">
            <Users size={12} />
            {room.capacity}
          </span>
        )}
      </div>

      {roomBookings.length > 0 && (
        <div className="mt-3 space-y-1">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">
            Today's bookings
          </p>
          {roomBookings.map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 rounded-md px-2 py-1"
            >
              <span>
                {formatTimeLabel(b.start)} – {formatTimeLabel(b.end)}
              </span>
              <span className="truncate ml-2">{b.bookedBy}</span>
            </div>
          ))}
        </div>
      )}
    </button>
  );
}

function formatTimeLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
