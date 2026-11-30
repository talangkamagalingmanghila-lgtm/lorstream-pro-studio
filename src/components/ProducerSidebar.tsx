import React, { useState } from 'react';
import {
  Palette,
  Film,
  Volume2,
  Users,
  Upload,
  Play,
  Pause,
  Square,
  Trash2,
  Crown,
  Download,
  Copy,
  Check,
  Music,
  Mic,
  Heart,
  RefreshCw,
  Plus,
  Eye,
  EyeOff,
  Pencil,
  X,
  AudioLines,
  Clapperboard,
  Link2,
  ArrowRight,
  Layers,
} from 'lucide-react';
import {
  BANNER_ANIMATION_LABELS,
  buildRoomShareUrl,
  CAMERA_MOVEMENT_META,
  FIELD_LIMITS,
  MASTER_CREATOR_EMAIL,
  sanitizeRoomId,
  STAGE_BG_PRESETS,
  type BannerAnimation,
  type CameraMovementPreset,
  type CustomSfxItem,
  type LocalMediaAssets,
  type RoomSummary,
  type SavedBanner,
  type StageBackgroundPreset,
  type StudioConfig,
  type StudioTheme,
  type TeamInvite,
  type UserRole,
} from '../types/studio';

interface ProducerSidebarProps {
  role: UserRole;
  roomId: string;
  activeRooms: RoomSummary[];
  config: StudioConfig;
  invites: TeamInvite[];
  mediaAssets: LocalMediaAssets;
  musicVolume: number;
  activeBumper: 'intro' | 'outro' | null;
  savedBanners: SavedBanner[];
  activeBannerId: string | null;
  customSfxList: CustomSfxItem[];
  playingSfxId: string | null;
  initialTab?: 'brand' | 'media' | 'team';
  onCloseDrawer?: () => void;
  onUpdateConfig: (patch: Partial<StudioConfig>) => void;
  onUploadMedia: (
    kind: 'stageBg' | 'watermark' | 'intro' | 'outro' | 'music',
    file: File
  ) => void;
  onClearMedia: (kind: 'stageBg' | 'watermark' | 'intro' | 'outro' | 'music') => void;
  onPlayBumper: (kind: 'intro' | 'outro') => void;
  onStopBumper: () => void;
  onToggleMusic: () => void;
  onMusicVolumeChange: (val: number) => void;
  onAddBanner: (text: string, animation: BannerAnimation) => void;
  onUpdateBanner: (id: string, patch: Partial<Omit<SavedBanner, 'id'>>) => void;
  onDeleteBanner: (id: string) => void;
  onToggleShowBanner: (banner: SavedBanner) => void;
  onUploadCustomSfx: (files: FileList) => void;
  onPlayCustomSfx: (sfx: CustomSfxItem) => void;
  onDeleteCustomSfx: (id: string) => void;
  onAddInvite: (email: string) => Promise<void>;
  onRemoveInvite: (slotId: 'slot_1' | 'slot_2' | 'slot_3') => Promise<void>;
  onResetPrimaryOwner: () => Promise<void>;
  onTransferPrimaryOwner: (newOwnerName: string) => Promise<void>;
  onSwitchRoom: (nextRoomId: string) => void;
  onCreateMasterRoom: (newRoomId: string) => Promise<void>;
  onDeleteRoom: (targetRoomId: string) => Promise<void>;
  onOpenRoomLobby: () => void;
  onExportSingleFileHtml: () => void;
}

const THEMES: { id: StudioTheme; label: string; swatch: string }[] = [
  { id: 'clean-dark', label: 'Clean Dark', swatch: 'bg-[#131A26] border-rose-500' },
  { id: 'neon-glow', label: 'Neon Glow', swatch: 'bg-[#0E1326] border-cyan-400' },
  { id: 'golden-vip', label: 'Golden VIP', swatch: 'bg-[#17130E] border-amber-400' },
  { id: 'frosted-glass', label: 'Frosted Glass', swatch: 'bg-slate-700/70 border-sky-300' },
];

type SidebarTab = 'brand' | 'media' | 'team';

export const ProducerSidebar: React.FC<ProducerSidebarProps> = ({
  role,
  roomId,
  activeRooms,
  config,
  invites,
  mediaAssets,
  musicVolume,
  activeBumper,
  savedBanners,
  activeBannerId,
  customSfxList,
  playingSfxId,
  initialTab,
  onCloseDrawer,
  onUpdateConfig,
  onUploadMedia,
  onClearMedia,
  onPlayBumper,
  onStopBumper,
  onToggleMusic,
  onMusicVolumeChange,
  onAddBanner,
  onUpdateBanner,
  onDeleteBanner,
  onToggleShowBanner,
  onUploadCustomSfx,
  onPlayCustomSfx,
  onDeleteCustomSfx,
  onAddInvite,
  onRemoveInvite,
  onResetPrimaryOwner,
  onTransferPrimaryOwner,
  onSwitchRoom,
  onCreateMasterRoom,
  onDeleteRoom,
  onOpenRoomLobby,
  onExportSingleFileHtml,
}) => {
  const canEditBrand = role === 'master' || role === 'owner';
  const canManageStage = role === 'master' || role === 'owner' || role === 'member';
  const isMaster = role === 'master';

  const [tab, setTab] = useState<SidebarTab>(
    initialTab && (initialTab !== 'brand' || canEditBrand)
      ? initialTab
      : canEditBrand
        ? 'brand'
        : 'media'
  );
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [transferName, setTransferName] = useState('');
  const [newRoomSlug, setNewRoomSlug] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedRoomUrl, setCopiedRoomUrl] = useState(false);

  // Multi-Slot Banner Manager local form state
  const [newBannerText, setNewBannerText] = useState('');
  const [newBannerAnim, setNewBannerAnim] = useState<BannerAnimation>('marquee');
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [editingBannerText, setEditingBannerText] = useState('');
  const [customBgUrlDraft, setCustomBgUrlDraft] = useState(config.stageBgCustomUrl || '');

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inviteEmail.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@') || cleaned.length > FIELD_LIMITS.email) {
      setInviteError('Enter a valid Gmail address.');
      return;
    }
    if (invites.length >= 3) {
      setInviteError('Maximum of 3 Trusted Members reached.');
      return;
    }
    if (invites.some((i) => i.email === cleaned)) {
      setInviteError('That email is already invited.');
      return;
    }
    setInviteError(null);
    await onAddInvite(cleaned);
    setInviteEmail('');
  };

  const handleCreateBanner = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newBannerText.trim().slice(0, FIELD_LIMITS.marqueeText);
    if (!trimmed) return;
    onAddBanner(trimmed, newBannerAnim);
    setNewBannerText('');
  };

  const handleCopyVdoInvite = () => {
    const url = `https://vdo.ninja/?room=${encodeURIComponent(config.vdoRoomId)}&push&autostart`;
    void navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <aside className="studio-surface border-r flex flex-col min-h-0 h-full overflow-hidden">
      {/* Drawer Header + Segmented Navigation */}
      <div className="p-2.5 border-b border-[var(--studio-border)] space-y-2 shrink-0">
        {onCloseDrawer && (
          <div className="flex items-center justify-between px-1">
            <span className="font-display text-xs font-bold text-white tracking-wide">
              Studio Producer Controls
            </span>
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close studio controls"
              className="p-1 rounded-md text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg studio-surface-elevated border">
          <button
            type="button"
            disabled={!canEditBrand}
            onClick={() => setTab('brand')}
            className={`py-1.5 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              tab === 'brand' && canEditBrand
                ? 'bg-[var(--studio-accent)] text-white'
                : canEditBrand
                  ? 'text-slate-300 hover:text-white cursor-pointer'
                  : 'text-slate-600 cursor-not-allowed'
            }`}
          >
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span>Brand</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('media')}
            className={`py-1.5 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'media'
                ? 'bg-[var(--studio-accent)] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span>Deck</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('team')}
            className={`py-1.5 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'team'
                ? 'bg-[var(--studio-accent)] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>Team</span>
          </button>
        </div>
      </div>

      {/* Scrollable Control Area */}
      <div className="flex-1 overflow-y-auto studio-scroll p-3.5 space-y-5">
        {/* TAB 1: BRANDING, THEMES, BACKGROUNDS, WATERMARK & MULTI-SLOT BANNER MANAGER */}
        {tab === 'brand' && canEditBrand && (
          <>
            <div className="space-y-2">
              <label
                htmlFor="studio-name-input"
                className="block text-xs font-semibold text-slate-300"
              >
                Live Website / Studio Name
              </label>
              <input
                id="studio-name-input"
                type="text"
                maxLength={FIELD_LIMITS.studioName}
                value={config.studioName}
                onChange={(e) =>
                  onUpdateConfig({ studioName: e.target.value.slice(0, FIELD_LIMITS.studioName) })
                }
                placeholder="LORSTREAM PRO STUDIO"
                className="w-full h-9 px-3 rounded-lg studio-surface-elevated border text-sm text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="space-y-2 pt-3 border-t border-[var(--studio-border)]">
              <div className="text-xs font-semibold text-slate-300">Studio Visual Theme</div>
              <div className="grid grid-cols-2 gap-2">
                {THEMES.map((item) => {
                  const active = config.theme === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdateConfig({ theme: item.id })}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'studio-surface-elevated border-[var(--studio-accent)] text-white'
                          : 'border-[var(--studio-border)] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className={`w-full h-2.5 rounded-sm border mb-2 ${item.swatch}`} />
                      <div className="text-xs font-semibold truncate">{item.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Multi-Slot Banner Manager with 4 Text Animations */}
            <div className="space-y-2.5 pt-3 border-t border-[var(--studio-border)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  Multi-Slot Banner Manager
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {savedBanners.length} saved
                </span>
              </div>

              <form onSubmit={handleCreateBanner} className="space-y-2">
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.marqueeText}
                  value={newBannerText}
                  onChange={(e) => setNewBannerText(e.target.value)}
                  placeholder="Type a new banner ticker message..."
                  className="w-full h-8 px-2.5 rounded-lg studio-surface-elevated border text-xs text-white focus:outline-none focus:border-rose-500"
                />
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="New banner animation"
                    value={newBannerAnim}
                    onChange={(e) => setNewBannerAnim(e.target.value as BannerAnimation)}
                    className="flex-1 h-8 px-2 rounded-lg studio-surface-elevated border text-[11px] text-slate-200 focus:outline-none focus:border-rose-500"
                  >
                    {(Object.keys(BANNER_ANIMATION_LABELS) as BannerAnimation[]).map((anim) => (
                      <option key={anim} value={anim}>
                        {BANNER_ANIMATION_LABELS[anim]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Banner Slot</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {savedBanners.map((banner) => {
                  const isShown = config.marqueeEnabled && activeBannerId === banner.id;
                  const isEditing = editingBannerId === banner.id;

                  return (
                    <div
                      key={banner.id}
                      className={`p-2.5 rounded-lg border space-y-2 ${
                        isShown
                          ? 'bg-rose-950/40 border-rose-500/80'
                          : 'studio-surface-elevated'
                      }`}
                    >
                      {isEditing ? (
                        <div className="space-y-1.5">
                          <input
                            type="text"
                            maxLength={FIELD_LIMITS.marqueeText}
                            value={editingBannerText}
                            onChange={(e) => setEditingBannerText(e.target.value)}
                            className="w-full h-8 px-2 rounded bg-black/50 border border-sky-400 text-xs text-white focus:outline-none"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingBannerId(null)}
                              className="h-6 px-2 rounded border border-[var(--studio-border)] text-[11px] text-slate-300 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const cleaned = editingBannerText
                                  .trim()
                                  .slice(0, FIELD_LIMITS.marqueeText);
                                if (cleaned) {
                                  onUpdateBanner(banner.id, { text: cleaned });
                                }
                                setEditingBannerId(null);
                              }}
                              className="h-6 px-2.5 rounded bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-100 leading-snug break-words">
                          {banner.text}
                        </p>
                      )}

                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label="Banner text animation"
                          value={banner.animation}
                          onChange={(e) =>
                            onUpdateBanner(banner.id, {
                              animation: e.target.value as BannerAnimation,
                            })
                          }
                          className="flex-1 min-w-0 h-7 px-2 rounded bg-black/40 border border-[var(--studio-border)] text-[11px] text-slate-200"
                        >
                          {(Object.keys(BANNER_ANIMATION_LABELS) as BannerAnimation[]).map(
                            (anim) => (
                              <option key={anim} value={anim}>
                                {BANNER_ANIMATION_LABELS[anim]}
                              </option>
                            )
                          )}
                        </select>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingBannerId(banner.id);
                            setEditingBannerText(banner.text);
                          }}
                          title="Edit banner text"
                          className="h-7 w-7 rounded border border-[var(--studio-border)] text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteBanner(banner.id)}
                          title="Delete banner slot"
                          className="h-7 w-7 rounded border border-[var(--studio-border)] text-slate-400 hover:text-rose-400 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleShowBanner(banner)}
                        className={`w-full h-7 rounded-md text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          isShown
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-black/40 hover:bg-black/60 border border-[var(--studio-border)] text-slate-200'
                        }`}
                      >
                        {isShown ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Hide from Screen</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Show on Screen</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Stage Background / Theme Switcher (4 Animated 3D Presets + Custom Upload / Synced URL) */}
            <div className="space-y-2.5 pt-3 border-t border-[var(--studio-border)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  Stage Background / Theme
                </span>
                <span className="text-[10px] font-semibold text-cyan-300">Synced Live</span>
              </div>

              <div className="space-y-1.5">
                {(Object.keys(STAGE_BG_PRESETS) as StageBackgroundPreset[]).map((presetKey) => {
                  const meta = STAGE_BG_PRESETS[presetKey];
                  const active = (config.stageBgPreset || 'neon-mic-3d') === presetKey;
                  return (
                    <button
                      key={presetKey}
                      type="button"
                      onClick={() => onUpdateConfig({ stageBgPreset: presetKey })}
                      className={`w-full p-2 rounded-lg border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                        active
                          ? 'bg-sky-950/45 border-cyan-400 text-white shadow-[0_0_12px_rgba(6,182,212,0.28)]'
                          : 'studio-surface-elevated border-[var(--studio-border)] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div
                        className={`w-9 h-7 rounded-md bg-gradient-to-br ${meta.previewGradient} border border-white/15 shrink-0 flex items-center justify-center`}
                      >
                        <Mic className="w-3.5 h-3.5 text-white/85" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-white truncate">
                          {meta.label}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {meta.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Option 5: Custom Background File Upload (Image/GIF/MP4/WebM) or Synced URL */}
              <div className="p-2.5 rounded-lg studio-surface-elevated border space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-200">
                    Custom Upload / URL
                  </span>
                  {(mediaAssets.stageBgVideoUrl || config.stageBgCustomUrl) && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearMedia('stageBg');
                        setCustomBgUrlDraft('');
                        onUpdateConfig({ stageBgCustomUrl: '', stageBgPreset: 'neon-mic-3d' });
                      }}
                      className="text-[10px] text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Reset to 3D Mic
                    </button>
                  )}
                </div>

                <label className="flex items-center justify-center gap-2 h-8 px-2.5 rounded-lg bg-black/40 border border-dashed border-white/20 text-[11px] font-medium text-slate-200 hover:border-cyan-400 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 shrink-0 text-cyan-400" />
                  <span className="truncate">
                    {mediaAssets.stageBgVideoName || 'Upload Image / GIF / MP4 / WebM'}
                  </span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,image/gif,image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        onUploadMedia('stageBg', f);
                        onUpdateConfig({ stageBgPreset: 'custom' });
                      }
                    }}
                  />
                </label>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleaned = customBgUrlDraft.trim().slice(0, 500);
                    if (!cleaned) return;
                    onUpdateConfig({ stageBgCustomUrl: cleaned, stageBgPreset: 'custom' });
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="url"
                    maxLength={500}
                    value={customBgUrlDraft}
                    onChange={(e) => setCustomBgUrlDraft(e.target.value)}
                    placeholder="https://... (.mp4, .gif, .jpg, .png)"
                    className="flex-1 min-w-0 h-8 px-2 rounded-md bg-black/45 border border-[var(--studio-border)] text-[11px] text-white focus:outline-none focus:border-cyan-400"
                  />
                  <button
                    type="submit"
                    className="h-8 px-2.5 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    Apply
                  </button>
                </form>
              </div>
            </div>

            {/* Top-Right Logo Watermark (.gif / image) */}
            <div className="space-y-2 pt-3 border-t border-[var(--studio-border)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  Top-Right Logo Watermark (.gif)
                </span>
                {mediaAssets.watermarkUrl && (
                  <button
                    type="button"
                    onClick={() => onClearMedia('watermark')}
                    className="text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <label className="flex items-center justify-center gap-2 h-9 px-3 rounded-lg studio-surface-elevated border border-dashed text-xs font-medium text-slate-200 hover:border-slate-400 cursor-pointer">
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {mediaAssets.watermarkName || 'Upload animated .gif or logo'}
                </span>
                <input
                  type="file"
                  accept="image/gif,image/png,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadMedia('watermark', f);
                  }}
                />
              </label>
            </div>
          </>
        )}

        {/* TAB 2: CUSTOM MP3 SOUND EFFECTS, 1-CLICK TOGGLES, INTRO/OUTRO BUMPERS & MUSIC */}
        {tab === 'media' && (
          <>
            {/* Custom Sound Effects (.mp3) Uploader — Replaced Built-in Synth Pads */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  Custom Sound Effects (.mp3)
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {customSfxList.length} loaded
                </span>
              </div>

              <label
                className={`w-full h-9 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  canManageStage ? 'cursor-pointer' : 'opacity-50 pointer-events-none'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Upload SFX (.mp3)</span>
                <input
                  type="file"
                  accept="audio/mpeg,audio/mp3,audio/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      onUploadCustomSfx(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
              </label>

              {customSfxList.length === 0 ? (
                <div className="p-3 rounded-lg studio-surface-elevated border border-dashed text-[11px] text-slate-400 text-center">
                  Upload any .mp3 sound effect to create instant 1-click trigger buttons here.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-1.5">
                  {customSfxList.map((sfx) => {
                    const isPlaying = playingSfxId === sfx.id;
                    return (
                      <div
                        key={sfx.id}
                        className={`flex items-center gap-1.5 rounded-lg border transition-colors ${
                          isPlaying
                            ? 'bg-emerald-950/50 border-emerald-500'
                            : 'studio-surface-elevated hover:border-slate-500'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onPlayCustomSfx(sfx)}
                          className="flex-1 min-w-0 h-9 px-2.5 flex items-center gap-2 text-left text-xs font-semibold text-white cursor-pointer"
                        >
                          <AudioLines
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isPlaying ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          />
                          <span className="truncate">{sfx.name}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomSfx(sfx.id)}
                          aria-label={`Delete ${sfx.name}`}
                          className="h-9 w-8 flex items-center justify-center text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 1-Click Broadcast Feature Toggles */}
            <div className="space-y-2 pt-3 border-t border-[var(--studio-border)]">
              <div className="text-xs font-semibold text-slate-300">
                Interactive Broadcast Toggles
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  disabled={!canEditBrand}
                  onClick={() => onUpdateConfig({ voiceGlowEnabled: !config.voiceGlowEnabled })}
                  className="w-full h-9 px-3 rounded-lg studio-surface-elevated border flex items-center justify-between text-xs font-medium disabled:opacity-50 cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-slate-200">
                    <Mic className="w-3.5 h-3.5 text-sky-400" />
                    <span>Voice Glow Ring</span>
                  </span>
                  <span
                    className={`font-mono-tabular font-semibold ${
                      config.voiceGlowEnabled ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {config.voiceGlowEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!canEditBrand}
                  onClick={() =>
                    onUpdateConfig({ floatingReactionsEnabled: !config.floatingReactionsEnabled })
                  }
                  className="w-full h-9 px-3 rounded-lg studio-surface-elevated border flex items-center justify-between text-xs font-medium disabled:opacity-50 cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-slate-200">
                    <Heart className="w-3.5 h-3.5 text-rose-400" />
                    <span>Floating Reactions</span>
                  </span>
                  <span
                    className={`font-mono-tabular font-semibold ${
                      config.floatingReactionsEnabled ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {config.floatingReactionsEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!canEditBrand}
                  onClick={() => onUpdateConfig({ nowPlayingEnabled: !config.nowPlayingEnabled })}
                  className="w-full h-9 px-3 rounded-lg studio-surface-elevated border flex items-center justify-between text-xs font-medium disabled:opacity-50 cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-slate-200">
                    <Music className="w-3.5 h-3.5 text-amber-400" />
                    <span>Now Playing Badge</span>
                  </span>
                  <span
                    className={`font-mono-tabular font-semibold ${
                      config.nowPlayingEnabled ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {config.nowPlayingEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* Cinematic Camera Movement Toggle & 4-Preset Selector */}
                <div
                  className={`rounded-lg border transition-colors ${
                    config.cameraMovementEnabled
                      ? 'bg-sky-950/30 border-sky-500/60'
                      : 'studio-surface-elevated'
                  }`}
                >
                  <button
                    type="button"
                    disabled={!canEditBrand}
                    onClick={() =>
                      onUpdateConfig({
                        cameraMovementEnabled: !config.cameraMovementEnabled,
                      })
                    }
                    className="w-full h-9 px-3 flex items-center justify-between text-xs font-medium disabled:opacity-50 cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-slate-200">
                      <Clapperboard className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Camera Movement</span>
                    </span>
                    <span
                      className={`font-mono-tabular font-semibold ${
                        config.cameraMovementEnabled ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      {config.cameraMovementEnabled ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  {config.cameraMovementEnabled && (
                    <div className="px-3 pb-2.5 pt-1 border-t border-white/10 space-y-1.5">
                      <label
                        htmlFor="camera-movement-preset"
                        className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400"
                      >
                        Motion Preset
                      </label>
                      <select
                        id="camera-movement-preset"
                        disabled={!canEditBrand}
                        value={config.cameraMovementPreset || 'slow-breathe'}
                        onChange={(e) =>
                          onUpdateConfig({
                            cameraMovementPreset: e.target.value as CameraMovementPreset,
                          })
                        }
                        className="w-full h-8 px-2 rounded-md bg-black/50 border border-[var(--studio-border)] text-xs text-slate-100 focus:outline-none focus:border-cyan-400 disabled:opacity-50"
                      >
                        {(Object.keys(CAMERA_MOVEMENT_META) as CameraMovementPreset[]).map(
                          (preset) => (
                            <option key={preset} value={preset}>
                              {CAMERA_MOVEMENT_META[preset].label}
                            </option>
                          )
                        )}
                      </select>
                      <p className="text-[10px] text-cyan-300/80 leading-snug">
                        {
                          CAMERA_MOVEMENT_META[config.cameraMovementPreset || 'slow-breathe']
                            .detail
                        }
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Full-Screen Intro & Outro .mp4 Bumpers (Owner / Master) */}
            {canEditBrand && (
              <div className="space-y-2.5 pt-3 border-t border-[var(--studio-border)]">
                <div className="text-xs font-semibold text-slate-300">
                  Intro &amp; Outro Video Bumpers (.mp4)
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      activeBumper === 'intro' ? onStopBumper() : onPlayBumper('intro')
                    }
                    className={`h-9 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      activeBumper === 'intro'
                        ? 'bg-rose-600 text-white'
                        : 'studio-surface-elevated border text-white hover:border-slate-500'
                    }`}
                  >
                    {activeBumper === 'intro' ? (
                      <Square className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    <span>{activeBumper === 'intro' ? 'Stop Intro' : 'Play Intro'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      activeBumper === 'outro' ? onStopBumper() : onPlayBumper('outro')
                    }
                    className={`h-9 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      activeBumper === 'outro'
                        ? 'bg-rose-600 text-white'
                        : 'studio-surface-elevated border text-white hover:border-slate-500'
                    }`}
                  >
                    {activeBumper === 'outro' ? (
                      <Square className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    <span>{activeBumper === 'outro' ? 'Stop Outro' : 'Play Outro'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-center gap-1.5 h-8 px-2 rounded-lg studio-surface-elevated border border-dashed text-[11px] text-slate-300 hover:text-white cursor-pointer truncate">
                    <Upload className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {mediaAssets.introVideoName ? 'Intro Loaded' : 'Intro .mp4'}
                    </span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onUploadMedia('intro', f);
                      }}
                    />
                  </label>
                  <label className="flex items-center justify-center gap-1.5 h-8 px-2 rounded-lg studio-surface-elevated border border-dashed text-[11px] text-slate-300 hover:text-white cursor-pointer truncate">
                    <Upload className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {mediaAssets.outroVideoName ? 'Outro Loaded' : 'Outro .mp4'}
                    </span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onUploadMedia('outro', f);
                      }}
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Background MP3 Music Deck (Owner / Master) */}
            {canEditBrand && (
              <div className="space-y-2.5 pt-3 border-t border-[var(--studio-border)]">
                <div className="text-xs font-semibold text-slate-300">Background Music (.mp3)</div>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.activeMusicTitle}
                  value={config.activeMusicTitle}
                  onChange={(e) =>
                    onUpdateConfig({
                      activeMusicTitle: e.target.value.slice(0, FIELD_LIMITS.activeMusicTitle),
                    })
                  }
                  placeholder="Track title for Now Playing badge"
                  className="w-full h-8 px-2.5 rounded-lg studio-surface-elevated border text-xs text-white focus:outline-none focus:border-rose-500"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleMusic}
                    className={`h-9 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      config.activeMusicPlaying
                        ? 'bg-emerald-600 text-white'
                        : 'studio-surface-elevated border text-white hover:border-slate-500'
                    }`}
                  >
                    {config.activeMusicPlaying ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    <span>{config.activeMusicPlaying ? 'Pause' : 'Play'}</span>
                  </button>
                  <label className="flex-1 h-9 px-2.5 rounded-lg studio-surface-elevated border border-dashed text-xs text-slate-300 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer min-w-0">
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {mediaAssets.musicFileName || 'Load .mp3 track'}
                    </span>
                    <input
                      type="file"
                      accept="audio/mpeg,audio/mp3,audio/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onUploadMedia('music', f);
                      }}
                    />
                  </label>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={musicVolume}
                    onChange={(e) => onMusicVolumeChange(Number(e.target.value))}
                    aria-label="Background music volume"
                    className="w-full accent-rose-500"
                  />
                  <span className="font-mono-tabular w-8 text-right">
                    {Math.round(musicVolume * 100)}%
                  </span>
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 3: ISOLATED ROOM ROUTER, MASTER LOBBY, OWNERSHIP HIERARCHY, TEAM INVITES & HTML EXPORT */}
        {tab === 'team' && (
          <>
            {/* Current Isolated Room Info & Direct Share URL */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-sky-400" />
                  <span>Isolated Room</span>
                </span>
                <span className="font-mono-tabular text-[11px] text-sky-300">?room={roomId}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(buildRoomShareUrl(roomId));
                    setCopiedRoomUrl(true);
                    window.setTimeout(() => setCopiedRoomUrl(false), 1800);
                  }}
                  className="flex-1 h-8 px-2.5 rounded-lg studio-surface-elevated border hover:border-sky-400/70 text-xs font-semibold text-slate-200 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedRoomUrl ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-sky-400" />
                  )}
                  <span>{copiedRoomUrl ? 'Room URL Copied' : 'Copy Room URL'}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenRoomLobby}
                  className="h-8 px-2.5 rounded-lg studio-surface-elevated border text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  Lobby
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-[var(--studio-border)]">
              <div className="text-xs font-semibold text-slate-300">
                Room Ownership (4-Slot Stage)
              </div>
              <div className="p-3 rounded-lg studio-surface-elevated border space-y-2 text-xs">
                <div>
                  <div className="text-[11px] text-amber-400 font-semibold flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5" />
                    <span>Master Creator Override</span>
                  </div>
                  <div className="text-slate-200 truncate mt-0.5">{MASTER_CREATOR_EMAIL}</div>
                </div>
                <div className="pt-2 border-t border-[var(--studio-border)]">
                  <div className="text-[11px] text-slate-400">
                    Primary Owner · Room &ldquo;{roomId}&rdquo; (Slot #0)
                  </div>
                  <div className="text-white font-semibold mt-0.5 truncate">
                    {config.primaryOwnerUid
                      ? config.primaryOwnerName
                      : 'Unclaimed (First client auto-claims)'}
                  </div>
                </div>
              </div>
            </div>

            {isMaster && (
              <div className="space-y-3 pt-3 border-t border-[var(--studio-border)]">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Master Room Switcher / Lobby</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-amber-300/80">
                    {activeRooms.length} rooms
                  </span>
                </div>

                {/* Create or Jump to Room Slug */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const slug = sanitizeRoomId(newRoomSlug);
                    if (slug.length < 2) return;
                    void onCreateMasterRoom(slug);
                    setNewRoomSlug('');
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    maxLength={48}
                    value={newRoomSlug}
                    onChange={(e) => setNewRoomSlug(e.target.value)}
                    placeholder="New room slug (e.g. client3)"
                    className="flex-1 h-8 px-2.5 rounded-lg studio-surface-elevated border font-mono-tabular text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    className="h-8 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create</span>
                  </button>
                </form>

                {/* Active Rooms List */}
                <div className="space-y-1.5 max-h-48 overflow-y-auto studio-scroll pr-0.5">
                  {activeRooms.map((r) => {
                    const isCurrent = r.roomId === roomId;
                    return (
                      <div
                        key={r.roomId}
                        className={`p-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                          isCurrent
                            ? 'bg-amber-950/35 border-amber-500/60'
                            : 'studio-surface-elevated'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono-tabular font-semibold text-white truncate">
                              {r.roomId}
                            </span>
                            {r.isLive && (
                              <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-rose-600 text-white">
                                LIVE
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {r.primaryOwnerUid ? r.primaryOwnerName : 'Unclaimed'}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {isCurrent ? (
                            <span className="text-[10px] font-semibold text-amber-300 px-1.5">
                              Active
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onSwitchRoom(r.roomId)}
                              title={`Jump into ?room=${r.roomId}`}
                              className="h-6 px-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-semibold flex items-center gap-0.5 cursor-pointer"
                            >
                              <span>Jump</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                          {activeRooms.length > 1 && (
                            <button
                              type="button"
                              onClick={() => void onDeleteRoom(r.roomId)}
                              title={`Delete / reset room ${r.roomId}`}
                              className="h-6 w-6 rounded border border-[var(--studio-border)] text-slate-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Reset / Transfer Primary Owner for Current Room */}
                <button
                  type="button"
                  onClick={() => void onResetPrimaryOwner()}
                  className="w-full h-9 px-3 rounded-lg studio-surface-elevated border border-amber-500/40 hover:border-amber-400 text-xs font-semibold text-amber-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset Room Owner (Slot #0)</span>
                </button>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={transferName}
                    onChange={(e) => setTransferName(e.target.value)}
                    placeholder="Transfer Slot #0 name..."
                    className="flex-1 h-8 px-2.5 rounded-lg studio-surface-elevated border text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!transferName.trim()) return;
                      void onTransferPrimaryOwner(transferName.trim());
                      setTransferName('');
                    }}
                    className="h-8 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Assign
                  </button>
                </div>
              </div>
            )}

            {canEditBrand && (
              <div className="space-y-2.5 pt-3 border-t border-[var(--studio-border)]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">Trusted Members (Gmail)</span>
                  <span className="font-mono-tabular text-slate-400">{invites.length}/3</span>
                </div>

                <form onSubmit={(e) => void handleInviteSubmit(e)} className="flex gap-1.5">
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="cohost@gmail.com"
                    disabled={invites.length >= 3}
                    className="flex-1 h-8 px-2.5 rounded-lg studio-surface-elevated border text-xs text-white focus:outline-none focus:border-rose-500 disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={invites.length >= 3}
                    className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                  >
                    Invite
                  </button>
                </form>

                {inviteError && <p className="text-[11px] text-rose-400">{inviteError}</p>}

                <div className="space-y-1.5">
                  {invites.length === 0 ? (
                    <p className="text-[11px] text-slate-400">
                      No Trusted Members invited in this room yet. Invited members can join Stage
                      Slots 1–4 via the Backstage Open-Cam Gate.
                    </p>
                  ) : (
                    invites.map((inv) => (
                      <div
                        key={inv.id}
                        className="px-2.5 py-2 rounded-lg studio-surface-elevated border flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono-tabular text-slate-400">
                            Invite #{inv.slotNumber}
                          </div>
                          <div className="text-slate-100 truncate">{inv.email}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onRemoveInvite(inv.id)}
                          aria-label={`Remove ${inv.email}`}
                          className="p-1.5 rounded text-slate-400 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <div className="space-y-2.5 pt-3 border-t border-[var(--studio-border)]">
              <div className="text-xs font-semibold text-slate-300">
                Room-Isolated VDO.Ninja Stream Room
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={config.vdoRoomId}
                  disabled={!canEditBrand}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
                    if (cleaned.length >= 3) {
                      onUpdateConfig({ vdoRoomId: cleaned });
                    }
                  }}
                  className="flex-1 h-8 px-2.5 rounded-lg studio-surface-elevated border font-mono-tabular text-xs text-slate-200 disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={handleCopyVdoInvite}
                  className="h-8 px-2.5 rounded-lg studio-surface-elevated border text-xs text-slate-200 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  {copiedLink ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedLink ? 'Copied' : 'Guest Link'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onExportSingleFileHtml}
                className="w-full h-9 px-3 rounded-lg studio-surface-elevated border hover:border-sky-400 text-xs font-semibold text-sky-300 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Single-File HTML Studio</span>
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
