import React, { useEffect, useRef, useState } from 'react';
import { Send, Pin, Lock, Shield, Radio } from 'lucide-react';
import {
  CASH_ALERT_META,
  FIELD_LIMITS,
  type CashTier,
  type PrivateChatMessage,
  type PublicChatMessage,
  type ReactionEmoji,
} from '../types/studio';

interface ChatPanelProps {
  canAccessPrivateChat: boolean;
  canPinChat: boolean;
  pinnedChatId: string;
  publicMessages: PublicChatMessage[];
  privateMessages: PrivateChatMessage[];
  onSendPublic: (text: string) => Promise<void>;
  onSendPrivate: (text: string) => Promise<void>;
  onPinMessage: (msg: PublicChatMessage) => void;
  onTriggerReaction: (emoji: ReactionEmoji) => void;
  onTriggerCashAlert: (amount: CashTier) => void;
}

const REACTIONS: ReactionEmoji[] = ['❤️', '🔥', '👏', '🎵'];
const CASH_TIERS: CashTier[] = [50, 100, 500, 1000];

export const ChatPanel: React.FC<ChatPanelProps> = ({
  canAccessPrivateChat,
  canPinChat,
  pinnedChatId,
  publicMessages,
  privateMessages,
  onSendPublic,
  onSendPrivate,
  onPinMessage,
  onTriggerReaction,
  onTriggerCashAlert,
}) => {
  const [activeTab, setActiveTab] = useState<'public' | 'private'>('public');
  const [draft, setDraft] = useState('');
  const [bouncingKey, setBouncingKey] = useState<string | null>(null);
  const [rippleCounter, setRippleCounter] = useState<Record<string, number>>({});
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!canAccessPrivateChat && activeTab === 'private') {
      setActiveTab('public');
    }
  }, [canAccessPrivateChat, activeTab]);

  // Smooth auto-scroll to newest message
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTo({
        top: listRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [publicMessages.length, privateMessages.length, activeTab]);

  const triggerTactile = (key: string) => {
    setBouncingKey(key);
    setRippleCounter((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }));
    window.setTimeout(() => {
      setBouncingKey((curr) => (curr === key ? null : curr));
    }, 340);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim().slice(0, FIELD_LIMITS.chatText);
    if (!cleaned) return;
    setDraft('');
    if (activeTab === 'public') {
      await onSendPublic(cleaned);
    } else if (canAccessPrivateChat) {
      await onSendPrivate(cleaned);
    }
  };

  return (
    <aside className="studio-surface border-l flex flex-col min-h-0 h-full overflow-hidden">
      {/* Dual Chat Tabs with Live Pulsing Green Dot Indicator */}
      <div className="grid grid-cols-2 border-b border-[var(--studio-border)] shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('public')}
          className={`h-11 px-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'public'
              ? 'border-[var(--studio-accent)] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
          </span>
          <span>Public Live Chat</span>
        </button>

        <button
          type="button"
          disabled={!canAccessPrivateChat}
          onClick={() => canAccessPrivateChat && setActiveTab('private')}
          className={`h-11 px-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'private'
              ? 'border-[var(--studio-accent)] text-white'
              : canAccessPrivateChat
                ? 'border-transparent text-slate-400 hover:text-slate-200 cursor-pointer'
                : 'border-transparent text-slate-600 cursor-not-allowed'
          }`}
        >
          {canAccessPrivateChat ? (
            <Shield className="w-3.5 h-3.5 shrink-0 text-amber-400" />
          ) : (
            <Lock className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>Host / Co-Host</span>
        </button>
      </div>

      {/* Contextual Hint */}
      <div className="px-3 py-1.5 border-b border-[var(--studio-border)] text-[11px] text-slate-400 shrink-0">
        {activeTab === 'public'
          ? canPinChat
            ? 'Click any message to pin it LIVE ON SCREEN.'
            : 'Send live messages, reactions, or ₱50–₱1,000 alerts.'
          : 'Private backstage chat for host & co-hosts.'}
      </div>

      {/* Smooth-Scrolling Animated Chat Feed */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto studio-scroll p-2.5 space-y-2 scroll-smooth"
      >
        {activeTab === 'public' ? (
          publicMessages.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              No public messages yet. Send the first message below.
            </div>
          ) : (
            publicMessages.map((msg) => {
              const isPinned = pinnedChatId === msg.id;
              const isCash = msg.cashAmount > 0;
              const cashMeta = isCash ? CASH_ALERT_META[msg.cashAmount as CashTier] : null;

              return (
                <div
                  key={msg.id}
                  onClick={() => canPinChat && onPinMessage(msg)}
                  role={canPinChat ? 'button' : undefined}
                  tabIndex={canPinChat ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (canPinChat && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onPinMessage(msg);
                    }
                  }}
                  className={`group animate-chat-enter relative p-2.5 rounded-xl border transition-all duration-200 ${
                    canPinChat ? 'cursor-pointer hover:translate-x-1' : ''
                  } ${
                    isPinned
                      ? 'animate-pinned-card bg-gradient-to-br from-rose-950/75 via-slate-900/85 to-sky-950/60 border-[var(--studio-accent)] backdrop-blur-md'
                      : isCash && cashMeta
                        ? `${cashMeta.bg} ${cashMeta.border} text-white shadow-lg`
                        : 'bg-white/[0.04] backdrop-blur-md border-white/10 hover:border-[var(--studio-ring)]/70 hover:bg-white/[0.07] hover:shadow-[0_0_16px_rgba(56,189,248,0.18)]'
                  }`}
                >
                  {/* Active Pin Glowing Badge */}
                  {isPinned && (
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600/90 text-[10px] font-bold tracking-wider text-white shadow-[0_0_12px_rgba(225,29,72,0.75)]">
                        <Radio className="w-3 h-3 animate-pulse" />
                        <span>LIVE ON SCREEN</span>
                      </span>
                      <span className="text-[10px] text-sky-300 font-medium">Click to hide</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0 text-xs">
                      <span
                        className={`font-semibold truncate ${
                          isCash ? 'text-white' : 'text-slate-100'
                        }`}
                      >
                        {msg.authorName}
                      </span>
                      <span aria-hidden="true" className="opacity-45">
                        ·
                      </span>
                      <span
                        className={`text-[10px] font-semibold shrink-0 ${
                          isCash
                            ? 'text-white/95 font-mono-tabular'
                            : msg.authorBadge === 'Host'
                              ? 'text-rose-400'
                              : msg.authorBadge === 'Stage'
                                ? 'text-sky-400'
                                : 'text-slate-400'
                        }`}
                      >
                        {isCash && cashMeta ? cashMeta.label : msg.authorBadge}
                      </span>
                    </div>

                    {canPinChat && (
                      <Pin
                        className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                          isPinned
                            ? 'text-rose-400 rotate-45 scale-110'
                            : 'text-slate-400 opacity-50 group-hover:opacity-100 group-hover:text-sky-400 group-hover:-rotate-12 group-hover:scale-110'
                        }`}
                      />
                    )}
                  </div>
                  <p
                    className={`text-xs leading-relaxed break-words ${
                      isCash ? 'text-white font-medium' : 'text-slate-200'
                    }`}
                  >
                    {msg.text}
                  </p>
                </div>
              );
            })
          )
        ) : privateMessages.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-500">
            No backstage messages yet. Coordinate stage cues privately here.
          </div>
        ) : (
          privateMessages.map((msg) => (
            <div
              key={msg.id}
              className="animate-chat-enter p-2.5 rounded-xl bg-white/[0.04] backdrop-blur-md border border-amber-500/25 hover:border-amber-400/60 hover:translate-x-1 transition-all duration-200"
            >
              <div className="flex items-center gap-1.5 text-xs mb-1">
                <span className="font-semibold text-white truncate">{msg.authorName}</span>
                <span aria-hidden="true" className="text-slate-500">
                  ·
                </span>
                <span className="text-[10px] font-semibold text-amber-400">{msg.authorBadge}</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed break-words">{msg.text}</p>
            </div>
          ))
        )}
      </div>

      {/* Viewer Reactions + Flying Cash Alerts + Composer */}
      <div className="p-2.5 border-t border-[var(--studio-border)] space-y-2 shrink-0">
        {/* Live Floating Reactions with Tactile Bounce + Ripple */}
        <div className="grid grid-cols-4 gap-1.5">
          {REACTIONS.map((emoji) => {
            const key = `react_${emoji}`;
            const ripId = rippleCounter[key] || 0;
            return (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  triggerTactile(key);
                  onTriggerReaction(emoji);
                }}
                aria-label={`Send ${emoji} reaction`}
                className={`relative overflow-hidden h-8 rounded-lg bg-white/[0.05] border border-white/10 hover:border-sky-400/60 hover:bg-white/[0.09] transition-colors text-base flex items-center justify-center cursor-pointer ${
                  bouncingKey === key ? 'animate-tactile-pop' : ''
                }`}
              >
                {ripId > 0 && (
                  <span
                    key={ripId}
                    className="animate-ripple-burst absolute inset-0 rounded-full bg-white/25"
                  />
                )}
                <span className="relative z-10">{emoji}</span>
              </button>
            );
          })}
        </div>

        {/* Flying Cash Alerts (₱50, ₱100, ₱500, ₱1,000) with Tactile Bounce + Ripple */}
        <div className="grid grid-cols-4 gap-1.5">
          {CASH_TIERS.map((tier) => {
            const meta = CASH_ALERT_META[tier];
            const key = `cash_${tier}`;
            const ripId = rippleCounter[key] || 0;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => {
                  triggerTactile(key);
                  onTriggerCashAlert(tier);
                }}
                className={`relative overflow-hidden h-8 rounded-lg ${meta.bg} hover:brightness-110 transition-all text-white font-mono-tabular text-[11px] font-bold cursor-pointer ${
                  bouncingKey === key ? 'animate-tactile-pop' : ''
                }`}
              >
                {ripId > 0 && (
                  <span
                    key={ripId}
                    className="animate-ripple-burst absolute inset-0 rounded-full bg-white/35"
                  />
                )}
                <span className="relative z-10">{meta.label}</span>
              </button>
            );
          })}
        </div>

        {/* Message Input */}
        <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-1.5">
          <input
            type="text"
            maxLength={FIELD_LIMITS.chatText}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              activeTab === 'public' ? 'Write a live message...' : 'Message host & co-hosts...'
            }
            className="flex-1 min-w-0 h-9 px-2.5 rounded-lg studio-surface-elevated border text-xs text-white focus:outline-none focus:border-rose-500"
          />
          <button
            type="submit"
            aria-label="Send message"
            className="h-9 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </aside>
  );
};
