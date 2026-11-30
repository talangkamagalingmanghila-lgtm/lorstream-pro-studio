import React, { useState } from 'react';
import { X, Tv, Radio, ExternalLink, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import {
  FIELD_LIMITS,
  type YouTubeLiveSession,
  type YouTubePrivacy,
} from '../types/studio';

interface YouTubeLiveModalProps {
  open: boolean;
  studioName: string;
  session: YouTubeLiveSession;
  onClose: () => void;
  onCreateAndBind: (params: {
    title: string;
    description: string;
    privacy: YouTubePrivacy;
  }) => Promise<void>;
  onEndBroadcast: () => void;
}

export const YouTubeLiveModal: React.FC<YouTubeLiveModalProps> = ({
  open,
  studioName,
  session,
  onClose,
  onCreateAndBind,
  onEndBroadcast,
}) => {
  const [title, setTitle] = useState(
    session.broadcastTitle || `${studioName} — Live Broadcast`
  );
  const [description, setDescription] = useState(
    `Streaming live with multi-guest WebRTC stage from ${studioName}.`
  );
  const [privacy, setPrivacy] = useState<YouTubePrivacy>(session.privacy || 'public');
  const [confirmStep, setConfirmStep] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleConfirmCreate = async () => {
    const cleanedTitle = title.trim().slice(0, FIELD_LIMITS.youtubeTitle);
    if (!cleanedTitle) {
      setErrorMsg('Please enter a stream title.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await onCreateAndBind({
        title: cleanedTitle,
        description: description.trim(),
        privacy,
      });
      setConfirmStep(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create YouTube broadcast.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="yt-modal-title"
    >
      <div className="w-full max-w-lg studio-surface border rounded-xl overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-[var(--studio-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Tv className="w-5 h-5 text-rose-500" />
            <h2 id="yt-modal-title" className="font-display text-lg font-bold text-white">
              YouTube Go Live Setup
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Connected Channel Status */}
          <div className="p-3 rounded-lg studio-surface-elevated border flex items-center justify-between gap-3 text-xs">
            <div>
              <div className="text-slate-400">Connected YouTube Channel</div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {session.channelName || 'Not Connected'}
              </div>
            </div>
            <span className="text-emerald-400 font-semibold flex items-center gap-1 shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              <span>{session.isDemo ? 'Demo OAuth Ready' : 'OAuth 2.0 Linked'}</span>
            </span>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {session.broadcastId ? (
            <div className="space-y-3">
              <div className="p-4 rounded-lg bg-emerald-950/40 border border-emerald-500/40 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                  <Radio className="w-4 h-4" />
                  <span>Broadcast Created &amp; Stream Bound</span>
                </div>
                <div className="text-slate-200">
                  <span className="text-slate-400">Title:</span> {session.broadcastTitle}
                </div>
                <div className="text-slate-200">
                  <span className="text-slate-400">Privacy:</span>{' '}
                  <span className="capitalize">{session.privacy}</span>
                </div>
                <div className="font-mono-tabular text-[11px] text-slate-300 break-all">
                  Broadcast ID: {session.broadcastId}
                </div>
                <div className="font-mono-tabular text-[11px] text-slate-300 break-all">
                  Ingestion: {session.ingestionAddress}
                </div>
                {session.watchUrl && (
                  <a
                    href={session.watchUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sky-400 hover:text-sky-300 font-semibold pt-1"
                  >
                    <span>Open YouTube Watch Page</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onEndBroadcast}
                  className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                >
                  End Live Broadcast
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-4 rounded-lg studio-surface-elevated border text-xs font-semibold text-slate-200 hover:text-white cursor-pointer"
                >
                  Return to Studio
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="yt-title" className="block text-xs font-semibold text-slate-300">
                    Stream Title
                  </label>
                  <input
                    id="yt-title"
                    type="text"
                    maxLength={FIELD_LIMITS.youtubeTitle}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter live stream title"
                    className="w-full h-9 px-3 rounded-lg studio-surface-elevated border text-sm text-white focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="yt-desc" className="block text-xs font-semibold text-slate-300">
                    Description
                  </label>
                  <textarea
                    id="yt-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe your broadcast..."
                    className="w-full p-2.5 rounded-lg studio-surface-elevated border text-xs text-white focus:outline-none focus:border-rose-500 resize-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-slate-300">Privacy</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['public', 'unlisted'] as YouTubePrivacy[]).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setPrivacy(opt)}
                        className={`h-9 rounded-lg border text-xs font-semibold capitalize cursor-pointer ${
                          privacy === opt
                            ? 'bg-rose-600/20 border-rose-500 text-white'
                            : 'studio-surface-elevated text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {confirmStep ? (
                <div className="p-3.5 rounded-lg bg-amber-950/40 border border-amber-500/40 space-y-3">
                  <p className="text-xs text-amber-100 leading-relaxed">
                    Confirm creating a <strong className="capitalize">{privacy}</strong> YouTube
                    Live Broadcast titled <strong>“{title.trim()}”</strong> on{' '}
                    <strong>{session.channelName}</strong> and binding a live ingestion stream via
                    YouTube Data API v3?
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setConfirmStep(false)}
                      className="h-8 px-3 rounded-lg studio-surface-elevated border text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleConfirmCreate()}
                      className="h-8 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{submitting ? 'Binding Stream...' : 'Confirm & Go Live'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-9 px-4 rounded-lg studio-surface-elevated border text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmStep(true)}
                    className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Create &amp; Bind Live Stream
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
