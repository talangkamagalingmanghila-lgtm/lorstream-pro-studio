import React, { useState } from 'react';
import {
  Radio,
  ArrowRight,
  Crown,
  Plus,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  LogOut,
  ShieldCheck,
  Link2,
} from 'lucide-react';
import {
  buildRoomShareUrl,
  GENERATED_ASSETS,
  MASTER_CREATOR_EMAIL,
  sanitizeRoomId,
  type RoomSummary,
  type StudioUser,
} from '../types/studio';

interface RoomLobbyProps {
  user: StudioUser;
  isMaster: boolean;
  isDemoMode: boolean;
  activeRooms: RoomSummary[];
  onEnterRoom: (roomId: string) => void;
  onCreateMasterRoom: (roomId: string) => Promise<void>;
  onResetRoomOwner: (roomId: string) => Promise<void>;
  onDeleteRoom: (roomId: string) => Promise<void>;
  onSignOut: () => void;
}

export const RoomLobby: React.FC<RoomLobbyProps> = ({
  user,
  isMaster,
  isDemoMode,
  activeRooms,
  onEnterRoom,
  onCreateMasterRoom,
  onResetRoomOwner,
  onDeleteRoom,
  onSignOut,
}) => {
  const [roomInput, setRoomInput] = useState('');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [copiedRoomId, setCopiedRoomId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const slug = sanitizeRoomId(roomInput);
    if (slug.length < 2) {
      setRoomError('Enter at least 2 letters or numbers (e.g., client1, show-alpha).');
      return;
    }
    setRoomError(null);
    onEnterRoom(slug);
  };

  const handleCopyUrl = (roomId: string) => {
    void navigator.clipboard?.writeText(buildRoomShareUrl(roomId));
    setCopiedRoomId(roomId);
    window.setTimeout(() => setCopiedRoomId((prev) => (prev === roomId ? null : prev)), 1800);
  };

  return (
    <div className="min-h-screen studio-shell relative flex flex-col">
      {/* Subtle Ambient Stage Backdrop */}
      <div className="fixed inset-0 pointer-events-none">
        <img
          src={GENERATED_ASSETS.studioBackdrop}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B0F17]/90 via-[#0B0F17]/92 to-[#070A10]" />
      </div>

      {/* Compact Top Header */}
      <header className="relative z-10 h-14 px-4 sm:px-6 border-b border-[var(--studio-border)] studio-surface flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--studio-accent)] text-white flex items-center justify-center shrink-0">
            <Radio className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm sm:text-base font-bold text-white truncate">
              LORSTREAM PRO STUDIO
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              Multi-Client Isolated Room Router · 4-Slot Live Stages
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300">
            {isMaster && <Crown className="w-3.5 h-3.5 text-amber-400" />}
            <span className="font-medium truncate max-w-[180px]">{user.email}</span>
            <span className="text-slate-500">·</span>
            <span className={isDemoMode ? 'text-amber-300' : 'text-emerald-400'}>
              {isDemoMode ? 'Demo Mode' : 'Firebase Cloud'}
            </span>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="h-8 px-3 rounded-lg studio-surface-elevated border text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8">
        <div
          className={`w-full ${
            isMaster ? 'max-w-5xl grid lg:grid-cols-12 gap-6 items-start' : 'max-w-lg'
          }`}
        >
          {/* Left / Primary Card: Create or Join an Isolated Studio Room */}
          <section
            className={`${
              isMaster ? 'lg:col-span-5' : ''
            } studio-surface border rounded-2xl p-6 space-y-5 shadow-2xl`}
          >
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
                <ShieldCheck className="w-4 h-4" />
                <span>100% Isolated Client Room</span>
              </div>
              <h1 className="font-display text-2xl font-bold text-white tracking-tight">
                Create or Join Studio Room
              </h1>
              <p className="text-xs text-slate-400 leading-relaxed">
                Every room gets its own isolated 4-slot stage, VDO.Ninja stream IDs, backstage
                queue, chat, banners, and Primary Owner (Slot #0).
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="room-slug-input"
                  className="block text-xs font-semibold text-slate-300"
                >
                  Room Name / Slug
                </label>
                <div className="flex items-center rounded-lg studio-surface-elevated border focus-within:border-rose-500 overflow-hidden">
                  <span className="pl-3 pr-1.5 text-xs font-mono-tabular text-slate-500 select-none">
                    ?room=
                  </span>
                  <input
                    id="room-slug-input"
                    type="text"
                    maxLength={48}
                    value={roomInput}
                    onChange={(e) => {
                      setRoomInput(e.target.value);
                      setRoomError(null);
                    }}
                    placeholder="client1"
                    className="flex-1 h-10 pr-3 bg-transparent text-sm text-white font-mono-tabular focus:outline-none"
                  />
                </div>
                {roomError && <p className="text-[11px] text-rose-400">{roomError}</p>}
              </div>

              <button
                type="submit"
                className="w-full h-10 px-4 rounded-lg bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Enter Isolated Studio Room</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Quick Example Client Room Shortcuts */}
            <div className="pt-4 border-t border-[var(--studio-border)] space-y-2">
              <div className="text-[11px] font-semibold text-slate-400">
                Quick Launch Client Rooms
              </div>
              <div className="grid grid-cols-2 gap-2">
                {['client1', 'client2'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onEnterRoom(preset)}
                    className="h-9 px-3 rounded-lg studio-surface-elevated border hover:border-sky-400/70 text-xs font-mono-tabular text-slate-200 hover:text-white flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span>?room={preset}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-sky-400" />
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-black/30 border border-[var(--studio-border)] text-[11px] text-slate-400 space-y-1">
              <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-sky-400" />
                <span>Direct Room Routing</span>
              </div>
              <p>
                Share <span className="font-mono-tabular text-slate-200">?room=your-name</span>{' '}
                with guests or viewers so they land straight inside your isolated studio room.
              </p>
            </div>
          </section>

          {/* Right Panel (Master Creator Only): Master Room Switcher / Lobby */}
          {isMaster && (
            <section className="lg:col-span-7 studio-surface border border-amber-500/35 rounded-2xl p-6 space-y-4 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                    <Crown className="w-4 h-4" />
                    <span>Master Creator Lobby ({MASTER_CREATOR_EMAIL})</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-white mt-0.5">
                    Active Client Rooms ({activeRooms.length})
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const nextNum = activeRooms.length + 1;
                    const slug = sanitizeRoomId(roomInput) || `client${nextNum}`;
                    void onCreateMasterRoom(slug);
                    setRoomInput('');
                  }}
                  className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Unclaimed Room</span>
                </button>
              </div>

              {activeRooms.length === 0 ? (
                <div className="p-6 rounded-xl studio-surface-elevated border border-dashed text-center space-y-1.5">
                  <p className="text-sm font-semibold text-slate-200">No active rooms yet</p>
                  <p className="text-xs text-slate-400">
                    Create a room above or enter a slug on the left to spin up an isolated client
                    broadcast studio.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto studio-scroll pr-1">
                  {activeRooms.map((room) => (
                    <div
                      key={room.roomId}
                      className="p-3.5 rounded-xl studio-surface-elevated border hover:border-amber-400/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-white truncate">
                            {room.studioName}
                          </span>
                          <span className="font-mono-tabular text-[11px] px-1.5 py-0.5 rounded bg-black/50 border border-white/10 text-sky-300">
                            ?room={room.roomId}
                          </span>
                          {room.isLive && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-600 text-white uppercase">
                              ON AIR
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                          Primary Owner:{' '}
                          <span className="text-slate-200 font-medium">
                            {room.primaryOwnerUid
                              ? room.primaryOwnerName
                              : 'Unclaimed (First client auto-claims)'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEnterRoom(room.roomId)}
                          className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <span>Jump In</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(room.roomId)}
                          title="Copy direct ?room= client URL"
                          className="h-8 px-2.5 rounded-lg bg-black/40 border border-[var(--studio-border)] text-slate-200 hover:text-white text-xs flex items-center gap-1 cursor-pointer"
                        >
                          {copiedRoomId === room.roomId ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onResetRoomOwner(room.roomId)}
                          title="Reset Primary Owner Slot #0 for this room"
                          className="h-8 px-2.5 rounded-lg bg-black/40 border border-amber-500/30 text-amber-300 hover:border-amber-400 text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteRoom(room.roomId)}
                          title="Delete / reset room"
                          className="h-8 px-2.5 rounded-lg bg-black/40 border border-rose-500/30 text-rose-300 hover:bg-rose-900/50 text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
};
