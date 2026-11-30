import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { YouTubeLiveSession, YouTubePrivacy } from '../types/studio';

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== 'remixed-project-id'
);

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Strictly in-memory OAuth access token cache for YouTube Data API v3 (never localStorage/sessionStorage)
let cachedYouTubeAccessToken: string | null = null;

onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedYouTubeAccessToken = null;
  }
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function signInWithGoogleStudio(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutStudio(): Promise<void> {
  cachedYouTubeAccessToken = null;
  await signOut(auth);
}

export async function connectYouTubeChannelOAuth(
  isDemoMode: boolean,
  fallbackName: string
): Promise<{ channelName: string; channelId: string; isDemo: boolean }> {
  if (isDemoMode || !isFirebaseConfigured) {
    return {
      channelName: `${fallbackName} Live TV`,
      channelId: 'UC_DEMO_LORSTREAM_PRO',
      isDemo: true,
    };
  }

  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/youtube.force-ssl');
  provider.setCustomParameters({ prompt: 'consent' });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;

  if (!accessToken) {
    throw new Error('Google OAuth did not return a YouTube access token.');
  }

  cachedYouTubeAccessToken = accessToken;

  const channelRes = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!channelRes.ok) {
    const errBody = await channelRes.json().catch(() => ({}));
    const detail = errBody?.error?.message || `HTTP ${channelRes.status}`;
    throw new Error(
      `YouTube Data API v3 rejected channel lookup (${detail}). Ensure YouTube Data API v3 is enabled in Google Cloud Console, or switch to Demo YouTube Mode.`
    );
  }

  const channelData = await channelRes.json();
  const channel = channelData?.items?.[0];
  if (!channel) {
    throw new Error('No YouTube channel found on this Google account.');
  }

  return {
    channelName: channel.snippet?.title || 'Connected YouTube Channel',
    channelId: channel.id || 'UC_CONNECTED',
    isDemo: false,
  };
}

export async function createAndBindYouTubeBroadcast(params: {
  title: string;
  description: string;
  privacy: YouTubePrivacy;
  channelName: string;
  channelId: string;
  isDemo: boolean;
}): Promise<YouTubeLiveSession> {
  const { title, description, privacy, channelName, channelId, isDemo } = params;

  if (isDemo || !cachedYouTubeAccessToken) {
    const simulatedId = `yt_demo_${Math.random().toString(36).slice(2, 10)}`;
    return {
      connected: true,
      channelName,
      channelId,
      isDemo: true,
      broadcastId: simulatedId,
      streamId: `st_${simulatedId}`,
      broadcastTitle: title,
      privacy,
      watchUrl: `https://youtube.com/live/${simulatedId}`,
      ingestionAddress: 'rtmp://a.rtmp.youtube.com/live2 (Auto-Bound in Demo)',
    };
  }

  const headers = {
    Authorization: `Bearer ${cachedYouTubeAccessToken}`,
    'Content-Type': 'application/json',
  };

  // Step 1: liveStreams.insert
  const streamRes = await fetch(
    'https://www.googleapis.com/youtube/v3/liveStreams?part=snippet,cdn',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        snippet: {
          title: `${title} — Stream`,
          description: description || 'Created by LORSTREAM PRO STUDIO',
        },
        cdn: {
          frameRate: '30fps',
          ingestionType: 'rtmp',
          resolution: '1080p',
        },
      }),
    }
  );

  if (!streamRes.ok) {
    const err = await streamRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Failed to create YouTube Live Stream.');
  }
  const streamJson = await streamRes.json();
  const streamId: string = streamJson.id;
  const ingestionAddress: string =
    streamJson?.cdn?.ingestionInfo?.ingestionAddress || 'rtmp://a.rtmp.youtube.com/live2';

  // Step 2: liveBroadcasts.insert
  const broadcastRes = await fetch(
    'https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet,status,contentDetails',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        snippet: {
          title,
          description: description || 'Live broadcast powered by LORSTREAM PRO STUDIO',
          scheduledStartTime: new Date(Date.now() + 10000).toISOString(),
        },
        status: {
          privacyStatus: privacy,
          selfDeclaredMadeForKids: false,
        },
        contentDetails: {
          enableAutoStart: true,
          enableAutoStop: true,
        },
      }),
    }
  );

  if (!broadcastRes.ok) {
    const err = await broadcastRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Failed to create YouTube Live Broadcast.');
  }
  const broadcastJson = await broadcastRes.json();
  const broadcastId: string = broadcastJson.id;
  const liveChatId: string = broadcastJson?.snippet?.liveChatId || '';

  // Step 3: liveBroadcasts.bind
  const bindRes = await fetch(
    `https://www.googleapis.com/youtube/v3/liveBroadcasts/bind?id=${encodeURIComponent(
      broadcastId
    )}&part=id,contentDetails&streamId=${encodeURIComponent(streamId)}`,
    {
      method: 'POST',
      headers,
    }
  );

  if (!bindRes.ok) {
    const err = await bindRes.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Failed to bind YouTube Live Broadcast to Live Stream.');
  }

  return {
    connected: true,
    channelName,
    channelId,
    isDemo: false,
    broadcastId,
    streamId,
    liveChatId,
    broadcastTitle: title,
    privacy,
    watchUrl: `https://www.youtube.com/watch?v=${broadcastId}`,
    ingestionAddress,
  };
}

export interface IncomingYouTubeChatItem {
  id: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  isSuperChat: boolean;
  isSuperSticker: boolean;
}

export async function fetchYouTubeLiveChatMessages(
  liveChatId: string,
  pageToken?: string
): Promise<{
  items: IncomingYouTubeChatItem[];
  nextPageToken?: string;
  pollingIntervalMillis: number;
}> {
  if (!cachedYouTubeAccessToken || !liveChatId) {
    return { items: [], pollingIntervalMillis: 8000 };
  }

  const url = new URL('https://www.googleapis.com/youtube/v3/liveChat/messages');
  url.searchParams.set('liveChatId', liveChatId);
  url.searchParams.set('part', 'snippet,authorDetails');
  if (pageToken) {
    url.searchParams.set('pageToken', pageToken);
  }

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${cachedYouTubeAccessToken}` },
  });

  if (!res.ok) {
    return { items: [], nextPageToken: pageToken, pollingIntervalMillis: 10000 };
  }

  const data = await res.json();
  const rawItems = Array.isArray(data?.items) ? data.items : [];
  const items: IncomingYouTubeChatItem[] = rawItems
    .map((item: Record<string, unknown>) => {
      const snippet = (item.snippet || {}) as Record<string, unknown>;
      const author = (item.authorDetails || {}) as Record<string, unknown>;
      const type = String(snippet.type || '');
      const isSuperChat = type === 'superChatEvent' || Boolean(snippet.superChatDetails);
      const isSuperSticker = type === 'superStickerEvent' || Boolean(snippet.superStickerDetails);
      const displayMessage = String(snippet.displayMessage || '').trim();
      const superDetails = (snippet.superChatDetails || snippet.superStickerDetails || {}) as Record<
        string,
        unknown
      >;
      const amountDisplay = String(superDetails.amountDisplayString || '').trim();
      const fallbackText = isSuperSticker
        ? `Sent a Super Sticker${amountDisplay ? ` (${amountDisplay})` : ''}! 💸`
        : isSuperChat
          ? `Sent a Super Chat${amountDisplay ? ` (${amountDisplay})` : ''}! 💸`
          : '';
      return {
        id: String(item.id || ''),
        authorName: String(author.displayName || 'YouTube Viewer').slice(0, 80),
        authorAvatar: String(author.profileImageUrl || '').slice(0, 400),
        text: (displayMessage || fallbackText).slice(0, 500),
        isSuperChat,
        isSuperSticker,
      };
    })
    .filter((m: IncomingYouTubeChatItem) => Boolean(m.id && m.text));

  return {
    items,
    nextPageToken: typeof data?.nextPageToken === 'string' ? data.nextPageToken : undefined,
    pollingIntervalMillis: Math.max(5000, Number(data?.pollingIntervalMillis) || 6000),
  };
}
