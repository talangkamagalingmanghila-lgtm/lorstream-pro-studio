import React, { useEffect, useRef } from 'react';
import {
  Camera,
  CameraOff,
  Mic,
  MicOff,
  MonitorUp,
  Monitor,
  MonitorX,
  UserPlus,
  Video,
  Radio,
  Lock,
  CheckCircle2,
  LayoutGrid,
  PanelRight,
  Square,
  PanelTop,
  SlidersHorizontal,
  PlusCircle,
  EyeOff,
  Headphones,
  VolumeX,
} from 'lucide-react';
import type { AudioCaptureMode, Participant, StageLayoutMode } from '../types/studio';

interface BackstageDockProps {
  currentParticipant: Participant | null;
  backstageParticipants: Participant[];
  stageCount: number;
  canManageStage: boolean;
  isHostOrMaster: boolean;
  otherStageGuestCount: number;
  allOtherGuestsMuted: boolean;
  audioInputDevices: MediaDeviceInfo[];
  selectedMicDeviceId: string;
  audioMode: AudioCaptureMode;
  vdoEmbedMode: boolean;
  localScreenStream: MediaStream | null;
  demoScreenShareStaged: boolean;
  screenShareOnStage: boolean;
  screenSourceLabel: string;
  isDemoMode: boolean;
  stageLayout: StageLayoutMode;
  camScale: number;
  onLayoutChange: (layout: StageLayoutMode) => void;
  onCamScaleChange: (scale: number) => void;
  onToggleCam: () => void;
  onToggleMic: () => void;
  onSelectMicDevice: (deviceId: string) => void;
  onAudioModeChange: (mode: AudioCaptureMode) => void;
  onToggleMuteAllGuests: () => void;
  onStartScreenShare: () => void;
  onAddScreenToStage: () => void;
  onRemoveScreenFromStage: () => void;
  onStopScreenShare: () => void;
  onToggleVdoMode: () => void;
  onJoinBackstage: () => void;
  onAcceptToStage: (participant: Participant) => void;
  onToggleGuestDemoCam: (participant: Participant) => void;
  onAddDemoGuest: () => void;
}

const LAYOUT_OPTIONS: { id: StageLayoutMode; label: string; icon: React.ReactNode }[] = [
  { id: 'grid', label: 'Equal Grid', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
  { id: 'side', label: 'Side Strip (Gilid)', icon: <PanelRight className="w-3.5 h-3.5" /> },
  { id: 'center', label: 'Center Stage (Gitna)', icon: <Square className="w-3.5 h-3.5" /> },
  { id: 'top', label: 'Top Bar (Taas)', icon: <PanelTop className="w-3.5 h-3.5" /> },
];

const ScreenPreviewVideo: React.FC<{ stream: MediaStream }> = ({ stream }) => {
  const ref = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) {
      ref.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      className="w-full h-full object-contain bg-black"
    />
  );
};

function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'G';
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export const BackstageDock: React.FC<BackstageDockProps> = ({
  currentParticipant,
  backstageParticipants,
  stageCount,
  canManageStage,
  isHostOrMaster,
  otherStageGuestCount,
  allOtherGuestsMuted,
  audioInputDevices,
  selectedMicDeviceId,
  audioMode,
  vdoEmbedMode,
  localScreenStream,
  demoScreenShareStaged,
  screenShareOnStage,
  screenSourceLabel,
  isDemoMode,
  stageLayout,
  camScale,
  onLayoutChange,
  onCamScaleChange,
  onToggleCam,
  onToggleMic,
  onSelectMicDevice,
  onAudioModeChange,
  onToggleMuteAllGuests,
  onStartScreenShare,
  onAddScreenToStage,
  onRemoveScreenFromStage,
  onStopScreenShare,
  onToggleVdoMode,
  onJoinBackstage,
  onAcceptToStage,
  onToggleGuestDemoCam,
  onAddDemoGuest,
}) => {
  const isSelfOnStage = currentParticipant?.location === 'stage';
  const stageFull = stageCount >= 4;
  const hasStagedScreen = Boolean(localScreenStream) || demoScreenShareStaged;

  return (
    <div className="studio-surface border rounded-xl p-2.5 sm:p-3 space-y-2.5">
      {/* Row 1: Compact Hardware Controls + Layout Switcher + Cam Size Slider */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {currentParticipant ? (
            <>
              <button
                type="button"
                onClick={onToggleCam}
                className={`h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  currentParticipant.camOn
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-rose-600 hover:bg-rose-500 text-white'
                }`}
              >
                {currentParticipant.camOn ? (
                  <Camera className="w-3.5 h-3.5" />
                ) : (
                  <CameraOff className="w-3.5 h-3.5" />
                )}
                <span>{currentParticipant.camOn ? 'Cam ON' : 'Cam OFF'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleMic}
                className={`h-8 px-3 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  currentParticipant.micMuted
                    ? 'bg-rose-950/60 border-rose-500/40 text-rose-200 hover:bg-rose-900/60'
                    : 'studio-surface-elevated text-slate-100 hover:border-slate-500'
                }`}
              >
                {currentParticipant.micMuted ? (
                  <MicOff className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  <Mic className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>{currentParticipant.micMuted ? 'Muted' : 'Mic Live'}</span>
              </button>

              {/* Mic Input Device Selector + MONO / STEREO Hot-Swap Toggle (Host & Co-Hosts) */}
              <div className="flex items-center gap-1.5 px-2 h-8 rounded-lg studio-surface-elevated border">
                <Mic className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <select
                  aria-label="Microphone Input Device"
                  value={selectedMicDeviceId}
                  onChange={(e) => onSelectMicDevice(e.target.value)}
                  title="Choose microphone or audio interface (hot-swaps live without disconnecting)"
                  className="bg-transparent text-[11px] font-medium text-slate-100 max-w-[130px] sm:max-w-[160px] focus:outline-none cursor-pointer truncate"
                >
                  {audioInputDevices.length === 0 ? (
                    <option value="default" className="bg-slate-900 text-slate-100">
                      Default Microphone
                    </option>
                  ) : (
                    audioInputDevices.map((dev, idx) => (
                      <option
                        key={dev.deviceId || `mic_${idx}`}
                        value={dev.deviceId || 'default'}
                        className="bg-slate-900 text-slate-100"
                      >
                        {dev.label || `Microphone ${idx + 1}`}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div
                role="group"
                aria-label="Audio Capture Mode"
                className="flex items-center p-0.5 h-8 rounded-lg studio-surface-elevated border shrink-0"
              >
                <button
                  type="button"
                  onClick={() => onAudioModeChange('mono')}
                  title="MONO Voice Mode: channelCount 1, echo cancellation, noise suppression & auto gain enabled"
                  className={`h-6.5 px-2 rounded-md text-[10px] font-bold tracking-wide transition-colors cursor-pointer ${
                    audioMode === 'mono'
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  MONO
                </button>
                <button
                  type="button"
                  onClick={() => onAudioModeChange('stereo')}
                  title="STEREO Music/Singing Mode: channelCount 2, raw hi-fi audio with echo/noise suppression OFF"
                  className={`h-6.5 px-2 rounded-md text-[10px] font-bold tracking-wide flex items-center gap-1 transition-colors cursor-pointer ${
                    audioMode === 'stereo'
                      ? 'bg-fuchsia-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Headphones className="w-3 h-3" />
                  <span>STEREO</span>
                </button>
              </div>

              {(isSelfOnStage || canManageStage) && (
                <button
                  type="button"
                  onClick={onStartScreenShare}
                  title="Choose a Chrome Tab, Application Window, or Entire Screen (previews backstage before going live)"
                  className={`h-8 px-3 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    screenShareOnStage
                      ? 'bg-emerald-600 border-emerald-400 text-white hover:bg-emerald-500'
                      : hasStagedScreen
                        ? 'bg-sky-600/25 border-sky-400/70 text-sky-200 hover:bg-sky-600/35'
                        : 'studio-surface-elevated text-slate-100 hover:border-sky-400/70'
                  }`}
                >
                  <MonitorUp
                    className={`w-3.5 h-3.5 ${
                      screenShareOnStage ? 'text-white' : 'text-sky-400'
                    }`}
                  />
                  <span>
                    {screenShareOnStage
                      ? 'Share Screen (Live)'
                      : hasStagedScreen
                        ? 'Share Screen (Staged)'
                        : 'Share Screen'}
                  </span>
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={onJoinBackstage}
              className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Join Backstage</span>
            </button>
          )}

          {/* Host 1-Click "Mute All Guests" Quick-Toggle Button */}
          {isHostOrMaster && (
            <button
              type="button"
              disabled={otherStageGuestCount === 0}
              onClick={onToggleMuteAllGuests}
              title={
                otherStageGuestCount === 0
                  ? 'No other guests currently on stage'
                  : allOtherGuestsMuted
                    ? 'Unmute all on-stage co-hosts & guests'
                    : 'Mute all other on-stage participants in 1 click (ideal when singing or hosting)'
              }
              className={`h-8 px-3 rounded-lg text-xs font-semibold border flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                otherStageGuestCount === 0
                  ? 'studio-surface-elevated text-slate-500 cursor-not-allowed opacity-60'
                  : allOtherGuestsMuted
                    ? 'bg-rose-600 hover:bg-rose-500 border-rose-400 text-white cursor-pointer'
                    : 'studio-surface-elevated text-amber-200 border-amber-500/40 hover:border-amber-400 hover:bg-amber-950/30 cursor-pointer'
              }`}
            >
              <VolumeX className="w-3.5 h-3.5 shrink-0" />
              <span>
                {allOtherGuestsMuted && otherStageGuestCount > 0
                  ? `Unmute Guests (${otherStageGuestCount})`
                  : `Mute All Guests${otherStageGuestCount > 0 ? ` (${otherStageGuestCount})` : ''}`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleVdoMode}
            className={`h-8 px-2.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              vdoEmbedMode
                ? 'bg-sky-600/20 border-sky-400/60 text-sky-200'
                : 'studio-surface-elevated text-slate-300 hover:text-white'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{vdoEmbedMode ? 'VDO.Ninja' : 'Local Cam'}</span>
          </button>

          {isDemoMode && canManageStage && (
            <button
              type="button"
              onClick={onAddDemoGuest}
              className="h-8 px-2.5 rounded-lg studio-surface-elevated border text-xs font-semibold text-slate-200 hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Guest</span>
            </button>
          )}
        </div>

        {/* Camera Layout Switcher & Cam Size Slider (40% - 100%) */}
        {canManageStage && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-0.5 rounded-lg studio-surface-elevated border">
              {LAYOUT_OPTIONS.map((opt) => {
                const active = stageLayout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onLayoutChange(opt.id)}
                    className={`h-7 px-2 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[var(--studio-accent)] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {opt.icon}
                    <span className="hidden xl:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 px-2.5 h-8 rounded-lg studio-surface-elevated border text-xs">
              <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="text-[11px] text-slate-300 whitespace-nowrap">Cam Size</span>
              <input
                type="range"
                min={40}
                max={100}
                step={2}
                value={camScale}
                onChange={(e) => onCamScaleChange(Number(e.target.value))}
                aria-label="Camera Grid Size Scale"
                className="w-20 sm:w-24 accent-sky-400 cursor-pointer"
              />
              <span className="font-mono-tabular text-[11px] text-white w-8 text-right">
                {camScale}%
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Screen Share Backstage Staging Preview Card (Private preview before pushing live) */}
      {hasStagedScreen && (
        <div
          className={`p-2.5 rounded-xl border transition-colors ${
            screenShareOnStage
              ? 'bg-emerald-950/25 border-emerald-500/60'
              : 'bg-sky-950/25 border-sky-500/50'
          }`}
        >
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Compact 16:9 Private Preview Video Box */}
            <div className="relative w-full sm:w-52 aspect-video rounded-lg overflow-hidden bg-black border border-white/15 shrink-0">
              {localScreenStream ? (
                <ScreenPreviewVideo stream={localScreenStream} />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-gradient-to-br from-slate-900 via-[#0E1726] to-slate-950">
                  <Monitor className="w-6 h-6 text-sky-400 mb-1" />
                  <span className="text-[11px] font-semibold text-white">
                    Staged Screen Preview
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Chrome Tab / Window / Screen
                  </span>
                </div>
              )}

              <div
                className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider uppercase flex items-center gap-1 ${
                  screenShareOnStage
                    ? 'bg-emerald-600 text-white'
                    : 'bg-black/80 text-amber-300 border border-amber-400/40'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    screenShareOnStage ? 'bg-white animate-pulse' : 'bg-amber-400'
                  }`}
                />
                <span>{screenShareOnStage ? 'Live on Stage' : 'Backstage Preview'}</span>
              </div>
            </div>

            {/* Staging Status & Action Controls */}
            <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-xs font-bold text-white">
                    Screen Share Backstage Preview
                  </span>
                  <span className="text-[11px] font-medium text-sky-300 truncate">
                    · {screenSourceLabel}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  {screenShareOnStage
                    ? 'Currently live on the 16:9 stage with cameras docked in Side Strip (Gilid). Remove to hide back to backstage or stop sharing.'
                    : 'Private preview only — viewers cannot see this yet. Verify your Chrome Tab, Window, or Entire Screen, then click Add to Screen.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {screenShareOnStage ? (
                  <button
                    type="button"
                    onClick={onRemoveScreenFromStage}
                    className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Remove from Screen</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onAddScreenToStage}
                    className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer shadow-sm"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Add to Screen</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onStartScreenShare}
                  title="Pick a different Chrome Tab, Application Window, or Entire Screen"
                  className="h-8 px-3 rounded-lg studio-surface-elevated border hover:border-sky-400/70 text-slate-200 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MonitorUp className="w-3.5 h-3.5 text-sky-400" />
                  <span>Change Source</span>
                </button>

                <button
                  type="button"
                  onClick={onStopScreenShare}
                  className="h-8 px-3 rounded-lg bg-rose-950/70 hover:bg-rose-700 border border-rose-500/40 text-rose-100 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MonitorX className="w-3.5 h-3.5" />
                  <span>Stop Sharing</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Row 2: Backstage Green Room Queue (Responsive Two-Row Stacked Cards — Zero Text Overlap) */}
      <div className="pt-2.5 border-t border-[var(--studio-border)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-display font-semibold text-white">Backstage Green Room</span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-400">
              Open-Cam Gate ({stageCount}/4 stage slots active)
            </span>
          </div>
          {!hasStagedScreen && (isSelfOnStage || canManageStage) && (
            <span className="text-[11px] text-slate-400 hidden md:inline">
              Tip: Click Share Screen to pick a Chrome Tab, Window, or Entire Screen for private backstage preview.
            </span>
          )}
        </div>

        {backstageParticipants.length === 0 ? (
          <div className="px-3 py-2.5 rounded-lg studio-surface-elevated border text-xs text-slate-400">
            No guests waiting backstage. Guests enter here and turn their camera ON before being
            accepted to stage.
          </div>
        ) : (
          <div
            className="grid gap-3"
            style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}
          >
            {backstageParticipants.map((guest) => {
              const canAccept = canManageStage && guest.camOn && !stageFull;
              const isSelfGuest = guest.uid === currentParticipant?.uid;

              return (
                <div
                  key={guest.uid}
                  className="p-3 rounded-lg studio-surface-elevated border flex flex-col gap-2.5"
                >
                  {/* Top Row: Avatar, Full Name, Clear Status Badge (Zero Overlap) */}
                  <div className="flex items-center justify-between gap-2.5 min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {guest.avatarUrl ? (
                        <img
                          src={guest.avatarUrl}
                          alt={guest.displayName}
                          referrerPolicy="no-referrer"
                          className={`w-9 h-9 rounded-full object-cover border shrink-0 ${
                            guest.camOn
                              ? 'border-emerald-500/80'
                              : 'border-amber-500/50 opacity-75'
                          }`}
                        />
                      ) : (
                        <div
                          className={`w-9 h-9 rounded-full bg-slate-900 border flex items-center justify-center font-display text-xs font-bold text-white shrink-0 ${
                            guest.camOn ? 'border-emerald-500/80' : 'border-amber-500/50'
                          }`}
                        >
                          {getInitials(guest.displayName)}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">
                          {guest.displayName}
                        </div>
                        <div className="text-[11px] text-slate-400 capitalize truncate">
                          {guest.role}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {guest.camOn ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Cam ON</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 whitespace-nowrap">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>Cam OFF</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bottom Row: Side-by-Side Cam On/Off and Accept to Stage Buttons (flex-1 each) */}
                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--studio-border)]">
                    <button
                      type="button"
                      disabled={!isSelfGuest && !isDemoMode}
                      onClick={() =>
                        isSelfGuest ? onToggleCam() : onToggleGuestDemoCam(guest)
                      }
                      className={`flex-1 h-8 px-2.5 rounded-md border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        !isSelfGuest && !isDemoMode
                          ? 'border-[var(--studio-border)] text-slate-500 cursor-not-allowed'
                          : guest.camOn
                            ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/50 cursor-pointer'
                            : 'bg-amber-950/40 border-amber-500/40 text-amber-200 hover:bg-amber-900/50 cursor-pointer'
                      }`}
                    >
                      {guest.camOn ? 'Turn Cam Off' : 'Turn Cam On'}
                    </button>

                    {canManageStage && (
                      <button
                        type="button"
                        disabled={!canAccept}
                        onClick={() => onAcceptToStage(guest)}
                        title={
                          !guest.camOn
                            ? 'Guest must turn ON webcam first'
                            : stageFull
                              ? 'All 4 stage slots are full'
                              : 'Move guest onto Stage'
                        }
                        className={`flex-1 h-8 px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                          canAccept
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                            : 'bg-slate-800/90 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {stageFull ? 'Stage Full' : 'Accept to Stage'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
