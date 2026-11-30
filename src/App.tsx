import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  Radio,
  Tv,
  LogOut,
  SlidersHorizontal,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  AudioLines,
  Type,
  Users,
  Layers,
  Copy,
  Check,
} from 'lucide-react';
import {
  buildRoomShareUrl,
  buildVdoStreamId,
  createDefaultRoomConfig,
  DEFAULT_ROOM_ID,
  DEFAULT_SAVED_BANNERS,
  FIELD_LIMITS,
  MASTER_CREATOR_EMAIL,
  sanitizeRoomId,
  type BannerAnimation,
  type CameraOffMode,
  type CashTier,
  type ChatBadge,
  type CustomSfxItem,
  type FloatingReactionItem,
  type FlyingCashItem,
  type LocalMediaAssets,
  type Participant,
  type PrivateChatBadge,
  type PrivateChatMessage,
  type PublicChatMessage,
  type ReactionEmoji,
  type RoomSummary,
  type SavedBanner,
  type SlotCameraOffConfig,
  type StageLayoutMode,
  type StudioConfig,
  type StudioUser,
  type TeamInvite,
  type UserRole,
  type YouTubeLiveSession,
  type YouTubePrivacy,
} from './types/studio';
import {
  auth,
  connectYouTubeChannelOAuth,
  createAndBindYouTubeBroadcast,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogleStudio,
  signOutStudio,
} from './lib/firebase';
import { audioEngine, createVoiceLevelMonitor } from './lib/audioEngine';
import { downloadStandaloneStudioHtml } from './lib/singleFileExporter';
import { EntryGate } from './components/EntryGate';
import { RoomLobby } from './components/RoomLobby';
import { BroadcastStage } from './components/BroadcastStage';
import { BackstageDock } from './components/BackstageDock';
import { ProducerSidebar } from './components/ProducerSidebar';
import { ChatPanel } from './components/ChatPanel';
import { YouTubeLiveModal } from './components/YouTubeLiveModal';

interface DemoRoomStore {
  config: StudioConfig;
  invites: TeamInvite[];
  participants: Participant[];
  publicChat: PublicChatMessage[];
  privateChat: PrivateChatMessage[];
}

function getRoomIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('room');
  if (!raw) return null;
  const slug = sanitizeRoomId(raw);
  return slug.length >= 2 ? slug : null;
}

function syncRoomIdToUrl(roomId: string | null): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (roomId) {
    url.searchParams.set('room', roomId);
  } else {
    url.searchParams.delete('room');
  }
  window.history.replaceState(null, '', url.toString());
}

function tsToMs(value: unknown): number {
  if (!value) return Date.now();
  if (typeof value === 'number') return value;
  if (typeof (value as Timestamp).toMillis === 'function') {
    return (value as Timestamp).toMillis();
  }
  return Date.now();
}

function loadSavedBannersForRoom(roomId: string): SavedBanner[] {
  try {
    const raw = localStorage.getItem(`lorstream_saved_banners_v2_${roomId}`);
    if (!raw) return DEFAULT_SAVED_BANNERS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return DEFAULT_SAVED_BANNERS;
  } catch {
    return DEFAULT_SAVED_BANNERS;
  }
}

function createIsolatedDemoRoom(
  roomId: string,
  user: StudioUser,
  role: UserRole,
  preset?: { theme?: StudioConfig['theme']; claimedBy?: { uid: string; name: string } | null }
): DemoRoomStore {
  const safeId = sanitizeRoomId(roomId) || DEFAULT_ROOM_ID;
  const baseCfg = createDefaultRoomConfig(safeId);
  const config: StudioConfig = {
    ...baseCfg,
    theme: preset?.theme || baseCfg.theme,
    primaryOwnerUid:
      preset?.claimedBy !== undefined
        ? preset.claimedBy?.uid || ''
        : role === 'owner'
          ? user.uid
          : role === 'master'
            ? ''
            : 'demo_owner_other',
    primaryOwnerName:
      preset?.claimedBy !== undefined
        ? preset.claimedBy?.name || 'Unclaimed (Slot #0)'
        : role === 'owner'
          ? user.displayName
          : role === 'master'
            ? 'Unclaimed (Slot #0)'
            : `Owner (${safeId})`,
  };

  const selfOnStage = role === 'master' || role === 'owner';
  const participants: Participant[] = [
    {
      uid: user.uid,
      roomId: safeId,
      displayName: user.displayName,
      avatarUrl: '',
      role,
      location: selfOnStage ? 'stage' : 'backstage',
      slotIndex: selfOnStage ? 1 : 0,
      camOn: selfOnStage,
      micMuted: false,
      screenSharing: false,
      vdoStreamId: buildVdoStreamId(safeId, selfOnStage ? 1 : 0),
      isPublic: true,
    },
    {
      uid: `demo_guest_${safeId}`,
      roomId: safeId,
      displayName: `Guest (${safeId})`,
      avatarUrl: '',
      role: 'member',
      location: 'backstage',
      slotIndex: 0,
      camOn: false,
      micMuted: false,
      screenSharing: false,
      vdoStreamId: buildVdoStreamId(safeId, 0),
      isPublic: true,
    },
  ];

  const publicChat: PublicChatMessage[] = [
    {
      id: `demo_pub_${safeId}_1`,
      roomId: safeId,
      authorUid: 'demo_system_welcome',
      authorName: `Room ${safeId}`,
      authorAvatar: '',
      authorBadge: 'Stage',
      text: `Isolated 4-slot studio room (?room=${safeId}) is live. VDO.Ninja feeds, chat, and backstage are 100% separate from other rooms.`,
      cashAmount: 0,
      isPublic: true,
      createdAtMs: Date.now() - 45000,
    },
  ];

  const privateChat: PrivateChatMessage[] = [
    {
      id: `demo_priv_${safeId}_1`,
      roomId: safeId,
      authorUid: 'demo_system_backstage',
      authorName: 'Backstage Cue',
      authorBadge: 'Stage',
      text: `Private Host & Co-Host coordination channel for ?room=${safeId}.`,
      teamEmails: [MASTER_CREATOR_EMAIL],
      createdAtMs: Date.now() - 30000,
    },
  ];

  const invites: TeamInvite[] = [
    {
      id: 'slot_1',
      slotNumber: 1,
      email: `cohost.${safeId}@gmail.com`,
      ownerUid: config.primaryOwnerUid || 'demo_owner',
      invitedByUid: 'demo_master',
    },
  ];

  return { config, invites, participants, publicChat, privateChat };
}

export default function App() {
  // Authentication & Mode State
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [demoUser, setDemoUser] = useState<StudioUser | null>(null);
  const [demoRole, setDemoRole] = useState<UserRole>('master');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Multi-Client Isolated Room Routing State (?room=room-name or RoomLobby selector)
  const [activeRoomId, setActiveRoomId] = useState<string | null>(() => getRoomIdFromUrl());
  const [liveRoomsList, setLiveRoomsList] = useState<RoomSummary[]>([]);
  const [demoRoomsMap, setDemoRoomsMap] = useState<Record<string, DemoRoomStore>>({});
  const [copiedHeaderRoom, setCopiedHeaderRoom] = useState(false);

  // Active Room Synced State
  const [config, setConfig] = useState<StudioConfig>(() =>
    createDefaultRoomConfig(getRoomIdFromUrl() || DEFAULT_ROOM_ID)
  );
  const [invites, setInvites] = useState<TeamInvite[]>([]);
  const [selfInvitedLive, setSelfInvitedLive] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [publicChat, setPublicChat] = useState<PublicChatMessage[]>([]);
  const [privateChat, setPrivateChat] = useState<PrivateChatMessage[]>([]);

  // Custom Display Name created directly on Camera Slot
  const [customSlotName, setCustomSlotName] = useState<string>('');

  // Per-Room Multi-Slot Banner Manager State
  const [savedBanners, setSavedBanners] = useState<SavedBanner[]>(() =>
    loadSavedBannersForRoom(getRoomIdFromUrl() || DEFAULT_ROOM_ID)
  );
  const [activeBannerId, setActiveBannerId] = useState<string | null>(DEFAULT_SAVED_BANNERS[0].id);

  // Custom MP3 Sound Effects Uploader State
  const [customSfxList, setCustomSfxList] = useState<CustomSfxItem[]>([]);
  const [playingSfxId, setPlayingSfxId] = useState<string | null>(null);
  const activeSfxAudioRef = useRef<HTMLAudioElement | null>(null);

  // Per-Slot Camera-Off Visual Config
  const [slotCameraOffConfigs, setSlotCameraOffConfigs] = useState<
    Record<string, SlotCameraOffConfig>
  >({});

  // Collapsible Producer Controls Drawer
  const [controlsDrawerOpen, setControlsDrawerOpen] = useState(false);
  const [drawerInitialTab, setDrawerInitialTab] = useState<'brand' | 'media' | 'team'>('brand');

  // Local Hardware & Staged Screen Share State
  const [vdoEmbedMode, setVdoEmbedMode] = useState(false);
  const [localCameraStream, setLocalCameraStream] = useState<MediaStream | null>(null);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);
  const [demoScreenShareStaged, setDemoScreenShareStaged] = useState(false);
  const [screenShareOnStage, setScreenShareOnStage] = useState(false);
  const [screenSourceLabel, setScreenSourceLabel] = useState('Screen / Window / Tab');
  const layoutBeforeScreenShareRef = useRef<StageLayoutMode>('grid');
  const [voiceLevels, setVoiceLevels] = useState<Record<string, number>>({});
  const [mediaAssets, setMediaAssets] = useState<LocalMediaAssets>({
    stageBgVideoUrl: null,
    stageBgVideoName: null,
    watermarkUrl: null,
    watermarkName: null,
    introVideoUrl: null,
    introVideoName: null,
    outroVideoUrl: null,
    outroVideoName: null,
    musicUrl: null,
    musicFileName: null,
  });
  const [activeBumper, setActiveBumper] = useState<'intro' | 'outro' | null>(null);
  const [musicVolume, setMusicVolume] = useState(0.55);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);

  // Ephemeral Visual Overlays
  const [floatingReactions, setFloatingReactions] = useState<FloatingReactionItem[]>([]);
  const [flyingCashAlerts, setFlyingCashAlerts] = useState<FlyingCashItem[]>([]);
  const seenEventIdsRef = useRef<Set<string>>(new Set());

  // YouTube Live State
  const [ytSession, setYtSession] = useState<YouTubeLiveSession>({
    connected: false,
    channelName: '',
    channelId: '',
    isDemo: false,
    broadcastId: '',
    streamId: '',
    broadcastTitle: '',
    privacy: 'public',
    watchUrl: '',
    ingestionAddress: '',
  });
  const [ytModalOpen, setYtModalOpen] = useState(false);
  const [ytConnecting, setYtConnecting] = useState(false);

  // UI Utility State
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [liveElapsedSeconds, setLiveElapsedSeconds] = useState(0);

  const showToast = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3400);
  }, []);

  // Derived active user & mode
  const isDemoMode = Boolean(demoUser) && !firebaseUser;
  const activeUser: StudioUser | null = useMemo(() => {
    if (firebaseUser) {
      return {
        uid: firebaseUser.uid,
        email: (firebaseUser.email || '').toLowerCase(),
        displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'My Channel',
        photoURL: firebaseUser.photoURL || '',
        isDemo: false,
      };
    }
    return demoUser;
  }, [firebaseUser, demoUser]);

  const isMasterAccount = useMemo(() => {
    if (!activeUser) return false;
    if (isDemoMode) return demoRole === 'master';
    return activeUser.email === MASTER_CREATOR_EMAIL;
  }, [activeUser, isDemoMode, demoRole]);

  // Unified Master Active Rooms List (Live Firestore or Isolated Demo Rooms Map)
  const activeRooms: RoomSummary[] = useMemo(() => {
    if (isDemoMode) {
      return Object.values(demoRoomsMap)
        .map((bundle) => ({
          roomId: bundle.config.roomId,
          studioName: bundle.config.studioName,
          primaryOwnerUid: bundle.config.primaryOwnerUid,
          primaryOwnerName: bundle.config.primaryOwnerName,
          theme: bundle.config.theme,
          isLive: bundle.config.isLive,
          updatedAtMs: Date.now(),
        }))
        .sort((a, b) => a.roomId.localeCompare(b.roomId));
    }
    return liveRoomsList;
  }, [isDemoMode, demoRoomsMap, liveRoomsList]);

  // Persist room-scoped saved banners locally
  useEffect(() => {
    if (!activeRoomId) return;
    try {
      localStorage.setItem(`lorstream_saved_banners_v2_${activeRoomId}`, JSON.stringify(savedBanners));
    } catch {
      // ignore storage quota errors
    }
  }, [activeRoomId, savedBanners]);

  // Load room-scoped banners when switching rooms
  useEffect(() => {
    if (!activeRoomId) return;
    const loaded = loadSavedBannersForRoom(activeRoomId);
    setSavedBanners(loaded);
    setActiveBannerId(loaded[0]?.id || null);
  }, [activeRoomId]);

  const currentParticipant = useMemo(
    () => participants.find((p) => p.uid === activeUser?.uid) || null,
    [participants, activeUser]
  );

  // Authoritative custom display name from Camera Slot
  const liveChatDisplayName = useMemo(() => {
    const fromSlot = currentParticipant?.displayName?.trim();
    if (fromSlot) return fromSlot;
    if (customSlotName.trim()) return customSlotName.trim();
    return activeUser?.displayName || 'My Channel';
  }, [currentParticipant?.displayName, customSlotName, activeUser?.displayName]);

  const liveChatAvatar = useMemo(() => {
    if (activeUser && slotCameraOffConfigs[activeUser.uid]?.avatarMediaUrl) {
      return slotCameraOffConfigs[activeUser.uid].avatarMediaUrl || '';
    }
    return currentParticipant?.avatarUrl || activeUser?.photoURL || '';
  }, [activeUser, slotCameraOffConfigs, currentParticipant?.avatarUrl]);

  // Resolve Effective User Role FOR THIS SPECIFIC ROOM
  const effectiveRole: UserRole = useMemo(() => {
    if (!activeUser) return 'viewer';
    if (isDemoMode) return demoRole;
    if (activeUser.email === MASTER_CREATOR_EMAIL) return 'master';
    if (config.primaryOwnerUid && config.primaryOwnerUid === activeUser.uid) return 'owner';
    if (selfInvitedLive || invites.some((inv) => inv.email === activeUser.email)) return 'member';
    return 'viewer';
  }, [activeUser, isDemoMode, demoRole, config.primaryOwnerUid, selfInvitedLive, invites]);

  const canEditBrand = effectiveRole === 'master' || effectiveRole === 'owner';
  const canManageStage =
    effectiveRole === 'master' || effectiveRole === 'owner' || effectiveRole === 'member';
  const canAccessPrivateChat = canManageStage;

  // Helper to persist active Demo Room changes into isolated demoRoomsMap
  const updateDemoRoomBundle = useCallback(
    (roomId: string, updater: (prev: DemoRoomStore) => DemoRoomStore) => {
      setDemoRoomsMap((prev) => {
        const existing = prev[roomId];
        if (!existing) return prev;
        return { ...prev, [roomId]: updater(existing) };
      });
    },
    []
  );

  // Apply studio theme attribute cleanly on root document
  useEffect(() => {
    document.documentElement.setAttribute('data-studio-theme', config.theme);
  }, [config.theme]);

  // Live broadcast elapsed timer
  useEffect(() => {
    if (!config.isLive) {
      setLiveElapsedSeconds(0);
      return;
    }
    const id = window.setInterval(() => {
      setLiveElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [config.isLive]);

  // Sync Firebase Auth State
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (user) {
        setDemoUser(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Spawn visual effects helper
  const spawnFloatingReaction = useCallback((emoji: string) => {
    const item: FloatingReactionItem = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      emoji,
      offsetX: Math.floor(Math.random() * 34),
    };
    setFloatingReactions((prev) => [...prev.slice(-18), item]);
    window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== item.id));
    }, 2850);
  }, []);

  const spawnFlyingCash = useCallback((authorName: string, amount: CashTier) => {
    const item: FlyingCashItem = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      authorName,
      amount,
    };
    audioEngine.playCashChime(amount);
    setFlyingCashAlerts((prev) => [...prev.slice(-3), item]);
    window.setTimeout(() => {
      setFlyingCashAlerts((prev) => prev.filter((c) => c.id !== item.id));
    }, 4300);
  }, []);

  // Master Creator Global Active Rooms Listener (Live Firestore Mode Only — strictly Master-only!)
  useEffect(() => {
    if (!firebaseUser || isDemoMode) return;
    const email = (firebaseUser.email || '').toLowerCase();
    if (email !== MASTER_CREATOR_EMAIL) {
      setLiveRoomsList([]);
      return;
    }

    const roomsQuery = query(collection(db, 'rooms'), where('isRoom', '==', true));
    const unsub = onSnapshot(
      roomsQuery,
      (snap) => {
        const list: RoomSummary[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              roomId: raw.roomId || d.id,
              studioName: raw.studioName || `LORSTREAM · ${d.id.toUpperCase()}`,
              primaryOwnerUid: raw.primaryOwnerUid || '',
              primaryOwnerName: raw.primaryOwnerName || 'Unclaimed (Slot #0)',
              theme: raw.theme || 'clean-dark',
              isLive: Boolean(raw.isLive),
              updatedAtMs: tsToMs(raw.updatedAt),
            };
          })
          .sort((a, b) => a.roomId.localeCompare(b.roomId));
        setLiveRoomsList(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'rooms')
    );

    return unsub;
  }, [firebaseUser, isDemoMode]);

  // Live Firestore Room-Isolated Bootstrapping & Real-Time Listeners (Strictly scoped to rooms/${activeRoomId}/...)
  useEffect(() => {
    if (!firebaseUser || isDemoMode || !activeRoomId) return;

    const roomId = activeRoomId;
    const roomRef = doc(db, 'rooms', roomId);
    const userEmail = (firebaseUser.email || '').toLowerCase();
    const isMaster = userEmail === MASTER_CREATOR_EMAIL;

    // Reset transient room state on room switch
    setSelfInvitedLive(false);
    setInvites([]);
    setParticipants([]);
    setPublicChat([]);
    setPrivateChat([]);
    setFloatingReactions([]);
    setFlyingCashAlerts([]);
    setScreenShareOnStage(false);
    seenEventIdsRef.current.clear();

    const defaultCfg = createDefaultRoomConfig(roomId);
    setConfig(defaultCfg);

    const bootstrapRoom = async () => {
      try {
        const snap = await getDoc(roomRef);
        if (!snap.exists()) {
          const initialDoc: StudioConfig = {
            ...defaultCfg,
            primaryOwnerUid: isMaster ? '' : firebaseUser.uid,
            primaryOwnerName: isMaster
              ? 'Unclaimed (Slot #0)'
              : firebaseUser.displayName || userEmail,
            updatedAt: serverTimestamp(),
          };
          await setDoc(roomRef, initialDoc);
          if (!isMaster) {
            showToast(`Created room "${roomId}" and claimed Primary Studio Owner (Slot #0).`);
          }
        } else {
          const data = snap.data() as StudioConfig;
          if (!isMaster && (!data.primaryOwnerUid || data.primaryOwnerUid === '')) {
            await updateDoc(roomRef, {
              primaryOwnerUid: firebaseUser.uid,
              primaryOwnerName: firebaseUser.displayName || userEmail,
              updatedAt: serverTimestamp(),
            });
            showToast(`Auto-claimed Primary Studio Owner (Slot #0) for room "${roomId}".`);
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `rooms/${roomId}`);
      }
    };

    void bootstrapRoom();

    const unsubRoom = onSnapshot(
      roomRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<StudioConfig>;
          setConfig((prev) => ({
            ...defaultCfg,
            ...prev,
            ...data,
            roomId,
            isRoom: true,
            bannerAnimation: data.bannerAnimation || prev.bannerAnimation || 'marquee',
            stageLayout: data.stageLayout || prev.stageLayout || 'grid',
            camScale: typeof data.camScale === 'number' ? data.camScale : prev.camScale ?? 100,
            cameraMovementEnabled:
              typeof data.cameraMovementEnabled === 'boolean'
                ? data.cameraMovementEnabled
                : prev.cameraMovementEnabled ?? false,
            cameraMovementPreset:
              data.cameraMovementPreset || prev.cameraMovementPreset || 'slow-breathe',
          }));
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `rooms/${roomId}`)
    );

    const participantsQuery = query(
      collection(db, 'rooms', roomId, 'participants'),
      where('roomId', '==', roomId)
    );
    const unsubParticipants = onSnapshot(
      participantsQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Participant);
        setParticipants(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/participants`)
    );

    const publicChatQuery = query(
      collection(db, 'rooms', roomId, 'publicChat'),
      where('roomId', '==', roomId)
    );
    const unsubPublicChat = onSnapshot(
      publicChatQuery,
      (snap) => {
        const items: PublicChatMessage[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              roomId: raw.roomId || roomId,
              authorUid: raw.authorUid,
              authorName: raw.authorName,
              authorAvatar: raw.authorAvatar || '',
              authorBadge: raw.authorBadge || 'Viewer',
              text: raw.text,
              cashAmount: raw.cashAmount || 0,
              isPublic: true,
              createdAtMs: tsToMs(raw.createdAt),
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs)
          .slice(-80);
        setPublicChat(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/publicChat`)
    );

    const mountTime = Date.now();
    const eventsQuery = query(
      collection(db, 'rooms', roomId, 'stageEvents'),
      where('roomId', '==', roomId)
    );
    const unsubEvents = onSnapshot(
      eventsQuery,
      (snap) => {
        snap.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          if (seenEventIdsRef.current.has(change.doc.id)) return;
          seenEventIdsRef.current.add(change.doc.id);
          const raw = change.doc.data();
          const evMs = tsToMs(raw.createdAt);
          if (evMs < mountTime - 4000) return;

          if (raw.eventType === 'reaction') {
            spawnFloatingReaction(raw.payload);
          } else if (raw.eventType === 'cash' && raw.amount) {
            spawnFlyingCash(raw.authorName || 'Viewer', raw.amount as CashTier);
          }
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/stageEvents`)
    );

    const selfInviteQuery = query(
      collection(db, 'rooms', roomId, 'teamInvites'),
      where('email', '==', userEmail)
    );
    const unsubSelfInvite = onSnapshot(
      selfInviteQuery,
      (snap) => {
        setSelfInvitedLive(!snap.empty);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/teamInvites`)
    );

    return () => {
      unsubRoom();
      unsubParticipants();
      unsubPublicChat();
      unsubEvents();
      unsubSelfInvite();
    };
  }, [firebaseUser, isDemoMode, activeRoomId, showToast, spawnFloatingReaction, spawnFlyingCash]);

  // Listener 6: Room Owner/Master Team Invites (Strictly scoped to rooms/${activeRoomId}/teamInvites)
  useEffect(() => {
    if (!firebaseUser || isDemoMode || !activeRoomId || !canEditBrand) return;

    const roomId = activeRoomId;
    const slots: ('slot_1' | 'slot_2' | 'slot_3')[] = ['slot_1', 'slot_2', 'slot_3'];
    const slotMap: Record<string, TeamInvite | null> = { slot_1: null, slot_2: null, slot_3: null };

    const syncInvites = () => {
      const next = slots
        .map((id) => slotMap[id])
        .filter((x): x is TeamInvite => x !== null)
        .sort((a, b) => a.slotNumber - b.slotNumber);
      setInvites(next);
    };

    const unsubs = slots.map((slotId) =>
      onSnapshot(
        doc(db, 'rooms', roomId, 'teamInvites', slotId),
        (snap) => {
          if (snap.exists()) {
            const raw = snap.data();
            slotMap[slotId] = {
              id: slotId,
              slotNumber: raw.slotNumber,
              email: raw.email,
              ownerUid: raw.ownerUid,
              invitedByUid: raw.invitedByUid,
            };
          } else {
            slotMap[slotId] = null;
          }
          syncInvites();
        },
        (err) =>
          handleFirestoreError(err, OperationType.GET, `rooms/${roomId}/teamInvites/${slotId}`)
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseUser, isDemoMode, activeRoomId, canEditBrand]);

  // Listener 7: Room Private Host/Co-Host Chat (Strictly scoped to rooms/${activeRoomId}/privateChat)
  useEffect(() => {
    if (!firebaseUser || isDemoMode || !activeRoomId || !canAccessPrivateChat) {
      if (!isDemoMode) setPrivateChat([]);
      return;
    }

    const roomId = activeRoomId;
    const userEmail = (firebaseUser.email || '').toLowerCase();
    const privQuery = query(
      collection(db, 'rooms', roomId, 'privateChat'),
      where('teamEmails', 'array-contains', userEmail)
    );

    const unsub = onSnapshot(
      privQuery,
      (snap) => {
        const items: PrivateChatMessage[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              roomId: raw.roomId || roomId,
              authorUid: raw.authorUid,
              authorName: raw.authorName,
              authorBadge: raw.authorBadge || 'Stage',
              text: raw.text,
              teamEmails: raw.teamEmails || [],
              createdAtMs: tsToMs(raw.createdAt),
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs)
          .slice(-60);
        setPrivateChat(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/privateChat`)
    );

    return unsub;
  }, [firebaseUser, isDemoMode, activeRoomId, canAccessPrivateChat]);

  // Sync Demo Mode active room state whenever activeRoomId or demoRoomsMap updates
  useEffect(() => {
    if (!isDemoMode || !activeRoomId) return;
    const bundle = demoRoomsMap[activeRoomId];
    if (!bundle) return;
    setConfig(bundle.config);
    setInvites(bundle.invites);
    setParticipants(bundle.participants);
    setPublicChat(bundle.publicChat);
    setPrivateChat(bundle.privateChat);
  }, [isDemoMode, activeRoomId, demoRoomsMap]);

  // Live Voice Glow Web Audio Analyser
  useEffect(() => {
    if (!activeUser || !activeRoomId) return;
    let stopLocalMonitor: (() => void) | null = null;

    if (localCameraStream && localCameraStream.getAudioTracks().length > 0) {
      stopLocalMonitor = createVoiceLevelMonitor(localCameraStream, (level) => {
        setVoiceLevels((prev) => ({ ...prev, [activeUser.uid]: level }));
      });
    }

    const demoTimer = window.setInterval(() => {
      if (!config.voiceGlowEnabled) return;
      setVoiceLevels((prev) => {
        const next = { ...prev };
        participants.forEach((p) => {
          if (p.location !== 'stage' || p.micMuted) {
            next[p.uid] = 0;
            return;
          }
          if (p.uid === activeUser.uid && localCameraStream) return;
          const pulse = Math.random() > 0.5 ? 0.22 + Math.random() * 0.62 : 0.04;
          next[p.uid] = pulse;
        });
        return next;
      });
    }, 340);

    return () => {
      if (stopLocalMonitor) stopLocalMonitor();
      window.clearInterval(demoTimer);
    };
  }, [activeUser, activeRoomId, localCameraStream, config.voiceGlowEnabled, participants]);

  // Cleanup hardware streams on unmount
  useEffect(() => {
    return () => {
      localCameraStream?.getTracks().forEach((t) => t.stop());
      localScreenStream?.getTracks().forEach((t) => t.stop());
      audioEngine.stopFallbackGroove();
      activeSfxAudioRef.current?.pause();
    };
  }, [localCameraStream, localScreenStream]);

  // === ROOM ROUTING & MASTER LOBBY HANDLERS ===
  const handleEnterRoom = useCallback(
    (rawSlug: string) => {
      const slug = sanitizeRoomId(rawSlug);
      if (slug.length < 2) return;

      if (isDemoMode && demoUser) {
        setDemoRoomsMap((prev) => {
          if (prev[slug]) {
            const existing = prev[slug];
            const hasSelf = existing.participants.some((p) => p.uid === demoUser.uid);
            // Auto-claim Primary Owner in demo mode if room is unclaimed and non-master owner enters
            let nextCfg = existing.config;
            if (demoRole === 'owner' && !nextCfg.primaryOwnerUid) {
              nextCfg = {
                ...nextCfg,
                primaryOwnerUid: demoUser.uid,
                primaryOwnerName: demoUser.displayName,
              };
            }
            const nextParticipants = hasSelf
              ? existing.participants
              : [
                  ...existing.participants,
                  {
                    uid: demoUser.uid,
                    roomId: slug,
                    displayName: demoUser.displayName,
                    avatarUrl: '',
                    role: demoRole,
                    location: demoRole === 'master' || demoRole === 'owner' ? 'stage' : 'backstage',
                    slotIndex: demoRole === 'master' || demoRole === 'owner' ? 1 : 0,
                    camOn: demoRole === 'master' || demoRole === 'owner',
                    micMuted: false,
                    screenSharing: false,
                    vdoStreamId: buildVdoStreamId(
                      slug,
                      demoRole === 'master' || demoRole === 'owner' ? 1 : 0
                    ),
                    isPublic: true,
                  } as Participant,
                ];
            return { ...prev, [slug]: { ...existing, config: nextCfg, participants: nextParticipants } };
          }
          return {
            ...prev,
            [slug]: createIsolatedDemoRoom(slug, demoUser, demoRole),
          };
        });
      }

      setFloatingReactions([]);
      setFlyingCashAlerts([]);
      setActiveBumper(null);
      setScreenShareOnStage(false);
      setActiveRoomId(slug);
      syncRoomIdToUrl(slug);
      showToast(`Entered isolated room "?room=${slug}".`);
    },
    [isDemoMode, demoUser, demoRole, showToast]
  );

  const handleOpenRoomLobby = () => {
    setControlsDrawerOpen(false);
    setScreenShareOnStage(false);
    setActiveRoomId(null);
    syncRoomIdToUrl(null);
  };

  const handleCreateMasterRoom = async (rawSlug: string) => {
    const slug = sanitizeRoomId(rawSlug);
    if (slug.length < 2 || !isMasterAccount) return;

    if (isDemoMode && demoUser) {
      setDemoRoomsMap((prev) => ({
        ...prev,
        [slug]: createIsolatedDemoRoom(slug, demoUser, demoRole, { claimedBy: null }),
      }));
      showToast(`Created unclaimed room "?room=${slug}".`);
      return;
    }

    try {
      const ref = doc(db, 'rooms', slug);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        showToast(`Room "${slug}" already exists—jumping in.`);
        handleEnterRoom(slug);
        return;
      }
      await setDoc(ref, {
        ...createDefaultRoomConfig(slug),
        primaryOwnerUid: '',
        primaryOwnerName: 'Unclaimed (Slot #0)',
        updatedAt: serverTimestamp(),
      });
      showToast(`Created unclaimed isolated room "?room=${slug}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `rooms/${slug}`);
    }
  };

  const handleResetRoomOwnerById = async (targetRoomId: string) => {
    if (!isMasterAccount) return;
    if (isDemoMode) {
      updateDemoRoomBundle(targetRoomId, (b) => ({
        ...b,
        config: {
          ...b.config,
          primaryOwnerUid: '',
          primaryOwnerName: 'Unclaimed (Slot #0)',
        },
      }));
      showToast(`Master Override: Primary Owner reset for room "${targetRoomId}".`);
      return;
    }
    try {
      await updateDoc(doc(db, 'rooms', targetRoomId), {
        primaryOwnerUid: '',
        primaryOwnerName: 'Unclaimed (Slot #0)',
        updatedAt: serverTimestamp(),
      });
      showToast(`Master Override: Primary Owner reset for room "${targetRoomId}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rooms/${targetRoomId}`);
    }
  };

  const handleDeleteRoomById = async (targetRoomId: string) => {
    if (!isMasterAccount) return;
    if (isDemoMode) {
      setDemoRoomsMap((prev) => {
        const next = { ...prev };
        delete next[targetRoomId];
        return next;
      });
      if (activeRoomId === targetRoomId) {
        handleOpenRoomLobby();
      }
      showToast(`Deleted demo room "${targetRoomId}".`);
      return;
    }
    try {
      await deleteDoc(doc(db, 'rooms', targetRoomId));
      if (activeRoomId === targetRoomId) {
        handleOpenRoomLobby();
      }
      showToast(`Reset / deleted room "${targetRoomId}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `rooms/${targetRoomId}`);
    }
  };

  // === AUTH HANDLERS ===
  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithGoogleStudio();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(`${msg} You can also use Quick Demo Login below.`);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleDemoLogin = (role: UserRole) => {
    const defaultName =
      customSlotName.trim() || (role === 'viewer' ? 'Guest Viewer' : 'Your Channel Name');

    const emailMap: Record<UserRole, string> = {
      master: MASTER_CREATOR_EMAIL,
      owner: 'owner.studio@gmail.com',
      member: 'cohost.client1@gmail.com',
      viewer: 'viewer.guest@gmail.com',
    };
    const user: StudioUser = {
      uid: `demo_${role}`,
      email: emailMap[role],
      displayName: defaultName,
      photoURL: '',
      isDemo: true,
    };

    const urlRoom = getRoomIdFromUrl();
    const initialRooms: Record<string, DemoRoomStore> = {
      client1: createIsolatedDemoRoom('client1', user, role, {
        theme: 'clean-dark',
        claimedBy:
          role === 'owner'
            ? { uid: user.uid, name: user.displayName }
            : { uid: 'demo_client1_owner', name: 'Client 1 Studio Owner' },
      }),
      client2: createIsolatedDemoRoom('client2', user, role, {
        theme: 'neon-glow',
        claimedBy: null,
      }),
    };
    if (urlRoom && !initialRooms[urlRoom]) {
      initialRooms[urlRoom] = createIsolatedDemoRoom(urlRoom, user, role);
    }

    setDemoRole(role);
    setDemoUser(user);
    setDemoRoomsMap(initialRooms);
    if (urlRoom) {
      setActiveRoomId(urlRoom);
      showToast(`Entered Demo Mode (${role.toUpperCase()}) in ?room=${urlRoom}.`);
    } else {
      setActiveRoomId(null);
      showToast(`Signed in (${role.toUpperCase()}). Choose or create an isolated studio room.`);
    }
  };

  const handleDemoRoleSwitch = (nextRole: UserRole) => {
    if (!isDemoMode) return;
    const currentRoom = activeRoomId;
    const defaultName =
      customSlotName.trim() || (nextRole === 'viewer' ? 'Guest Viewer' : 'Your Channel Name');
    const emailMap: Record<UserRole, string> = {
      master: MASTER_CREATOR_EMAIL,
      owner: 'owner.studio@gmail.com',
      member: 'cohost.client1@gmail.com',
      viewer: 'viewer.guest@gmail.com',
    };
    const nextUser: StudioUser = {
      uid: `demo_${nextRole}`,
      email: emailMap[nextRole],
      displayName: defaultName,
      photoURL: '',
      isDemo: true,
    };
    setDemoRole(nextRole);
    setDemoUser(nextUser);
    if (currentRoom) {
      setDemoRoomsMap((prev) => ({
        ...prev,
        [currentRoom]: createIsolatedDemoRoom(currentRoom, nextUser, nextRole),
      }));
    }
  };

  const handleSignOut = async () => {
    localCameraStream?.getTracks().forEach((t) => t.stop());
    localScreenStream?.getTracks().forEach((t) => t.stop());
    setLocalCameraStream(null);
    setLocalScreenStream(null);
    setDemoScreenShareStaged(false);
    setScreenShareOnStage(false);
    audioEngine.stopFallbackGroove();
    activeSfxAudioRef.current?.pause();
    if (bgmAudioRef.current) {
      bgmAudioRef.current.pause();
    }
    if (firebaseUser) {
      await signOutStudio();
    }
    setDemoUser(null);
    setControlsDrawerOpen(false);
    setYtSession({
      connected: false,
      channelName: '',
      channelId: '',
      isDemo: false,
      broadcastId: '',
      streamId: '',
      broadcastTitle: '',
      privacy: 'public',
      watchUrl: '',
      ingestionAddress: '',
    });
  };

  // === STUDIO CONFIG MUTATIONS (Scoped to activeRoomId) ===
  const handleUpdateConfig = async (patch: Partial<StudioConfig>) => {
    if (!activeRoomId) return;
    setConfig((prev) => ({ ...prev, ...patch }));
    if (isDemoMode) {
      updateDemoRoomBundle(activeRoomId, (b) => ({
        ...b,
        config: { ...b.config, ...patch },
      }));
      return;
    }
    if (!firebaseUser) return;
    try {
      await updateDoc(doc(db, 'rooms', activeRoomId), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rooms/${activeRoomId}`);
    }
  };

  // === CAMERA SLOT DIRECT RENAME & CHAT SYNC ===
  const handleRenameParticipant = async (target: Participant, newName: string) => {
    if (!activeRoomId) return;
    const cleaned = newName.trim().slice(0, 80);
    if (!cleaned) return;

    if (activeUser && target.uid === activeUser.uid) {
      setCustomSlotName(cleaned);
      if (isDemoMode && demoUser) {
        setDemoUser({ ...demoUser, displayName: cleaned });
      }
    }

    setParticipants((prev) =>
      prev.map((p) => (p.uid === target.uid ? { ...p, displayName: cleaned } : p))
    );

    if (isDemoMode) {
      updateDemoRoomBundle(activeRoomId, (b) => ({
        ...b,
        participants: b.participants.map((p) =>
          p.uid === target.uid ? { ...p, displayName: cleaned } : p
        ),
        publicChat: b.publicChat.map((m) =>
          m.authorUid === target.uid ? { ...m, authorName: cleaned } : m
        ),
        privateChat: b.privateChat.map((m) =>
          m.authorUid === target.uid ? { ...m, authorName: cleaned } : m
        ),
      }));
      showToast(`Display name updated to "${cleaned}".`);
      return;
    }

    try {
      await updateDoc(doc(db, 'rooms', activeRoomId, 'participants', target.uid), {
        displayName: cleaned,
        updatedAt: serverTimestamp(),
      });
      showToast(`Display name updated to "${cleaned}".`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `rooms/${activeRoomId}/participants/${target.uid}`
      );
    }
  };

  // === CAMERA-OFF VISUAL CONFIG ===
  const handleUpdateSlotCameraOff = (uid: string, patch: Partial<SlotCameraOffConfig>) => {
    setSlotCameraOffConfigs((prev) => {
      const current = prev[uid] || {
        mode: 'circle',
        avatarMediaUrl: null,
        fullBoxMediaUrl: null,
        fullBoxMediaType: null,
      };
      return { ...prev, [uid]: { ...current, ...patch } };
    });
  };

  const handleUploadSlotCameraOffMedia = (uid: string, mode: CameraOffMode, file: File) => {
    const url = URL.createObjectURL(file);
    if (mode === 'circle') {
      handleUpdateSlotCameraOff(uid, { mode: 'circle', avatarMediaUrl: url });
      showToast(`Updated Profile Circle avatar (${file.name}).`);
    } else {
      const isVideo = file.type.startsWith('video/');
      handleUpdateSlotCameraOff(uid, {
        mode: 'full-box',
        fullBoxMediaUrl: url,
        fullBoxMediaType: isVideo ? 'video' : 'image',
      });
      showToast(`Loaded Full-Box Camera-Off animation (${file.name}).`);
    }
  };

  // === MULTI-SLOT BANNER MANAGER ===
  const handleAddBanner = (text: string, animation: BannerAnimation) => {
    const item: SavedBanner = {
      id: `banner_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text,
      animation,
    };
    setSavedBanners((prev) => [...prev, item]);
    showToast('Saved new banner slot.');
  };

  const handleUpdateBanner = (id: string, patch: Partial<Omit<SavedBanner, 'id'>>) => {
    setSavedBanners((prev) =>
      prev.map((b) => {
        if (b.id !== id) return b;
        const updated = { ...b, ...patch };
        if (activeBannerId === id && config.marqueeEnabled) {
          void handleUpdateConfig({
            marqueeText: updated.text,
            bannerAnimation: updated.animation,
          });
        }
        return updated;
      })
    );
  };

  const handleDeleteBanner = (id: string) => {
    setSavedBanners((prev) => prev.filter((b) => b.id !== id));
    if (activeBannerId === id) {
      setActiveBannerId(null);
      void handleUpdateConfig({ marqueeEnabled: false });
    }
  };

  const handleToggleShowBanner = (banner: SavedBanner) => {
    const isCurrentlyShown = config.marqueeEnabled && activeBannerId === banner.id;
    if (isCurrentlyShown) {
      setActiveBannerId(null);
      void handleUpdateConfig({ marqueeEnabled: false });
    } else {
      setActiveBannerId(banner.id);
      void handleUpdateConfig({
        marqueeEnabled: true,
        marqueeText: banner.text,
        bannerAnimation: banner.animation,
      });
    }
  };

  // === CUSTOM MP3 SOUND EFFECTS UPLOADER ===
  const handleUploadCustomSfx = (files: FileList) => {
    const added: CustomSfxItem[] = Array.from(files).map((file) => ({
      id: `sfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: file.name.replace(/\.[^.]+$/, ''),
      url: URL.createObjectURL(file),
    }));
    setCustomSfxList((prev) => [...prev, ...added]);
    showToast(`Added ${added.length} custom SFX trigger${added.length > 1 ? 's' : ''}.`);
  };

  const handlePlayCustomSfx = (sfx: CustomSfxItem) => {
    if (activeSfxAudioRef.current) {
      activeSfxAudioRef.current.pause();
    }
    const audio = new Audio(sfx.url);
    activeSfxAudioRef.current = audio;
    setPlayingSfxId(sfx.id);
    audio.onended = () => {
      setPlayingSfxId((curr) => (curr === sfx.id ? null : curr));
    };
    void audio.play().catch(() => {
      setPlayingSfxId(null);
    });
  };

  const handleDeleteCustomSfx = (id: string) => {
    setCustomSfxList((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((item) => item.id !== id);
    });
    if (playingSfxId === id) {
      activeSfxAudioRef.current?.pause();
      setPlayingSfxId(null);
    }
  };

  // === PARTICIPANT / BACKSTAGE OPEN-CAM GATE / 4-SLOT STAGE HANDLERS ===
  const stageParticipants = useMemo(
    () => participants.filter((p) => p.location === 'stage'),
    [participants]
  );

  const backstageParticipants = useMemo(
    () => participants.filter((p) => p.location === 'backstage'),
    [participants]
  );

  const handleJoinBackstage = async () => {
    if (!activeUser || !activeRoomId) return;
    const isDirectHost = effectiveRole === 'master' || effectiveRole === 'owner';
    const usedSlots = stageParticipants.map((p) => p.slotIndex);
    const firstOpen = ([1, 2, 3, 4] as const).find((s) => !usedSlots.includes(s));
    const slotNum: 0 | 1 | 2 | 3 | 4 = isDirectHost && firstOpen ? firstOpen : 0;

    const newParticipant: Participant = {
      uid: activeUser.uid,
      roomId: activeRoomId,
      displayName: liveChatDisplayName,
      avatarUrl: activeUser.photoURL,
      role: effectiveRole,
      location: slotNum > 0 ? 'stage' : 'backstage',
      slotIndex: slotNum,
      camOn: false,
      micMuted: false,
      screenSharing: false,
      vdoStreamId: buildVdoStreamId(activeRoomId, slotNum),
      isPublic: true,
    };

    if (isDemoMode) {
      updateDemoRoomBundle(activeRoomId, (b) => ({
        ...b,
        participants: [...b.participants.filter((p) => p.uid !== activeUser.uid), newParticipant],
      }));
      showToast('Joined Backstage Green Room. Turn Webcam ON to request Stage access.');
      return;
    }

    try {
      await setDoc(doc(db, 'rooms', activeRoomId, 'participants', activeUser.uid), {
        ...newParticipant,
        updatedAt: serverTimestamp(),
      });
      showToast(
        newParticipant.location === 'stage'
          ? `Entered Stage Slot #${newParticipant.slotIndex}.`
          : 'Joined Backstage Green Room. Turn Webcam ON before being accepted to stage.'
      );
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `rooms/${activeRoomId}/participants/${activeUser.uid}`
      );
    }
  };

  const handleToggleCam = async () => {
    if (!activeUser || !currentParticipant || !activeRoomId) return;
    const nextCamOn = !currentParticipant.camOn;

    if (nextCamOn) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setLocalCameraStream(stream);
      } catch {
        showToast('Browser camera unavailable—Camera ON active in Preview Mode.');
      }
    } else {
      localCameraStream?.getTracks().forEach((t) => t.stop());
      setLocalCameraStream(null);
    }

    if (isDemoMode) {
      updateDemoRoomBundle(activeRoomId, (b) => ({
        ...b,
        participants: b.participants.map((p) =>
          p.uid === activeUser.uid ? { ...p, camOn: nextCamOn } : p
        ),
      }));
      return;
    }

    try {
      await updateDoc(doc(db, 'rooms', activeRoomId, 'participants', activeUser.uid), {
        camOn: nextCamOn,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `rooms/${activeRoomId}/participants/${activeUser.uid}`
      );
    }
  };

  const handleToggleMic = async () => {
    if (!activeUser || !currentParticipant || !activeRoomId) return;
    const nextMuted = !currentParticipant.micMuted;
    localCameraStream?.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });

    if (isDemoMode) {
      updateDemoRoomBundle(activeRoomId, (b) => ({
        ...b,
        participants: b.participants.map((p) =>
          p.uid === activeUser.uid ? { ...p, micMuted: nextMuted } : p
        ),
      }));
      return;
    }

    try {
      await updateDoc(doc(db, 'rooms', activeRoomId, 'participants', activeUser.uid), {
        micMuted: nextMuted,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `rooms/${activeRoomId}/participants/${activeUser.uid}`
      );
    }
  };

  const syncParticipantScreenSharing = async (sharingLive: boolean) => {
    if (!activeUser || !currentParticipant || !activeRoomId) return;
    if (isDemoMode) {
      updateDemoRoomBundle(activeRoomId, (b) => ({
        ...b,
        participants: b.participants.map((p) =>
          p.uid === activeUser.uid ? { ...p, screenSharing: sharingLive } : p
        ),
      }));
      return;
    }
    await updateDoc(doc(db, 'rooms', activeRoomId, 'participants', activeUser.uid), {
      screenSharing: sharingLive,
      updatedAt: serverTimestamp(),
    }).catch((err) =>
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `rooms/${activeRoomId}/participants/${activeUser.uid}`
      )
    );
  };

  const handleStartScreenShare = async () => {
    if (!activeUser) return;
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });

      localScreenStream?.getTracks().forEach((t) => t.stop());

      const videoTrack = screen.getVideoTracks()[0];
      const settings = videoTrack?.getSettings?.() as MediaTrackSettings & {
        displaySurface?: string;
      };
      const surface = settings?.displaySurface;
      const detectedSource =
        surface === 'browser'
          ? 'Chrome Tab'
          : surface === 'window'
            ? 'Application Window'
            : surface === 'monitor'
              ? 'Entire Screen'
              : videoTrack?.label || 'Shared Screen';

      setLocalScreenStream(screen);
      setDemoScreenShareStaged(false);
      setScreenSourceLabel(detectedSource);
      setScreenShareOnStage(false);
      void syncParticipantScreenSharing(false);

      videoTrack?.addEventListener('ended', () => {
        setLocalScreenStream(null);
        setScreenShareOnStage(false);
        void syncParticipantScreenSharing(false);
      });

      showToast(
        `Staged "${detectedSource}" in Backstage Preview. Click "Add to Screen" when ready to go live.`
      );
    } catch (err) {
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'AbortError' && localScreenStream) {
        return;
      }
      setDemoScreenShareStaged(true);
      setScreenSourceLabel('Demo Screen (Tab / Window / Screen)');
      setScreenShareOnStage(false);
      void syncParticipantScreenSharing(false);
      showToast(
        'Screen picker restricted in preview iframe — staged Demo Screen in Backstage Preview. Click "Add to Screen" to test live.'
      );
    }
  };

  const handleAddScreenToStage = () => {
    if (!localScreenStream && !demoScreenShareStaged) return;
    if (!screenShareOnStage) {
      layoutBeforeScreenShareRef.current =
        config.stageLayout && config.stageLayout !== 'side' ? config.stageLayout : 'grid';
    }
    setScreenShareOnStage(true);
    void syncParticipantScreenSharing(true);
    void handleUpdateConfig({ stageLayout: 'side' });
    showToast('Screen added to Live Stage — cameras switched to Side Strip (Gilid).');
  };

  const handleRemoveScreenFromStage = () => {
    setScreenShareOnStage(false);
    void syncParticipantScreenSharing(false);
    void handleUpdateConfig({ stageLayout: layoutBeforeScreenShareRef.current || 'grid' });
    showToast('Screen removed from stage and kept ready in Backstage Preview.');
  };

  const handleStopScreenShare = () => {
    const wasOnStage = screenShareOnStage;
    localScreenStream?.getTracks().forEach((t) => t.stop());
    setLocalScreenStream(null);
    setDemoScreenShareStaged(false);
    setScreenShareOnStage(false);
    void syncParticipantScreenSharing(false);
    if (wasOnStage) {
      void handleUpdateConfig({ stageLayout: layoutBeforeScreenShareRef.current || 'grid' });
    }
    showToast('Screen sharing stopped.');
  };

  const handleAcceptToStage = async (guest: Participant) => {
    if (!canManageStage || !activeRoomId) return;
    if (!guest.camOn) {
      showToast('Open-Cam Gate: Guest must turn ON their webcam before entering stage.', 'err');
      return;
    }
    const usedSlots = stageParticipants.map((p) => p.slotIndex);
    const openSlot = ([1, 2, 3, 4] as const).find((s) => !usedSlots.includes(s));
    if (!openSlot) {
      showToast('All 4 Stage Slots are full. Lower a guest first.', 'err');
      return;
    }

    const isolatedStreamId = buildVdoStreamId(activeRoomId, openSlot);

    if (isDemoMode) {
      updateDemoRoomBundle(activeRoomId, (b) => ({
        ...b,
        participants: b.participants.map((p) =>
          p.uid === guest.uid
            ? { ...p, location: 'stage', slotIndex: openSlot, vdoStreamId: isolatedStreamId }
            : p
        ),
      }));
      showToast(`${guest.displayName} accepted into Stage Slot #${openSlot}.`);
      return;
    }

    try {
      await updateDoc(doc(db, 'rooms', activeRoomId, 'participants', guest.uid), {
        location: 'stage',
        slotIndex: openSlot,
        vdoStreamId: isolatedStreamId,
        updatedAt: serverTimestamp(),
      });
      showToast(`${guest.displayName} moved to Stage Slot #${openSlot}.`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `rooms/${activeRoomId}/participants/${guest.uid}`
      );
    }
  };

  const handleMuteParticipant = async (target: Participant) => {
    if (!canManageStage || !activeRoomId) return;
    const nextMuted = !target.micMuted;
    if (isDemoMode) {
      updateDemoRoomBundle(activeRoomId, (b) => ({
        ...b,
        participants: b.participants.map((p) =>
          p.uid === target.uid ? { ...p, micMuted: nextMuted } : p
        ),
      }));
      return;
    }
    try {
      await updateDoc(doc(db, 'rooms', activeRoomId, 'participants', target.uid), {
        micMuted: nextMuted,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `rooms/${activeRoomId}/participants/${target.uid}`
      );
    }
  };

  const handleLowerParticipant = async (target: Participant) => {
    if (!canManageStage || !activeRoomId) return;
    const backstageStreamId = buildVdoStreamId(activeRoomId, 0);
    if (isDemoMode) {
      updateDemoRoomBundle(activeRoomId, (b) => ({
        ...b,
        participants: b.participants.map((p) =>
          p.uid === target.uid
            ? {
                ...p,
                location: 'backstage',
                slotIndex: 0,
                screenSharing: false,
                vdoStreamId: backstageStreamId,
              }
            : p
        ),
      }));
      showToast(`${target.displayName} lowered to Backstage Green Room.`);
      return;
    }
    try {
      await updateDoc(doc(db, 'rooms', activeRoomId, 'participants', target.uid), {
        location: 'backstage',
        slotIndex: 0,
        screenSharing: false,
        vdoStreamId: backstageStreamId,
        updatedAt: serverTimestamp(),
      });
      showToast(`${target.displayName} lowered to Backstage.`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `rooms/${activeRoomId}/participants/${target.uid}`
      );
    }
  };

  const handleToggleGuestDemoCam = (guest: Participant) => {
    if (!isDemoMode || !activeRoomId) return;
    updateDemoRoomBundle(activeRoomId, (b) => ({
      ...b,
      participants: b.participants.map((p) =>
        p.uid === guest.uid ? { ...p, camOn: !p.camOn } : p
      ),
    }));
  };

  const handleAddDemoGuest = () => {
    if (!isDemoMode || !activeRoomId) return;
    const idx = participants.length + 1;
    const guest: Participant = {
      uid: `demo_guest_${activeRoomId}_${Date.now()}`,
      roomId: activeRoomId,
      displayName: `Guest #${idx} (${activeRoomId})`,
      avatarUrl: '',
      role: 'viewer',
      location: 'backstage',
      slotIndex: 0,
      camOn: false,
      micMuted: false,
      screenSharing: false,
      vdoStreamId: buildVdoStreamId(activeRoomId, 0),
      isPublic: true,
    };
    updateDemoRoomBundle(activeRoomId, (b) => ({
      ...b,
      participants: [...b.participants, guest],
    }));
    showToast(`${guest.displayName} entered Backstage (Cam OFF).`);
  };

  // === MEDIA & AUDIO HANDLERS ===
  const handleUploadMedia = (
    kind: 'stageBg' | 'watermark' | 'intro' | 'outro' | 'music',
    file: File
  ) => {
    const url = URL.createObjectURL(file);
    setMediaAssets((prev) => {
      if (kind === 'stageBg') return { ...prev, stageBgVideoUrl: url, stageBgVideoName: file.name };
      if (kind === 'watermark') return { ...prev, watermarkUrl: url, watermarkName: file.name };
      if (kind === 'intro') return { ...prev, introVideoUrl: url, introVideoName: file.name };
      if (kind === 'outro') return { ...prev, outroVideoUrl: url, outroVideoName: file.name };
      return { ...prev, musicUrl: url, musicFileName: file.name };
    });

    if (kind === 'music') {
      const cleanTrack = file.name.replace(/\.[^.]+$/, '').slice(0, FIELD_LIMITS.activeMusicTitle);
      audioEngine.stopFallbackGroove();
      if (bgmAudioRef.current) {
        bgmAudioRef.current.src = url;
        bgmAudioRef.current.volume = musicVolume;
        void bgmAudioRef.current.play();
      }
      void handleUpdateConfig({ activeMusicTitle: cleanTrack, activeMusicPlaying: true });
    }
    showToast(`Loaded ${file.name}.`);
  };

  const handleClearMedia = (kind: 'stageBg' | 'watermark' | 'intro' | 'outro' | 'music') => {
    setMediaAssets((prev) => {
      if (kind === 'stageBg') return { ...prev, stageBgVideoUrl: null, stageBgVideoName: null };
      if (kind === 'watermark') return { ...prev, watermarkUrl: null, watermarkName: null };
      if (kind === 'intro') return { ...prev, introVideoUrl: null, introVideoName: null };
      if (kind === 'outro') return { ...prev, outroVideoUrl: null, outroVideoName: null };
      return { ...prev, musicUrl: null, musicFileName: null };
    });
  };

  const handleToggleMusic = () => {
    const nextPlaying = !config.activeMusicPlaying;
    if (mediaAssets.musicUrl && bgmAudioRef.current) {
      if (nextPlaying) {
        bgmAudioRef.current.volume = musicVolume;
        void bgmAudioRef.current.play();
      } else {
        bgmAudioRef.current.pause();
      }
    } else if (nextPlaying) {
      audioEngine.startFallbackGroove(musicVolume);
    } else {
      audioEngine.stopFallbackGroove();
    }
    void handleUpdateConfig({ activeMusicPlaying: nextPlaying });
  };

  const handleMusicVolumeChange = (val: number) => {
    setMusicVolume(val);
    if (bgmAudioRef.current) {
      bgmAudioRef.current.volume = val;
    }
    audioEngine.setFallbackGrooveVolume(val);
  };

  // === TEAM INVITES & MASTER CREATOR OVERRIDE (Scoped to activeRoomId) ===
  const handleAddInvite = async (email: string) => {
    if (!canEditBrand || !activeUser || !activeRoomId) return;
    const usedIds = new Set(invites.map((i) => i.id));
    const slotOrder: { id: 'slot_1' | 'slot_2' | 'slot_3'; num: 1 | 2 | 3 }[] = [
      { id: 'slot_1', num: 1 },
      { id: 'slot_2', num: 2 },
      { id: 'slot_3', num: 3 },
    ];
    const free = slotOrder.find((s) => !usedIds.has(s.id));
    if (!free) return;

    const record: TeamInvite = {
      id: free.id,
      slotNumber: free.num,
      email,
      ownerUid: config.primaryOwnerUid || activeUser.uid,
      invitedByUid: activeUser.uid,
    };

    if (isDemoMode) {
      updateDemoRoomBundle(activeRoomId, (b) => ({
        ...b,
        invites: [...b.invites, record],
      }));
      showToast(`Invited ${email} to room "${activeRoomId}" (Slot #${free.num}).`);
      return;
    }

    try {
      await setDoc(doc(db, 'rooms', activeRoomId, 'teamInvites', free.id), {
        slotNumber: free.num,
        email,
        ownerUid: config.primaryOwnerUid || activeUser.uid,
        invitedByUid: activeUser.uid,
        createdAt: serverTimestamp(),
      });
      showToast(`Invited ${email} to room "${activeRoomId}".`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `rooms/${activeRoomId}/teamInvites/${free.id}`
      );
    }
  };

  const handleRemoveInvite = async (slotId: 'slot_1' | 'slot_2' | 'slot_3') => {
    if (!canEditBrand || !activeRoomId) return;
    if (isDemoMode) {
      updateDemoRoomBundle(activeRoomId, (b) => ({
        ...b,
        invites: b.invites.filter((i) => i.id !== slotId),
      }));
      return;
    }
    try {
      await deleteDoc(doc(db, 'rooms', activeRoomId, 'teamInvites', slotId));
      showToast('Removed Trusted Member invite.');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `rooms/${activeRoomId}/teamInvites/${slotId}`
      );
    }
  };

  const handleResetPrimaryOwner = async () => {
    if (!activeRoomId || !isMasterAccount) return;
    await handleResetRoomOwnerById(activeRoomId);
  };

  const handleTransferPrimaryOwner = async (newOwnerName: string) => {
    if (!activeRoomId || !isMasterAccount) return;
    await handleUpdateConfig({
      primaryOwnerUid: `assigned_${Date.now()}`,
      primaryOwnerName: newOwnerName.slice(0, FIELD_LIMITS.studioName),
    });
    showToast(`Master Override: Room "${activeRoomId}" Slot #0 assigned to ${newOwnerName}.`);
  };

  // === CHAT, PINNING, REACTIONS & CASH ALERTS (Scoped to activeRoomId) ===
  const handleSendPublicChat = async (text: string, cashAmount: 0 | CashTier = 0) => {
    if (!activeUser || !activeRoomId) return;
    const badge: ChatBadge =
      effectiveRole === 'master' || effectiveRole === 'owner'
        ? 'Host'
        : effectiveRole === 'member'
          ? 'Stage'
          : 'Viewer';

    if (isDemoMode) {
      const msg: PublicChatMessage = {
        id: `pub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        roomId: activeRoomId,
        authorUid: activeUser.uid,
        authorName: liveChatDisplayName,
        authorAvatar: liveChatAvatar,
        authorBadge: badge,
        text,
        cashAmount,
        isPublic: true,
        createdAtMs: Date.now(),
      };
      updateDemoRoomBundle(activeRoomId, (b) => ({
        ...b,
        publicChat: [...b.publicChat.slice(-79), msg],
      }));
      return;
    }

    try {
      await addDoc(collection(db, 'rooms', activeRoomId, 'publicChat'), {
        roomId: activeRoomId,
        authorUid: activeUser.uid,
        authorName: liveChatDisplayName.slice(0, 80),
        authorAvatar: liveChatAvatar.startsWith('blob:') ? '' : liveChatAvatar.slice(0, 400),
        authorBadge: badge,
        text: text.slice(0, FIELD_LIMITS.chatText),
        cashAmount,
        isPublic: true,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `rooms/${activeRoomId}/publicChat`);
    }
  };

  const handleSendPrivateChat = async (text: string) => {
    if (!activeUser || !canAccessPrivateChat || !activeRoomId) return;
    const badge: PrivateChatBadge =
      effectiveRole === 'master' ? 'Master' : effectiveRole === 'owner' ? 'Owner' : 'Stage';

    const teamEmails = Array.from(
      new Set([
        MASTER_CREATOR_EMAIL,
        activeUser.email,
        ...invites.map((i) => i.email.toLowerCase()),
      ])
    ).slice(0, 5);

    if (isDemoMode) {
      const msg: PrivateChatMessage = {
        id: `priv_${Date.now()}`,
        roomId: activeRoomId,
        authorUid: activeUser.uid,
        authorName: liveChatDisplayName,
        authorBadge: badge,
        text,
        teamEmails,
        createdAtMs: Date.now(),
      };
      updateDemoRoomBundle(activeRoomId, (b) => ({
        ...b,
        privateChat: [...b.privateChat.slice(-59), msg],
      }));
      return;
    }

    try {
      await addDoc(collection(db, 'rooms', activeRoomId, 'privateChat'), {
        roomId: activeRoomId,
        authorUid: activeUser.uid,
        authorName: liveChatDisplayName.slice(0, 80),
        authorBadge: badge,
        text: text.slice(0, FIELD_LIMITS.chatText),
        teamEmails,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `rooms/${activeRoomId}/privateChat`);
    }
  };

  const handlePinMessage = (msg: PublicChatMessage) => {
    if (!canManageStage) return;
    if (config.pinnedChatId === msg.id) {
      void handleUpdateConfig({
        pinnedChatId: '',
        pinnedChatAuthor: '',
        pinnedChatRole: '',
        pinnedChatAvatar: '',
        pinnedChatText: '',
      });
      return;
    }
    const matchedParticipant = participants.find((p) => p.uid === msg.authorUid);
    const resolvedAuthor = matchedParticipant?.displayName || msg.authorName;
    const resolvedAvatar =
      slotCameraOffConfigs[msg.authorUid]?.avatarMediaUrl || msg.authorAvatar || '';

    void handleUpdateConfig({
      pinnedChatId: msg.id,
      pinnedChatAuthor: resolvedAuthor.slice(0, 80),
      pinnedChatRole: msg.authorBadge,
      pinnedChatAvatar: resolvedAvatar.startsWith('blob:') ? '' : resolvedAvatar.slice(0, 400),
      pinnedChatText: msg.text.slice(0, FIELD_LIMITS.chatText),
    });
  };

  const handleUnpinChat = () => {
    void handleUpdateConfig({
      pinnedChatId: '',
      pinnedChatAuthor: '',
      pinnedChatRole: '',
      pinnedChatAvatar: '',
      pinnedChatText: '',
    });
  };

  const dispatchStageEvent = async (
    eventType: 'reaction' | 'cash',
    payload: string,
    amount: 0 | CashTier = 0
  ) => {
    if (!activeUser || isDemoMode || !activeRoomId) return;
    try {
      await addDoc(collection(db, 'rooms', activeRoomId, 'stageEvents'), {
        roomId: activeRoomId,
        authorUid: activeUser.uid,
        authorName: liveChatDisplayName.slice(0, 80),
        eventType,
        payload: payload.slice(0, 40),
        amount,
        isPublic: true,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `rooms/${activeRoomId}/stageEvents`);
    }
  };

  const handleTriggerReaction = (emoji: ReactionEmoji) => {
    if (!config.floatingReactionsEnabled) {
      showToast('Floating Reactions are currently turned OFF.');
      return;
    }
    spawnFloatingReaction(emoji);
    void dispatchStageEvent('reaction', emoji, 0);
  };

  const handleTriggerCashAlert = (amount: CashTier) => {
    if (!activeUser) return;
    spawnFlyingCash(liveChatDisplayName, amount);
    void handleSendPublicChat(`Sent a ₱${amount.toLocaleString()} Cash Alert!`, amount);
    void dispatchStageEvent('cash', `₱${amount.toLocaleString()}`, amount);
  };

  // === YOUTUBE DATA API v3 HANDLERS ===
  const handleConnectYouTube = async () => {
    if (!activeUser) return;
    setYtConnecting(true);
    try {
      const res = await connectYouTubeChannelOAuth(isDemoMode, liveChatDisplayName);
      setYtSession((prev) => ({
        ...prev,
        connected: true,
        channelName: res.channelName,
        channelId: res.channelId,
        isDemo: res.isDemo,
      }));
      if (canEditBrand) {
        void handleUpdateConfig({ youtubeChannelName: res.channelName });
      }
      showToast(`Connected YouTube Channel: ${res.channelName}`);
      setYtModalOpen(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'YouTube OAuth failed.';
      setYtSession((prev) => ({
        ...prev,
        connected: true,
        channelName: `${liveChatDisplayName} (Demo Fallback)`,
        channelId: 'UC_DEMO_FALLBACK',
        isDemo: true,
      }));
      showToast(`${msg} Opened Demo YouTube Live setup.`, 'err');
      setYtModalOpen(true);
    } finally {
      setYtConnecting(false);
    }
  };

  const handleCreateAndBindYouTube = async (params: {
    title: string;
    description: string;
    privacy: YouTubePrivacy;
  }) => {
    const bound = await createAndBindYouTubeBroadcast({
      ...params,
      channelName: ytSession.channelName || `${liveChatDisplayName} Live`,
      channelId: ytSession.channelId || 'UC_DEMO',
      isDemo: ytSession.isDemo || isDemoMode,
    });
    setYtSession(bound);
    if (canEditBrand || canManageStage) {
      void handleUpdateConfig({
        isLive: true,
        youtubeChannelName: bound.channelName,
        youtubeBroadcastId: bound.broadcastId,
        youtubeBroadcastTitle: bound.broadcastTitle,
        youtubePrivacy: bound.privacy,
      });
    }
    showToast(`Live Broadcast bound on ${bound.channelName}!`);
  };

  const handleEndBroadcast = () => {
    setYtSession((prev) => ({
      ...prev,
      broadcastId: '',
      streamId: '',
      watchUrl: '',
    }));
    void handleUpdateConfig({ isLive: false, youtubeBroadcastId: '' });
    setYtModalOpen(false);
    showToast('Broadcast ended. Studio returned to Standby.');
  };

  const openControlsTo = (targetTab: 'brand' | 'media' | 'team') => {
    setDrawerInitialTab(targetTab);
    setControlsDrawerOpen(true);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen studio-shell flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-rose-500" />
          <span>Initializing LORSTREAM PRO STUDIO...</span>
        </div>
      </div>
    );
  }

  if (!activeUser) {
    return (
      <EntryGate
        studioName={config.studioName}
        onGoogleSignIn={handleGoogleSignIn}
        onDemoLogin={handleDemoLogin}
        authError={authError}
        isSigningIn={isSigningIn}
      />
    );
  }

  // Post-Sign-In Isolated Room Selector / Master Creator Lobby (when no ?room= is active)
  if (!activeRoomId) {
    return (
      <RoomLobby
        user={activeUser}
        isMaster={isMasterAccount}
        isDemoMode={isDemoMode}
        activeRooms={activeRooms}
        onEnterRoom={handleEnterRoom}
        onCreateMasterRoom={handleCreateMasterRoom}
        onResetRoomOwner={handleResetRoomOwnerById}
        onDeleteRoom={handleDeleteRoomById}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  return (
    <div className="studio-shell min-h-screen lg:h-screen flex flex-col lg:overflow-hidden">
      {/* Hidden BGM Audio Element */}
      <audio ref={bgmAudioRef} loop />

      {/* Sleek Compact Top Header Bar */}
      <header className="h-12 px-3 studio-surface border-b flex items-center justify-between gap-3 shrink-0 z-30">
        {/* Zone 1: Brand + Room Slug Pill + Producer Drawer Triggers */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-md bg-[var(--studio-accent)] text-white flex items-center justify-center shrink-0">
            <Radio className="w-4 h-4" />
          </div>
          <span className="font-display text-sm sm:text-base font-bold tracking-tight text-white whitespace-nowrap truncate max-w-[170px] sm:max-w-none">
            {config.studioName}
          </span>

          {/* Active Isolated Room Slug + Copy Link / Room Switcher Trigger */}
          <div className="hidden sm:flex items-center rounded-md studio-surface-elevated border overflow-hidden shrink-0">
            <button
              type="button"
              onClick={handleOpenRoomLobby}
              title={
                isMasterAccount
                  ? 'Open Master Room Switcher / Lobby'
                  : 'Switch or Create Isolated Studio Room'
              }
              className="h-7 px-2 text-[11px] font-mono-tabular text-sky-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <Layers className="w-3 h-3" />
              <span>?room={activeRoomId}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(buildRoomShareUrl(activeRoomId));
                setCopiedHeaderRoom(true);
                window.setTimeout(() => setCopiedHeaderRoom(false), 1600);
              }}
              title="Copy direct room invite URL"
              className="h-7 px-1.5 border-l border-[var(--studio-border)] text-slate-400 hover:text-white cursor-pointer"
            >
              {copiedHeaderRoom ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>

          {canManageStage && (
            <div className="flex items-center gap-1 ml-1 pl-2 border-l border-[var(--studio-border)]">
              <button
                type="button"
                onClick={() => openControlsTo(canEditBrand ? 'brand' : 'media')}
                className={`h-8 px-2.5 rounded-md text-xs font-semibold border flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  controlsDrawerOpen
                    ? 'bg-[var(--studio-accent)] border-transparent text-white'
                    : 'studio-surface-elevated text-slate-200 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Controls</span>
              </button>
              {canEditBrand && (
                <button
                  type="button"
                  onClick={() => openControlsTo('brand')}
                  className="hidden xl:flex h-8 px-2.5 rounded-md studio-surface-elevated border text-xs font-medium text-slate-300 hover:text-white items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Type className="w-3.5 h-3.5 text-sky-400" />
                  <span>Banners</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openControlsTo('media')}
                className="hidden xl:flex h-8 px-2.5 rounded-md studio-surface-elevated border text-xs font-medium text-slate-300 hover:text-white items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <AudioLines className="w-3.5 h-3.5 text-rose-400" />
                <span>Deck</span>
              </button>
              <button
                type="button"
                onClick={() => openControlsTo('team')}
                className="hidden xl:flex h-8 px-2.5 rounded-md studio-surface-elevated border text-xs font-medium text-slate-300 hover:text-white items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-amber-400" />
                <span>{isMasterAccount ? 'Rooms & Team' : 'Team'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Zone 2: Active Channel Name & Mode */}
        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400 whitespace-nowrap">
          <span className="text-slate-200 font-semibold max-w-[130px] truncate">
            {liveChatDisplayName}
          </span>
          <span aria-hidden="true">·</span>
          {isDemoMode ? (
            <select
              aria-label="Switch Demo Role"
              value={demoRole}
              onChange={(e) => handleDemoRoleSwitch(e.target.value as UserRole)}
              className="h-7 px-2 rounded studio-surface-elevated border text-xs text-amber-300 font-medium cursor-pointer"
            >
              <option value="master">Demo: Master Creator</option>
              <option value="owner">Demo: Primary Owner</option>
              <option value="member">Demo: Trusted Member</option>
              <option value="viewer">Demo: Viewer</option>
            </select>
          ) : (
            <span className="text-emerald-400 font-medium">Firebase Cloud</span>
          )}
        </div>

        {/* Zone 3: 1-Click Direct YouTube Channel Connection & Exit */}
        <div className="flex items-center gap-1.5 shrink-0">
          {canManageStage &&
            (ytSession.connected ? (
              <button
                type="button"
                onClick={() => setYtModalOpen(true)}
                className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Tv className="w-3.5 h-3.5 shrink-0" />
                <span className="max-w-[130px] truncate">
                  {config.isLive ? 'Live on YouTube' : ytSession.channelName}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={ytConnecting}
                onClick={() => void handleConnectYouTube()}
                className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {ytConnecting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Tv className="w-3.5 h-3.5" />
                )}
                <span>Connect YouTube</span>
              </button>
            ))}

          <button
            type="button"
            onClick={() => void handleSignOut()}
            title="Exit Studio"
            className="h-8 px-2.5 rounded-lg studio-surface-elevated border text-slate-300 hover:text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </header>

      {/* Main Widescreen Workspace: Main 16:9 Stage + Sleek 300px Right Chat Sidebar */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row relative">
        {/* Slide-Over Left Producer Controls Drawer */}
        {canManageStage && controlsDrawerOpen && (
          <>
            <div
              onClick={() => setControlsDrawerOpen(false)}
              className="fixed inset-0 top-12 z-40 bg-black/50 backdrop-blur-[1px]"
              aria-hidden="true"
            />
            <div className="fixed inset-y-0 top-12 left-0 z-50 w-[305px] max-w-[90vw] shadow-2xl">
              <ProducerSidebar
                key={`${drawerInitialTab}_${activeRoomId}`}
                initialTab={drawerInitialTab}
                role={effectiveRole}
                roomId={activeRoomId}
                activeRooms={activeRooms}
                config={config}
                invites={invites}
                mediaAssets={mediaAssets}
                musicVolume={musicVolume}
                activeBumper={activeBumper}
                savedBanners={savedBanners}
                activeBannerId={activeBannerId}
                customSfxList={customSfxList}
                playingSfxId={playingSfxId}
                onCloseDrawer={() => setControlsDrawerOpen(false)}
                onUpdateConfig={handleUpdateConfig}
                onUploadMedia={handleUploadMedia}
                onClearMedia={handleClearMedia}
                onPlayBumper={(kind) => setActiveBumper(kind)}
                onStopBumper={() => setActiveBumper(null)}
                onToggleMusic={handleToggleMusic}
                onMusicVolumeChange={handleMusicVolumeChange}
                onAddBanner={handleAddBanner}
                onUpdateBanner={handleUpdateBanner}
                onDeleteBanner={handleDeleteBanner}
                onToggleShowBanner={handleToggleShowBanner}
                onUploadCustomSfx={handleUploadCustomSfx}
                onPlayCustomSfx={handlePlayCustomSfx}
                onDeleteCustomSfx={handleDeleteCustomSfx}
                onAddInvite={handleAddInvite}
                onRemoveInvite={handleRemoveInvite}
                onResetPrimaryOwner={handleResetPrimaryOwner}
                onTransferPrimaryOwner={handleTransferPrimaryOwner}
                onSwitchRoom={(nextId) => {
                  handleEnterRoom(nextId);
                  setControlsDrawerOpen(false);
                }}
                onCreateMasterRoom={handleCreateMasterRoom}
                onDeleteRoom={handleDeleteRoomById}
                onOpenRoomLobby={handleOpenRoomLobby}
                onExportSingleFileHtml={() => {
                  downloadStandaloneStudioHtml(config);
                  showToast('Downloaded standalone lorstream-pro-studio.html.');
                }}
              />
            </div>
          </>
        )}

        {/* Maximized Widescreen 16:9 Stage Column */}
        <main className="flex-1 min-w-0 overflow-y-auto studio-scroll p-2 space-y-2">
          <BroadcastStage
            config={config}
            currentUid={activeUser.uid}
            stageParticipants={stageParticipants}
            canManageStage={canManageStage}
            vdoEmbedMode={vdoEmbedMode}
            localCameraStream={localCameraStream}
            localScreenStream={localScreenStream}
            screenShareOnStage={screenShareOnStage}
            screenSourceLabel={screenSourceLabel}
            onRemoveScreenFromStage={handleRemoveScreenFromStage}
            voiceLevels={voiceLevels}
            mediaAssets={mediaAssets}
            slotCameraOffConfigs={slotCameraOffConfigs}
            onUpdateSlotCameraOff={handleUpdateSlotCameraOff}
            onUploadSlotCameraOffMedia={handleUploadSlotCameraOffMedia}
            onRenameParticipant={(p, name) => void handleRenameParticipant(p, name)}
            onCamScaleChange={(scale) => void handleUpdateConfig({ camScale: scale })}
            activeBumper={activeBumper}
            onStopBumper={() => setActiveBumper(null)}
            floatingReactions={floatingReactions}
            flyingCashAlerts={flyingCashAlerts}
            onMuteParticipant={(p) => void handleMuteParticipant(p)}
            onLowerParticipant={(p) => void handleLowerParticipant(p)}
            onUnpinChat={handleUnpinChat}
            liveElapsedSeconds={liveElapsedSeconds}
          />

          <BackstageDock
            currentParticipant={currentParticipant}
            backstageParticipants={backstageParticipants}
            stageCount={stageParticipants.length}
            canManageStage={canManageStage}
            vdoEmbedMode={vdoEmbedMode}
            localScreenStream={localScreenStream}
            demoScreenShareStaged={demoScreenShareStaged}
            screenShareOnStage={screenShareOnStage}
            screenSourceLabel={screenSourceLabel}
            isDemoMode={isDemoMode}
            stageLayout={config.stageLayout || 'grid'}
            camScale={config.camScale ?? 100}
            onLayoutChange={(layout: StageLayoutMode) =>
              void handleUpdateConfig({ stageLayout: layout })
            }
            onCamScaleChange={(scale) => void handleUpdateConfig({ camScale: scale })}
            onToggleCam={() => void handleToggleCam()}
            onToggleMic={() => void handleToggleMic()}
            onStartScreenShare={() => void handleStartScreenShare()}
            onAddScreenToStage={handleAddScreenToStage}
            onRemoveScreenFromStage={handleRemoveScreenFromStage}
            onStopScreenShare={handleStopScreenShare}
            onToggleVdoMode={() => setVdoEmbedMode((v) => !v)}
            onJoinBackstage={() => void handleJoinBackstage()}
            onAcceptToStage={(guest) => void handleAcceptToStage(guest)}
            onToggleGuestDemoCam={handleToggleGuestDemoCam}
            onAddDemoGuest={handleAddDemoGuest}
          />
        </main>

        {/* Sleek 300px Right Interactive Live Chat & Alerts Sidebar */}
        <div className="w-full lg:w-[300px] lg:shrink-0 h-[440px] lg:h-full">
          <ChatPanel
            canAccessPrivateChat={canAccessPrivateChat}
            canPinChat={canManageStage}
            pinnedChatId={config.pinnedChatId}
            publicMessages={publicChat}
            privateMessages={privateChat}
            onSendPublic={(text) => handleSendPublicChat(text, 0)}
            onSendPrivate={handleSendPrivateChat}
            onPinMessage={handlePinMessage}
            onTriggerReaction={handleTriggerReaction}
            onTriggerCashAlert={handleTriggerCashAlert}
          />
        </div>
      </div>

      {/* YouTube Data API v3 Go Live Setup Modal */}
      <YouTubeLiveModal
        open={ytModalOpen}
        studioName={config.studioName}
        session={ytSession}
        onClose={() => setYtModalOpen(false)}
        onCreateAndBind={handleCreateAndBindYouTube}
        onEndBroadcast={handleEndBroadcast}
      />

      {/* Non-intrusive Studio Notification Toast */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg studio-surface border shadow-2xl flex items-center gap-2 text-xs font-medium text-white max-w-md">
          {toast.kind === 'err' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
