import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  ArrowDownToLine,
  X,
  Music,
  Monitor,
  Radio,
  Pencil,
  Check,
  Upload,
  CircleUserRound,
  Film,
  GripHorizontal,
  Sparkles,
  Video,
} from 'lucide-react';
import {
  buildVdoRoomId,
  buildVdoStreamId,
  type AudioCaptureMode,
  type CameraOffMode,
  type FloatingReactionItem,
  type FlyingMoneyCelebrationItem,
  type LocalMediaAssets,
  type Participant,
  type SlotCameraOffConfig,
  type StudioConfig,
} from '../types/studio';
import { StageBackdrop3D } from './StageBackdrop3D';

interface BroadcastStageProps {
  config: StudioConfig;
  currentUid: string;
  stageParticipants: Participant[];
  canManageStage: boolean;
  isHostOrMaster: boolean;
  audioMode: AudioCaptureMode;
  vdoEmbedMode: boolean;
  localCameraStream: MediaStream | null;
  localScreenStream: MediaStream | null;
  screenShareOnStage: boolean;
  screenSourceLabel: string;
  onRemoveScreenFromStage: () => void;
  voiceLevels: Record<string, number>;
  mediaAssets: LocalMediaAssets;
  slotCameraOffConfigs: Record<string, SlotCameraOffConfig>;
  onUpdateSlotCameraOff: (
    uid: string,
    patch: Partial<SlotCameraOffConfig>
  ) => void;
  onUploadSlotCameraOffMedia: (
    uid: string,
    mode: CameraOffMode,
    file: File
  ) => void;
  onRenameParticipant: (participant: Participant, newName: string) => void;
  onCamScaleChange: (scale: number) => void;
  activeBumper: 'intro' | 'outro' | null;
  onStopBumper: () => void;
  floatingReactions: FloatingReactionItem[];
  flyingMoneyCelebrations: FlyingMoneyCelebrationItem[];
  onMuteParticipant: (participant: Participant) => void;
  onLowerParticipant: (participant: Participant) => void;
  onUnpinChat: () => void;
  liveElapsedSeconds: number;
}

const VideoStreamView: React.FC<{
  stream: MediaStream;
  muted?: boolean;
  className?: string;
}> = ({ stream, muted = true, className = 'w-full h-full object-cover' }) => {
  const ref = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) {
      ref.current.srcObject = stream;
    }
  }, [stream]);

  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
};

function formatTimer(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'S';
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export const BroadcastStage: React.FC<BroadcastStageProps> = ({
  config,
  currentUid,
  stageParticipants,
  canManageStage,
  isHostOrMaster,
  audioMode,
  vdoEmbedMode,
  localCameraStream,
  localScreenStream,
  screenShareOnStage,
  screenSourceLabel,
  onRemoveScreenFromStage,
  voiceLevels,
  mediaAssets,
  slotCameraOffConfigs,
  onUpdateSlotCameraOff,
  onUploadSlotCameraOffMedia,
  onRenameParticipant,
  onCamScaleChange,
  activeBumper,
  onStopBumper,
  floatingReactions,
  flyingMoneyCelebrations,
  onMuteParticipant,
  onLowerParticipant,
  onUnpinChat,
  liveElapsedSeconds,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [isResizing, setIsResizing] = useState(false);

  // Aggregate peak audio energy across active stage participants so the 3D mic & EQ bars react live
  const maxStageAudioLevel = stageParticipants.reduce((max, p) => {
    if (p.micMuted) return max;
    return Math.max(max, voiceLevels[p.uid] || 0);
  }, 0);

  // Only render the shared screen on the main 16:9 stage when explicitly pushed via "Add to Screen"
  const isScreenShareLayout =
    screenShareOnStage ||
    stageParticipants.some((p) => p.uid !== currentUid && p.screenSharing);

  const layout = config.stageLayout || 'grid';
  const camScale = Math.max(40, Math.min(100, config.camScale ?? 100));
  const bannerAnim = config.bannerAnimation || 'marquee';
  const stageBgPreset = config.stageBgPreset || 'neon-mic-3d';

  // Dynamic Active-Only Stage Participants (Sorted by slotIndex, zero empty slot placeholders)
  const activeStageParticipants = [...stageParticipants].sort(
    (a, b) => a.slotIndex - b.slotIndex
  );
  const activeCount = activeStageParticipants.length;

  const startRename = (p: Participant) => {
    setEditingUid(p.uid);
    setNameDraft(p.displayName);
  };

  const commitRename = (p: Participant) => {
    const trimmed = nameDraft.trim().slice(0, 80);
    setEditingUid(null);
    if (trimmed && trimmed !== p.displayName) {
      onRenameParticipant(p, trimmed);
    }
  };

  // Draggable resize handle on camera grid container (smoothly adjusts 40% - 100%)
  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canManageStage) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const startScale = camScale;
    const stageWidth = stageRef.current?.clientWidth || 960;
    const stageHeight = stageRef.current?.clientHeight || 540;
    setIsResizing(true);

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      let deltaPct = 0;
      if (layout === 'side') {
        deltaPct = (-dx / stageWidth) * 140;
      } else if (layout === 'top') {
        deltaPct = (dy / stageHeight) * 140;
      } else {
        deltaPct = ((dx / stageWidth + dy / stageHeight) / 2) * 130;
      }
      const next = Math.round(Math.max(40, Math.min(100, startScale + deltaPct)));
      onCamScaleChange(next);
    };

    const onUp = () => {
      setIsResizing(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Dynamic CSS Grid classes based on active participant count (1 = full stage, 2 = 2-col split, 3-4 = 2x2 grid)
  const dynamicGridClasses =
    activeCount <= 1
      ? 'grid-cols-1 grid-rows-1'
      : activeCount === 2
        ? 'grid-cols-2 grid-rows-1'
        : 'grid-cols-2 grid-rows-2';

  const dynamicTopBarColsClass =
    activeCount <= 1
      ? 'grid-cols-1'
      : activeCount === 2
        ? 'grid-cols-2'
        : activeCount === 3
          ? 'grid-cols-3'
          : 'grid-cols-4';

  const renderCameraTile = (p: Participant, compact = false) => {
    const isSelf = p.uid === currentUid;
    const canRename = isSelf || canManageStage;
    const level = p.micMuted ? 0 : voiceLevels[p.uid] || 0;
    const isSpeakingGlow = config.voiceGlowEnabled && !p.micMuted && level > 0.14;
    const camOffCfg: SlotCameraOffConfig = slotCameraOffConfigs[p.uid] || {
      mode: 'circle',
      avatarMediaUrl: p.avatarUrl || null,
      fullBoxMediaUrl: null,
      fullBoxMediaType: null,
    };

    const isolatedRoom = config.vdoRoomId || buildVdoRoomId(config.roomId);
    const isolatedStreamId = buildVdoStreamId(config.roomId, p.slotIndex);
    const stereoParam = audioMode === 'stereo' ? '&stereo=1&noap' : '';
    const vdoUrl = isSelf
      ? `https://vdo.ninja/?room=${encodeURIComponent(isolatedRoom)}&push=${encodeURIComponent(
          isolatedStreamId
        )}${stereoParam}&cleanoutput&autostart`
      : `https://vdo.ninja/?room=${encodeURIComponent(isolatedRoom)}&view=${encodeURIComponent(
          isolatedStreamId
        )}&cleanoutput&autostart`;

    const isEditingThis = editingUid === p.uid;
    const motionEnabled = Boolean(config.cameraMovementEnabled);
    const motionPreset = config.cameraMovementPreset || 'slow-breathe';

    // Gentle Float hovers the camera tile itself; zoom/pan/groove smoothly animate the inner feed inside overflow-hidden
    const tileMotionClass =
      motionEnabled && motionPreset === 'gentle-float' ? 'animate-cam-gentle-float' : '';
    const feedMotionClass = !motionEnabled
      ? ''
      : motionPreset === 'slow-breathe'
        ? 'animate-cam-slow-breathe'
        : motionPreset === 'cinematic-pan'
          ? 'animate-cam-cinematic-pan'
          : motionPreset === 'heartbeat-groove'
            ? 'animate-cam-heartbeat-groove'
            : '';

    return (
      <div
        key={p.uid}
        className={`group relative rounded-lg overflow-hidden bg-[#0A0F1A] border transition-shadow duration-150 ${
          compact ? 'flex-1 min-h-0' : 'h-full min-h-[110px]'
        } ${tileMotionClass}`}
        style={{
          borderColor: isSpeakingGlow ? 'var(--studio-ring)' : 'var(--studio-stage-border)',
          boxShadow: isSpeakingGlow ? 'var(--studio-glow-shadow)' : 'none',
        }}
      >
        {/* Video / Camera-Off Visual Layer */}
        <div className={`w-full h-full ${feedMotionClass}`}>
        {vdoEmbedMode && p.camOn ? (
          <iframe
            title={`VDO.Ninja Slot ${p.slotIndex} — ${p.displayName}`}
            src={vdoUrl}
            allow="camera *; microphone *; autoplay; fullscreen; display-capture; picture-in-picture"
            className="w-full h-full border-0 bg-black"
          />
        ) : p.camOn ? (
          isSelf && localCameraStream ? (
            <VideoStreamView stream={localCameraStream} muted />
          ) : (
            <div className="relative w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0F172A] via-[#131C2E] to-[#090D16] p-4">
              <div className="w-16 h-16 rounded-full bg-slate-800/90 border border-slate-600/70 flex items-center justify-center text-white font-display text-xl font-bold mb-2">
                {getInitials(p.displayName)}
              </div>
              <div className="text-xs font-semibold text-emerald-400">Camera Live</div>
              <div className="text-[11px] text-slate-400 mt-0.5 text-center truncate max-w-full">
                {isSelf ? 'Webcam Active (Preview Mode)' : `WebRTC Feed · Slot #${p.slotIndex}`}
              </div>
            </div>
          )
        ) : (
          /* CAMERA OFF CUSTOM VISUALS (Option A: Animated Profile Circle vs Option B: Full-Box Custom Animation) */
          <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#090D16] overflow-hidden">
            {camOffCfg.mode === 'full-box' ? (
              <>
                {camOffCfg.fullBoxMediaUrl ? (
                  camOffCfg.fullBoxMediaType === 'video' ? (
                    <video
                      src={camOffCfg.fullBoxMediaUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={camOffCfg.fullBoxMediaUrl}
                      alt={`${p.displayName} camera-off animation`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#111827] via-[#161F34] to-[#0B0F19]">
                    <Film className="w-7 h-7 text-sky-400 mb-2 opacity-80" />
                    <div className="text-xs font-semibold text-slate-200">
                      Full-Box Custom Animation
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 max-w-[200px]">
                      Upload a looping .mp4 or .gif to fill this camera box.
                    </p>
                  </div>
                )}

                {(isSelf || canManageStage) && (
                  <label className="absolute bottom-11 left-1/2 -translate-x-1/2 z-20 px-2.5 py-1 rounded-md bg-black/80 hover:bg-slate-800 border border-white/20 text-[11px] font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <Upload className="w-3 h-3 text-sky-400" />
                    <span>{camOffCfg.fullBoxMediaUrl ? 'Change .mp4/.gif' : 'Upload .mp4/.gif'}</span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,image/gif,image/webp,image/png"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onUploadSlotCameraOffMedia(p.uid, 'full-box', f);
                      }}
                    />
                  </label>
                )}
              </>
            ) : (
              /* Option A: Large Glowing Circular Avatar Frame with Floating/Breathing Ring */
              <div className="relative flex flex-col items-center justify-center p-3">
                <div className="relative animate-camoff-float flex items-center justify-center">
                  {/* Breathing Outer Glow Ring */}
                  <div
                    className="absolute -inset-2.5 rounded-full animate-camoff-ring pointer-events-none"
                    style={{
                      border: '2px solid var(--studio-ring)',
                      boxShadow: '0 0 26px var(--studio-ring)',
                    }}
                  />
                  {/* Circular Avatar Frame */}
                  <div
                    className={`relative rounded-full overflow-hidden border-2 bg-slate-900 flex items-center justify-center ${
                      compact ? 'w-14 h-14' : 'w-24 h-24 sm:w-28 sm:h-28'
                    }`}
                    style={{ borderColor: 'var(--studio-accent)' }}
                  >
                    {camOffCfg.avatarMediaUrl ? (
                      <img
                        src={camOffCfg.avatarMediaUrl}
                        alt={p.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-display text-2xl sm:text-3xl font-bold text-white">
                        {getInitials(p.displayName)}
                      </span>
                    )}
                  </div>
                </div>

                {(isSelf || canManageStage) && !compact && (
                  <label className="mt-4 px-2.5 py-1 rounded-md bg-black/75 hover:bg-slate-800 border border-white/15 text-[11px] font-semibold text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <Upload className="w-3 h-3 text-sky-400" />
                    <span>Upload Avatar/GIF</span>
                    <input
                      type="file"
                      accept="image/gif,image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onUploadSlotCameraOffMedia(p.uid, 'circle', f);
                      }}
                    />
                  </label>
                )}
              </div>
            )}
          </div>
        )}
        </div>

        {/* Camera-Off Mode Toggle Pill Bar (Option A vs Option B) — stays crisp above animated feed */}
        {!p.camOn && (isSelf || canManageStage) && (
          <div className="absolute top-2 left-2 z-20 flex items-center gap-0.5 p-0.5 rounded-md bg-black/80 border border-white/15">
            <button
              type="button"
              onClick={() => onUpdateSlotCameraOff(p.uid, { mode: 'circle' })}
              title="Option A: Animated Profile Circle"
              className={`px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                camOffCfg.mode === 'circle'
                  ? 'bg-[var(--studio-accent)] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <CircleUserRound className="w-3 h-3" />
              <span className="hidden sm:inline">Circle</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateSlotCameraOff(p.uid, { mode: 'full-box' })}
              title="Option B: Full-Box Custom Animation"
              className={`px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                camOffCfg.mode === 'full-box'
                  ? 'bg-[var(--studio-accent)] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Film className="w-3 h-3" />
              <span className="hidden sm:inline">Full-Box</span>
            </button>
          </div>
        )}

        {/* Voice Level Meter Bar */}
        {config.voiceGlowEnabled && !p.micMuted && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/40 overflow-hidden pointer-events-none">
            <div
              className="h-full transition-transform duration-100 origin-left"
              style={{
                backgroundColor: 'var(--studio-ring)',
                transform: `scaleX(${Math.max(0.05, Math.min(1, level))})`,
              }}
            />
          </div>
        )}

        {/* Direct Editable Name Badge on Camera Slot */}
        <div className="absolute left-2 bottom-2 right-2 z-20 flex items-center justify-between gap-2">
          {isEditingThis ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitRename(p);
              }}
              className="flex items-center gap-1 bg-black/90 border border-sky-400 rounded px-2 py-0.5 max-w-full"
            >
              <input
                type="text"
                autoFocus
                maxLength={80}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onBlur={() => commitRename(p)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setEditingUid(null);
                }}
                placeholder="Enter channel name..."
                className="bg-transparent text-xs font-semibold text-white outline-none w-36 sm:w-44"
              />
              <button
                type="submit"
                aria-label="Save display name"
                className="p-0.5 text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              disabled={!canRename}
              onClick={() => canRename && startRename(p)}
              title={canRename ? 'Click to edit your display/channel name' : p.displayName}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded bg-black/80 backdrop-blur-sm border border-white/10 text-white text-xs font-semibold max-w-[88%] ${
                canRename ? 'hover:border-sky-400/80 cursor-pointer' : 'cursor-default'
              }`}
            >
              {p.micMuted ? (
                <MicOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              ) : (
                <Mic
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: isSpeakingGlow ? 'var(--studio-ring)' : '#4ade80' }}
                />
              )}
              <span className="truncate">{p.displayName}</span>
              {p.micMuted && (
                <span className="px-1.5 py-0.2 rounded bg-rose-600 text-[9px] font-bold tracking-wider text-white shrink-0">
                  MUTED
                </span>
              )}
              {canRename && <Pencil className="w-3 h-3 text-slate-400 shrink-0" />}
            </button>
          )}
        </div>

        {/* Always-Visible Individual Mic Mute / Unmute Button (Host remote control + Self toggle) + Lower Control */}
        <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5">
          {isSelf || isHostOrMaster ? (
            <button
              type="button"
              onClick={() => onMuteParticipant(p)}
              title={
                p.micMuted
                  ? isSelf
                    ? 'Unmute your microphone'
                    : `Remotely unmute ${p.displayName}`
                  : isSelf
                    ? 'Mute your microphone'
                    : `Remotely mute ${p.displayName}`
              }
              className={`h-7 px-2.5 rounded-md border text-white text-[11px] font-bold flex items-center gap-1.5 shadow-lg transition-all cursor-pointer ${
                p.micMuted
                  ? 'bg-rose-600 hover:bg-rose-500 border-rose-300/80 shadow-[0_0_12px_rgba(225,29,72,0.55)]'
                  : 'bg-emerald-600/90 hover:bg-emerald-500 border-emerald-300/60 shadow-[0_0_10px_rgba(16,185,129,0.35)]'
              }`}
            >
              {p.micMuted ? (
                <>
                  <MicOff className="w-3.5 h-3.5 shrink-0" />
                  <span>MUTED</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">LIVE</span>
                </>
              )}
            </button>
          ) : (
            <div
              title={p.micMuted ? `${p.displayName} is muted` : `${p.displayName} mic live`}
              className={`h-7 px-2 rounded-md border text-white text-[10px] font-bold flex items-center gap-1 shadow-md ${
                p.micMuted
                  ? 'bg-rose-600/95 border-rose-300/70'
                  : 'bg-emerald-600/80 border-emerald-300/50'
              }`}
            >
              {p.micMuted ? (
                <>
                  <MicOff className="w-3 h-3 shrink-0" />
                  <span>MUTED</span>
                </>
              ) : (
                <Mic className="w-3 h-3 shrink-0" />
              )}
            </div>
          )}

          {canManageStage && (
            <button
              type="button"
              onClick={() => onLowerParticipant(p)}
              title="Lower guest to backstage"
              className="h-7 px-2 rounded-md bg-black/80 hover:bg-rose-700 border border-white/20 text-white text-[11px] font-medium flex items-center gap-1 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
            >
              <ArrowDownToLine className="w-3 h-3" />
              <span className="hidden md:inline">Lower</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  // Compute dynamic active-only camera grid wrapper styles (no empty placeholder boxes)
  const renderResizableCameraGrid = () => {
    if (isScreenShareLayout) {
      const stripWidthPct = Math.round(18 + ((camScale - 40) / 60) * 18); // 18% to 36%
      return (
        <div className="w-full h-full flex gap-2.5">
          {/* Primary Shared Screen / Window / Chrome Tab Canvas */}
          <div className="flex-1 min-w-0 relative rounded-lg overflow-hidden bg-slate-950 border border-sky-400/50">
            {localScreenStream ? (
              <VideoStreamView
                stream={localScreenStream}
                muted
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-900 via-[#0E1726] to-slate-950">
                <Monitor className="w-10 h-10 text-sky-400 mb-3" />
                <p className="font-display text-xl font-semibold text-white">
                  Shared Screen Live ({screenSourceLabel})
                </p>
                <p className="text-xs text-slate-300 mt-1 max-w-md">
                  Active stage cameras automatically docked into the Side Strip (Gilid) layout.
                </p>
              </div>
            )}
            <div className="absolute left-3 bottom-3 px-2.5 py-1 rounded bg-black/80 text-white text-xs font-medium flex items-center gap-1.5">
              <Monitor className="w-3.5 h-3.5 text-sky-400" />
              <span>Live Screen · {screenSourceLabel}</span>
            </div>
            {screenShareOnStage && canManageStage && (
              <button
                type="button"
                onClick={onRemoveScreenFromStage}
                className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-black/85 hover:bg-amber-600 border border-white/20 text-white text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Remove from Screen</span>
              </button>
            )}
          </div>

          {/* Resizable Vertical Camera Side Strip (Active participants only) */}
          {activeCount > 0 && (
            <div
              className="relative flex flex-col gap-2 min-h-0 shrink-0 transition-all duration-300"
              style={{ width: `${stripWidthPct}%` }}
            >
              {activeStageParticipants.map((participant) => renderCameraTile(participant, true))}
            </div>
          )}
        </div>
      );
    }

    // No active participants on stage yet: show clean dark standby prompt (zero numbered empty slots)
    if (activeCount === 0) {
      return (
        <div className="w-full h-full flex items-center justify-center">
          <div className="px-6 py-5 rounded-xl bg-black/60 backdrop-blur-md border border-white/10 text-center max-w-sm">
            <div className="w-11 h-11 rounded-full bg-slate-900 border border-white/10 flex items-center justify-center text-slate-400 mx-auto mb-2.5">
              <Video className="w-5 h-5" />
            </div>
            <p className="font-display text-sm font-semibold text-white">Stage Ready</p>
            <p className="text-xs text-slate-400 mt-1">
              Turn on your camera or promote a guest from Backstage to appear live on stage.
            </p>
          </div>
        </div>
      );
    }

    // Standard 4 Layouts with Dynamic Active-Only Slots + Draggable Resize Handle
    if (layout === 'side') {
      const widthPct = Math.round(22 + ((camScale - 40) / 60) * 26); // 22% to 48%
      return (
        <div className="w-full h-full flex justify-end items-stretch">
          <div
            className="relative flex flex-col gap-2 h-full transition-all duration-300"
            style={{ width: `${widthPct}%` }}
          >
            {activeStageParticipants.map((participant) => renderCameraTile(participant, true))}
            {canManageStage && (
              <div
                onPointerDown={handleResizePointerDown}
                title="Drag left/right to resize Side Strip"
                className={`absolute -left-2.5 top-1/2 -translate-y-1/2 z-30 w-5 h-12 rounded-md bg-black/85 border flex items-center justify-center cursor-ew-resize ${
                  isResizing ? 'border-sky-400 text-sky-300' : 'border-white/25 text-slate-300 hover:border-sky-400'
                }`}
              >
                <GripHorizontal className="w-3.5 h-3.5 rotate-90" />
              </div>
            )}
          </div>
        </div>
      );
    }

    if (layout === 'top') {
      const heightPct = Math.round(24 + ((camScale - 40) / 60) * 38); // 24% to 62%
      return (
        <div className="w-full h-full flex flex-col justify-start items-center">
          <div
            className={`relative grid ${dynamicTopBarColsClass} gap-2 w-full transition-all duration-300`}
            style={{ height: `${heightPct}%` }}
          >
            {activeStageParticipants.map((participant) => renderCameraTile(participant, true))}
            {canManageStage && (
              <div
                onPointerDown={handleResizePointerDown}
                title="Drag up/down to resize Top Bar"
                className={`absolute -bottom-2.5 left-1/2 -translate-x-1/2 z-30 h-5 w-12 rounded-md bg-black/85 border flex items-center justify-center cursor-ns-resize ${
                  isResizing ? 'border-sky-400 text-sky-300' : 'border-white/25 text-slate-300 hover:border-sky-400'
                }`}
              >
                <GripHorizontal className="w-3.5 h-3.5" />
              </div>
            )}
          </div>
        </div>
      );
    }

    if (layout === 'center') {
      const boxPct = Math.round(40 + ((camScale - 40) / 60) * 52); // 40% to 92%
      return (
        <div className="w-full h-full flex items-center justify-center">
          <div
            className={`relative grid ${dynamicGridClasses} gap-2.5 transition-all duration-300`}
            style={{ width: `${boxPct}%`, height: `${boxPct}%` }}
          >
            {activeStageParticipants.map((participant) => renderCameraTile(participant, false))}
            {canManageStage && (
              <div
                onPointerDown={handleResizePointerDown}
                title="Drag corner to resize Center Stage"
                className={`absolute -right-2 -bottom-2 z-30 w-6 h-6 rounded-md bg-black/90 border flex items-center justify-center cursor-nwse-resize ${
                  isResizing ? 'border-sky-400 text-sky-300' : 'border-white/30 text-slate-200 hover:border-sky-400'
                }`}
              >
                <GripHorizontal className="w-3.5 h-3.5 -rotate-45" />
              </div>
            )}
          </div>
        </div>
      );
    }

    // Default: Equal Grid ('grid') — 1 active = full stage, 2 = side-by-side split, 3-4 = clean 2x2 grid (zero empty slots)
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div
          className={`relative grid ${dynamicGridClasses} gap-2.5 transition-all duration-300`}
          style={{ width: `${camScale}%`, height: `${camScale}%` }}
        >
          {activeStageParticipants.map((participant) => renderCameraTile(participant, false))}
          {canManageStage && (
            <div
              onPointerDown={handleResizePointerDown}
              title="Drag to resize camera grid (40%–100%)"
              className={`absolute -right-2 -bottom-2 z-30 w-6 h-6 rounded-md bg-black/90 border flex items-center justify-center cursor-nwse-resize ${
                isResizing ? 'border-sky-400 text-sky-300' : 'border-white/30 text-slate-200 hover:border-sky-400'
              }`}
            >
              <GripHorizontal className="w-3.5 h-3.5 -rotate-45" />
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      ref={stageRef}
      className="relative w-full aspect-video rounded-xl overflow-hidden border bg-[#060910] select-none"
      style={{ borderColor: 'var(--studio-stage-border)' }}
    >
      {/* Layer 0: Interactive Animated 3D Microphone Broadcast Studio Backdrop (or Selected Theme / Custom Upload / URL) */}
      <StageBackdrop3D
        preset={stageBgPreset}
        customUrl={config.stageBgCustomUrl || ''}
        uploadedUrl={mediaAssets.stageBgVideoUrl}
        uploadedIsVideo={mediaAssets.stageBgIsVideo}
        audioLevel={maxStageAudioLevel}
        musicPlaying={config.activeMusicPlaying}
      />

      {/* Top Left HUD: Live Status + Now Playing Music Equalizer Badge */}
      <div className="absolute top-2.5 left-3 z-20 flex flex-wrap items-center gap-2">
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold border ${
            config.isLive
              ? 'bg-rose-600 text-white border-rose-400/50'
              : 'bg-black/75 text-slate-200 border-white/15'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>{config.isLive ? 'ON AIR' : 'STANDBY'}</span>
          {config.isLive && (
            <span className="font-mono-tabular text-[11px] opacity-90">
              {formatTimer(liveElapsedSeconds)}
            </span>
          )}
        </div>

        {config.nowPlayingEnabled && config.activeMusicTitle && (
          <div className="flex items-center gap-2 px-2.5 py-1 rounded bg-black/75 backdrop-blur-md border border-white/15 text-xs text-white max-w-[260px]">
            {config.activeMusicPlaying ? (
              <div className="flex items-end gap-[2px] h-3.5 shrink-0" aria-hidden="true">
                <span className="w-[2.5px] h-full rounded-xs bg-rose-400 eq-bar" />
                <span className="w-[2.5px] h-full rounded-xs bg-sky-400 eq-bar" />
                <span className="w-[2.5px] h-full rounded-xs bg-emerald-400 eq-bar" />
                <span className="w-[2.5px] h-full rounded-xs bg-amber-400 eq-bar" />
              </div>
            ) : (
              <Music className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            )}
            <span className="truncate font-medium">
              {config.activeMusicPlaying ? 'Now Playing:' : 'Music Ready:'}{' '}
              {config.activeMusicTitle}
            </span>
          </div>
        )}
      </div>

      {/* Top Right Layer: Animated .gif / Logo Watermark */}
      <div className="absolute top-2.5 right-3 z-20 flex items-center gap-2">
        {mediaAssets.watermarkUrl ? (
          <img
            src={mediaAssets.watermarkUrl}
            alt="Studio Watermark"
            referrerPolicy="no-referrer"
            className="max-h-12 max-w-[140px] object-contain drop-shadow-md"
          />
        ) : (
          <div className="px-2.5 py-1 rounded bg-black/60 backdrop-blur-sm border border-white/10 font-display text-xs font-bold tracking-wide text-white/90">
            {config.studioName}
          </div>
        )}
      </div>

      {/* Layer 1: Multi-Guest Resizable Stage Camera Grid */}
      <div
        className={`relative z-10 w-full h-full px-3 pt-11 ${
          config.marqueeEnabled ? 'pb-11' : 'pb-3'
        }`}
      >
        {renderResizableCameraGrid()}
      </div>

      {/* Layer 4: Floating Reactions Lane (Right Side of Stage) */}
      {config.floatingReactionsEnabled && (
        <div
          className="absolute right-4 bottom-12 top-16 w-20 z-20 pointer-events-none overflow-hidden"
          aria-hidden="true"
        >
          {floatingReactions.map((r) => (
            <span
              key={r.id}
              className="absolute bottom-0 text-3xl animate-float-reaction drop-shadow-md"
              style={{ left: `${r.offsetX}px` }}
            >
              {r.emoji}
            </span>
          ))}
        </div>
      )}

      {/* Layer 5: Automatic Flying Money Full-Stage Celebration Overlay (6s Auto-Dismiss) */}
      {flyingMoneyCelebrations.length > 0 && (
        <div
          className="absolute inset-0 z-30 pointer-events-none overflow-hidden flex items-center justify-center p-4"
          aria-live="polite"
        >
          {flyingMoneyCelebrations.slice(-1).map((celebration) => {
            const particles = [
              { emoji: '💸', left: '4%', delay: '0s', dur: '4.1s', drift: '28px', size: 'text-3xl sm:text-4xl' },
              { emoji: '💵', left: '11%', delay: '0.35s', dur: '4.6s', drift: '-24px', size: 'text-2xl sm:text-3xl' },
              { emoji: '💰', left: '18%', delay: '0.15s', dur: '4.3s', drift: '32px', size: 'text-3xl sm:text-4xl' },
              { emoji: '✨', left: '24%', delay: '0.55s', dur: '3.9s', drift: '-18px', size: 'text-2xl' },
              { emoji: '🤑', left: '31%', delay: '0.25s', dur: '4.5s', drift: '22px', size: 'text-3xl' },
              { emoji: '💸', left: '38%', delay: '0.65s', dur: '4.0s', drift: '-30px', size: 'text-4xl' },
              { emoji: '🎉', left: '45%', delay: '0.1s', dur: '4.4s', drift: '20px', size: 'text-3xl' },
              { emoji: '💵', left: '52%', delay: '0.45s', dur: '4.2s', drift: '-26px', size: 'text-3xl sm:text-4xl' },
              { emoji: '💰', left: '59%', delay: '0.2s', dur: '4.7s', drift: '26px', size: 'text-3xl' },
              { emoji: '💸', left: '66%', delay: '0.7s', dur: '3.9s', drift: '-22px', size: 'text-4xl' },
              { emoji: '🤑', left: '73%', delay: '0.3s', dur: '4.5s', drift: '30px', size: 'text-2xl sm:text-3xl' },
              { emoji: '✨', left: '79%', delay: '0.6s', dur: '4.1s', drift: '-20px', size: 'text-2xl' },
              { emoji: '💵', left: '85%', delay: '0.12s', dur: '4.6s', drift: '24px', size: 'text-3xl' },
              { emoji: '💸', left: '91%', delay: '0.4s', dur: '4.2s', drift: '-28px', size: 'text-4xl' },
              { emoji: '🎉', left: '15%', delay: '1.15s', dur: '4.3s', drift: '24px', size: 'text-3xl' },
              { emoji: '💸', left: '28%', delay: '1.45s', dur: '4.0s', drift: '-26px', size: 'text-4xl' },
              { emoji: '💰', left: '49%', delay: '1.25s', dur: '4.4s', drift: '22px', size: 'text-3xl' },
              { emoji: '💵', left: '68%', delay: '1.55s', dur: '4.1s', drift: '-24px', size: 'text-3xl' },
              { emoji: '🤑', left: '82%', delay: '1.35s', dur: '4.3s', drift: '20px', size: 'text-3xl' },
              { emoji: '💸', left: '94%', delay: '1.65s', dur: '3.9s', drift: '-22px', size: 'text-3xl' },
            ];

            return (
              <React.Fragment key={celebration.id}>
                {/* Radiant Full-Stage Celebratory Aura */}
                <div className="absolute inset-0 bg-gradient-to-t from-emerald-500/20 via-amber-400/10 to-fuchsia-500/15 animate-pulse" />

                {/* Flying Money Particle Burst Across Full Stage */}
                {particles.map((pt, idx) => (
                  <span
                    key={`${celebration.id}_p_${idx}`}
                    className={`absolute bottom-0 animate-flying-money-particle drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)] ${pt.size}`}
                    style={
                      {
                        left: pt.left,
                        '--fm-delay': pt.delay,
                        '--fm-dur': pt.dur,
                        '--fm-drift': pt.drift,
                      } as React.CSSProperties
                    }
                  >
                    {pt.emoji}
                  </span>
                ))}

                {/* Celebratory Full-Stage Banner Card */}
                <div className="animate-celebration-banner relative z-10 max-w-[90%] sm:max-w-[78%] w-full">
                  <div className="animate-celebration-glow relative overflow-hidden rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-emerald-700/95 via-amber-500/95 to-fuchsia-700/95 px-5 py-4 sm:px-8 sm:py-5 text-center shadow-2xl backdrop-blur-md">
                    {/* Animated Diagonal Shimmer Sweep */}
                    <div className="animate-celebration-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent" />

                    <div className="relative z-10 flex flex-col items-center gap-1.5">
                      <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-black/45 border border-amber-200/70 text-amber-200 text-xs sm:text-sm font-bold tracking-wide shadow-md">
                        <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                        <span className="truncate max-w-[260px] sm:max-w-[400px]">
                          {celebration.senderName}
                        </span>
                        <span aria-hidden="true">{celebration.triggerEmoji}</span>
                      </div>

                      <h2 className="font-display text-lg sm:text-2xl md:text-3xl font-extrabold tracking-tight text-white drop-shadow-[0_3px_12px_rgba(0,0,0,0.65)] leading-tight">
                        {celebration.headline}
                      </h2>
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Layer 6: StreamYard-Style Pinned Chat Broadcast Banner */}
      {config.pinnedChatId && config.pinnedChatText && (
        <div
          className={`absolute left-4 z-30 max-w-[78%] sm:max-w-[68%] flex items-stretch rounded-lg overflow-hidden shadow-2xl border border-white/15 ${
            config.marqueeEnabled ? 'bottom-11' : 'bottom-4'
          }`}
        >
          <div className="w-14 sm:w-16 bg-slate-900 flex items-center justify-center p-2 shrink-0">
            {config.pinnedChatAvatar ? (
              <img
                src={config.pinnedChatAvatar}
                alt={config.pinnedChatAuthor}
                referrerPolicy="no-referrer"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover border-2 border-white/80"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-rose-600 text-white font-display font-bold flex items-center justify-center text-sm">
                {getInitials(config.pinnedChatAuthor)}
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div
              className="px-3.5 py-1 text-xs font-bold text-white flex items-center justify-between gap-4"
              style={{ backgroundColor: 'var(--studio-accent)' }}
            >
              <span className="truncate">{config.pinnedChatAuthor}</span>
              {canManageStage && (
                <button
                  type="button"
                  onClick={onUnpinChat}
                  aria-label="Hide pinned chat banner"
                  className="p-0.5 rounded hover:bg-black/25 text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="bg-white text-slate-950 px-3.5 py-2 text-sm font-semibold leading-snug break-words">
              {config.pinnedChatText}
            </div>
          </div>
        </div>
      )}

      {/* Layer 7: Multi-Slot Animated Broadcast Banner Overlay */}
      {config.marqueeEnabled && config.marqueeText && (
        <div
          key={`${config.marqueeText}_${bannerAnim}`}
          className="absolute inset-x-0 bottom-0 h-9 z-20 bg-black/85 border-t border-white/15 flex items-center overflow-hidden px-4"
        >
          {bannerAnim === 'marquee' && (
            <div className="w-full overflow-hidden">
              <span className="animate-lorstream-marquee text-xs sm:text-sm font-semibold tracking-wide text-slate-100">
                {config.marqueeText}
              </span>
            </div>
          )}
          {bannerAnim === 'slide-fade' && (
            <div className="w-full flex items-center justify-center overflow-hidden">
              <span className="animate-banner-slide-fade text-xs sm:text-sm font-semibold tracking-wide text-white truncate">
                {config.marqueeText}
              </span>
            </div>
          )}
          {bannerAnim === 'typewriter' && (
            <div className="w-full flex items-center justify-center overflow-hidden">
              <span className="animate-banner-typewriter font-mono-tabular text-xs sm:text-sm font-semibold text-sky-100">
                {config.marqueeText}
              </span>
            </div>
          )}
          {bannerAnim === 'neon-pulse' && (
            <div className="w-full flex items-center justify-center overflow-hidden">
              <span className="animate-banner-neon-pulse font-display text-xs sm:text-sm font-bold tracking-wider text-white truncate">
                {config.marqueeText}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Layer 8: Full-Screen Intro / Outro Video Bumper Overlay */}
      {activeBumper && (
        <div className="absolute inset-0 z-40 bg-black flex flex-col items-center justify-center">
          {(activeBumper === 'intro' ? mediaAssets.introVideoUrl : mediaAssets.outroVideoUrl) ? (
            <video
              src={
                (activeBumper === 'intro'
                  ? mediaAssets.introVideoUrl
                  : mediaAssets.outroVideoUrl) || undefined
              }
              autoPlay
              playsInline
              onEnded={onStopBumper}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-center p-8 bg-gradient-to-br from-[#0B0F17] via-[#171E2E] to-black">
              <p className="text-xs font-semibold tracking-widest text-rose-400 mb-3">
                {activeBumper === 'intro' ? 'BROADCAST INTRO' : 'BROADCAST OUTRO'}
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-bold text-white tracking-tight">
                {config.studioName}
              </h2>
              <p className="text-sm text-slate-300 mt-3 max-w-md">
                {activeBumper === 'intro'
                  ? 'Live stream starting now — upload a custom .mp4 Intro in Studio Controls.'
                  : 'Thank you for watching — upload a custom .mp4 Outro in Studio Controls.'}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onStopBumper}
            className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-black/80 hover:bg-rose-600 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close {activeBumper === 'intro' ? 'Intro' : 'Outro'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
