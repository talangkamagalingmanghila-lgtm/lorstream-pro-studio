export const MASTER_CREATOR_EMAIL = 'talangkamagalingmanghila@gmail.com';
export const DEFAULT_ROOM_ID = 'client1';
export const MAX_STAGE_SLOTS = 4;

export type StudioTheme = 'clean-dark' | 'neon-glow' | 'golden-vip' | 'frosted-glass';
export type UserRole = 'master' | 'owner' | 'member' | 'viewer';
export type ChatBadge = 'Host' | 'Stage' | 'Viewer';
export type PrivateChatBadge = 'Master' | 'Owner' | 'Stage';
export type CashTier = 50 | 100 | 500 | 1000;
export type ReactionEmoji = '❤️' | '👍' | '⭐' | '🎵';
export type YouTubePrivacy = 'public' | 'unlisted';

export const FLYING_MONEY_CELEBRATION_TEXT = 'WOW CONGRATS! THANK YOU SA PAKULAY PO!';

const FLYING_MONEY_EMOJI_MATCH = /(💸|💵|💰|🤑)/u;
const FLYING_MONEY_TEXT_TRIGGER =
  /(\[flying[\s_-]?money\]|\bsuper\s*chat\b|\bsuper\s*sticker\b|\bflying[\s_-]?money\b)/iu;

export function detectFlyingMoneyTrigger(
  text: string,
  options?: { isSuperChat?: boolean; isSuperSticker?: boolean; cashAmount?: number }
): string | null {
  const emojiMatch = text.match(FLYING_MONEY_EMOJI_MATCH);
  if (emojiMatch?.[1]) return emojiMatch[1];
  if (options?.isSuperChat || options?.isSuperSticker || (options?.cashAmount ?? 0) > 0) {
    return '💸';
  }
  if (FLYING_MONEY_TEXT_TRIGGER.test(text)) {
    return '💸';
  }
  return null;
}

export type StageLayoutMode = 'grid' | 'side' | 'center' | 'top';
export type BannerAnimation = 'marquee' | 'slide-fade' | 'typewriter' | 'neon-pulse';
export type CameraOffMode = 'circle' | 'full-box';
export type AudioCaptureMode = 'mono' | 'stereo';
export type StageBackgroundPreset =
  | 'neon-mic-3d'
  | 'gold-podcast-3d'
  | 'cyber-equalizer-3d'
  | 'classic-dark'
  | 'custom';
export type CameraMovementPreset =
  | 'slow-breathe'
  | 'gentle-float'
  | 'cinematic-pan'
  | 'heartbeat-groove';

export function sanitizeRoomId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 48);
}

export function buildVdoRoomId(roomId: string): string {
  const safe = sanitizeRoomId(roomId) || DEFAULT_ROOM_ID;
  return `lorstream_${safe}`.slice(0, 64);
}

export function buildVdoStreamId(roomId: string, slotIndex: number): string {
  const safe = sanitizeRoomId(roomId) || DEFAULT_ROOM_ID;
  return `lorstream_${safe}_slot_${slotIndex}`.slice(0, 96);
}

export function buildRoomShareUrl(roomId: string): string {
  if (typeof window === 'undefined') return `?room=${encodeURIComponent(roomId)}`;
  const url = new URL(window.location.href);
  url.searchParams.set('room', roomId);
  return url.toString();
}

export interface SavedBanner {
  id: string;
  text: string;
  animation: BannerAnimation;
}

export interface CustomSfxItem {
  id: string;
  name: string;
  url: string;
}

export interface SlotCameraOffConfig {
  mode: CameraOffMode;
  avatarMediaUrl: string | null;
  fullBoxMediaUrl: string | null;
  fullBoxMediaType: 'video' | 'image' | null;
}

export interface StudioUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  isDemo: boolean;
}

export interface StudioConfig {
  roomId: string;
  isRoom: boolean;
  studioName: string;
  theme: StudioTheme;
  primaryOwnerUid: string;
  primaryOwnerName: string;
  vdoRoomId: string;
  marqueeEnabled: boolean;
  marqueeText: string;
  bannerAnimation: BannerAnimation;
  stageLayout: StageLayoutMode;
  camScale: number;
  cameraMovementEnabled: boolean;
  cameraMovementPreset: CameraMovementPreset;
  stageBgPreset: StageBackgroundPreset;
  stageBgCustomUrl: string;
  voiceGlowEnabled: boolean;
  floatingReactionsEnabled: boolean;
  nowPlayingEnabled: boolean;
  activeMusicTitle: string;
  activeMusicPlaying: boolean;
  pinnedChatId: string;
  pinnedChatAuthor: string;
  pinnedChatRole: string;
  pinnedChatAvatar: string;
  pinnedChatText: string;
  isLive: boolean;
  youtubeChannelName: string;
  youtubeBroadcastId: string;
  youtubeBroadcastTitle: string;
  youtubePrivacy: YouTubePrivacy;
  updatedAt?: unknown;
}

export interface RoomSummary {
  roomId: string;
  studioName: string;
  primaryOwnerUid: string;
  primaryOwnerName: string;
  theme: StudioTheme;
  isLive: boolean;
  updatedAtMs: number;
}

export interface TeamInvite {
  id: 'slot_1' | 'slot_2' | 'slot_3';
  slotNumber: 1 | 2 | 3;
  email: string;
  ownerUid: string;
  invitedByUid: string;
  createdAt?: unknown;
}

export interface Participant {
  uid: string;
  roomId: string;
  displayName: string;
  avatarUrl: string;
  role: UserRole;
  location: 'backstage' | 'stage';
  slotIndex: 0 | 1 | 2 | 3 | 4;
  camOn: boolean;
  micMuted: boolean;
  screenSharing: boolean;
  vdoStreamId: string;
  isPublic: boolean;
  updatedAt?: unknown;
}

export interface PublicChatMessage {
  id: string;
  roomId: string;
  authorUid: string;
  authorName: string;
  authorAvatar: string;
  authorBadge: ChatBadge;
  text: string;
  cashAmount: 0 | CashTier;
  isPublic: boolean;
  createdAtMs: number;
}

export interface PrivateChatMessage {
  id: string;
  roomId: string;
  authorUid: string;
  authorName: string;
  authorBadge: PrivateChatBadge;
  text: string;
  teamEmails: string[];
  createdAtMs: number;
}

export interface FloatingReactionItem {
  id: string;
  emoji: string;
  offsetX: number;
}

export interface FlyingCashItem {
  id: string;
  authorName: string;
  amount: CashTier;
}

export interface FlyingMoneyCelebrationItem {
  id: string;
  sourceMessageId: string;
  senderName: string;
  triggerEmoji: string;
  headline: string;
  createdAtMs: number;
}

export interface YouTubeLiveSession {
  connected: boolean;
  channelName: string;
  channelId: string;
  isDemo: boolean;
  broadcastId: string;
  streamId: string;
  liveChatId?: string;
  broadcastTitle: string;
  privacy: YouTubePrivacy;
  watchUrl: string;
  ingestionAddress: string;
}

export interface LocalMediaAssets {
  stageBgVideoUrl: string | null;
  stageBgVideoName: string | null;
  stageBgIsVideo?: boolean;
  watermarkUrl: string | null;
  watermarkName: string | null;
  introVideoUrl: string | null;
  introVideoName: string | null;
  outroVideoUrl: string | null;
  outroVideoName: string | null;
  musicUrl: string | null;
  musicFileName: string | null;
}

export const STAGE_BG_PRESETS: Record<
  StageBackgroundPreset,
  { label: string; shortLabel: string; description: string; previewGradient: string }
> = {
  'neon-mic-3d': {
    label: '3D Neon Microphone Studio',
    shortLabel: '3D Neon Mic',
    description: 'Glowing 3D condenser mic with electric cyan/violet soundwaves & reactive EQ',
    previewGradient: 'from-[#070B16] via-[#0E2942] to-[#2B1045]',
  },
  'gold-podcast-3d': {
    label: '3D Gold & Amber Podcast Lounge',
    shortLabel: '3D Gold Lounge',
    description: 'Warm 3D studio brass mic with golden bokeh lights & acoustic panels',
    previewGradient: 'from-[#140E08] via-[#3A240B] to-[#1C1208]',
  },
  'cyber-equalizer-3d': {
    label: 'Cyber Equalizer Concert Stage',
    shortLabel: 'Cyber Concert',
    description: '3D reactive visualizer spectrum & sweeping volumetric spotlight beams',
    previewGradient: 'from-[#07091A] via-[#1C1242] to-[#3B0B36]',
  },
  'classic-dark': {
    label: 'Classic Dark Broadcast Room',
    shortLabel: 'Classic Dark',
    description: 'Clean minimalist dark studio wall for focused broadcasts',
    previewGradient: 'from-[#090D16] via-[#111827] to-[#080B12]',
  },
  custom: {
    label: 'Custom Background Upload / URL',
    shortLabel: 'Custom BG',
    description: 'Uploaded image, GIF, looping MP4/WebM, or synced custom URL',
    previewGradient: 'from-[#0F172A] via-[#1E293B] to-[#0F172A]',
  },
};

export const GENERATED_ASSETS = {
  studioBackdrop: '/src/assets/images/stage_backdrop_studio_1796032624256.jpg',
} as const;

export const CASH_ALERT_META: Record<
  CashTier,
  { label: string; bg: string; border: string; text: string; headerBg: string; accentHex: string }
> = {
  50: {
    label: '₱50',
    bg: 'bg-orange-500/95',
    border: 'border-orange-300',
    text: 'text-white',
    headerBg: 'bg-orange-700',
    accentHex: '#F97316',
  },
  100: {
    label: '₱100',
    bg: 'bg-red-600/95',
    border: 'border-red-300',
    text: 'text-white',
    headerBg: 'bg-red-800',
    accentHex: '#DC2626',
  },
  500: {
    label: '₱500',
    bg: 'bg-pink-600/95',
    border: 'border-pink-300',
    text: 'text-white',
    headerBg: 'bg-pink-800',
    accentHex: '#DB2777',
  },
  1000: {
    label: '₱1,000',
    bg: 'bg-blue-600/95',
    border: 'border-blue-300',
    text: 'text-white',
    headerBg: 'bg-blue-800',
    accentHex: '#2563EB',
  },
};

export const BANNER_ANIMATION_LABELS: Record<BannerAnimation, string> = {
  marquee: 'Smooth Scroll (Marquee)',
  'slide-fade': 'Slide & Fade In',
  typewriter: 'Typewriter Effect',
  'neon-pulse': 'Neon Pulse Glow',
};

export const DEFAULT_SAVED_BANNERS: SavedBanner[] = [
  {
    id: 'banner_1',
    text: 'WELCOME TO LORSTREAM PRO STUDIO  •  DROP A LIVE REACTION OR FLYING MONEY 💸',
    animation: 'marquee',
  },
  {
    id: 'banner_2',
    text: 'SUBSCRIBE & TURN ON NOTIFICATIONS FOR LIVE SHOWS!',
    animation: 'neon-pulse',
  },
];

export const CAMERA_MOVEMENT_META: Record<
  CameraMovementPreset,
  { label: string; detail: string }
> = {
  'slow-breathe': {
    label: 'Slow Breathe / Zoom',
    detail: 'Subtle Ken Burns zoom (1.00× → 1.06× · 10s)',
  },
  'gentle-float': {
    label: 'Gentle Float',
    detail: 'Smooth vertical hovering (-5px ↔ +5px · 8s)',
  },
  'cinematic-pan': {
    label: 'Cinematic Pan',
    detail: 'Slow horizontal drift (-6px ↔ +6px · 12s)',
  },
  'heartbeat-groove': {
    label: 'Heartbeat Groove',
    detail: 'Chill rhythmic music pulse (1.00× → 1.035× · 4s)',
  },
};

export function createDefaultRoomConfig(roomId: string): StudioConfig {
  const safeId = sanitizeRoomId(roomId) || DEFAULT_ROOM_ID;
  const titleSuffix = safeId.replace(/[-_]+/g, ' ').toUpperCase();
  return {
    roomId: safeId,
    isRoom: true,
    studioName: `LORSTREAM · ${titleSuffix}`.slice(0, 80),
    theme: 'clean-dark',
    primaryOwnerUid: '',
    primaryOwnerName: 'Unclaimed (Slot #0)',
    vdoRoomId: buildVdoRoomId(safeId),
    marqueeEnabled: true,
    marqueeText: DEFAULT_SAVED_BANNERS[0].text,
    bannerAnimation: 'marquee',
    stageLayout: 'grid',
    camScale: 100,
    cameraMovementEnabled: false,
    cameraMovementPreset: 'slow-breathe',
    stageBgPreset: 'neon-mic-3d',
    stageBgCustomUrl: '',
    voiceGlowEnabled: true,
    floatingReactionsEnabled: true,
    nowPlayingEnabled: true,
    activeMusicTitle: 'Midnight Studio Lo-Fi Session',
    activeMusicPlaying: false,
    pinnedChatId: '',
    pinnedChatAuthor: '',
    pinnedChatRole: '',
    pinnedChatAvatar: '',
    pinnedChatText: '',
    isLive: false,
    youtubeChannelName: '',
    youtubeBroadcastId: '',
    youtubeBroadcastTitle: '',
    youtubePrivacy: 'public',
  };
}

export const DEFAULT_STUDIO_CONFIG: StudioConfig = createDefaultRoomConfig(DEFAULT_ROOM_ID);

export const FIELD_LIMITS = {
  roomId: 48,
  studioName: 80,
  marqueeText: 240,
  activeMusicTitle: 120,
  chatText: 500,
  youtubeTitle: 140,
  email: 160,
} as const;
