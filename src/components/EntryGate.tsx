import React, { useState } from 'react';
import { Radio, ShieldCheck, Users, Tv, ArrowRight, Loader2 } from 'lucide-react';
import {
  GENERATED_ASSETS,
  MASTER_CREATOR_EMAIL,
  type UserRole,
} from '../types/studio';

interface EntryGateProps {
  studioName: string;
  onGoogleSignIn: () => Promise<void>;
  onDemoLogin: (role: UserRole) => void;
  authError: string | null;
  isSigningIn: boolean;
}

const DEMO_ROLES: { role: UserRole; title: string; subtitle: string }[] = [
  {
    role: 'master',
    title: 'Master Creator',
    subtitle: `Super-Owner override (${MASTER_CREATOR_EMAIL})`,
  },
  {
    role: 'owner',
    title: 'Primary Studio Owner',
    subtitle: 'Slot #0 · Themes, media, marquee, 3 team invites',
  },
  {
    role: 'member',
    title: 'Trusted Member',
    subtitle: 'Stage slots 1–3, screen share, mute, private chat',
  },
  {
    role: 'viewer',
    title: 'Live Viewer',
    subtitle: 'Watch stage, public chat, reactions, ₱50–₱1,000 alerts',
  },
];

export const EntryGate: React.FC<EntryGateProps> = ({
  studioName,
  onGoogleSignIn,
  onDemoLogin,
  authError,
  isSigningIn,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('master');

  return (
    <div className="min-h-screen studio-shell flex flex-col lg:flex-row">
      {/* Left Cinematic Studio Showcase */}
      <div className="relative lg:w-7/12 min-h-[300px] lg:min-h-screen flex flex-col justify-between p-8 lg:p-14 overflow-hidden border-b lg:border-b-0 lg:border-r border-[var(--studio-border)]">
        <img
          src={GENERATED_ASSETS.studioBackdrop}
          alt="LORSTREAM PRO STUDIO control room"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/75 to-[#0B0F17]/40" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-rose-600 flex items-center justify-center text-white">
            <Radio className="w-5 h-5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            {studioName}
          </span>
        </div>

        <div className="relative z-10 max-w-xl space-y-5 my-10 lg:my-0">
          <p className="text-xs font-medium text-slate-300">
            Broadcast Production Console · WebRTC Stage · YouTube Live API v3
          </p>
          <h1
            className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1]"
            style={{ textWrap: 'balance' }}
          >
            Direct multi-guest broadcasts straight to YouTube from one desk.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg">
            Gate backstage guests until their camera is live, composite up to 3 VDO.Ninja stage
            feeds with screen-share side strips, pin viewer comments on air, and trigger Web Audio
            soundboard cues in real time.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-white/10">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-white text-sm font-semibold">
                <ShieldCheck className="w-4 h-4 text-rose-400 shrink-0" />
                <span>Role Hierarchy</span>
              </div>
              <p className="text-xs text-slate-400">
                Master override, Slot #0 auto-claim, and 3 Gmail team invites.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-white text-sm font-semibold">
                <Users className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Open-Cam Gate</span>
              </div>
              <p className="text-xs text-slate-400">
                Green room verifies active webcam before entering Stage Slots 1–3.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-white text-sm font-semibold">
                <Tv className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>1-Click YouTube</span>
              </div>
              <p className="text-xs text-slate-400">
                OAuth 2.0 creates and binds your live stream without manual keys.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400 flex items-center gap-2">
          <span>Firebase Auth &amp; Firestore Cloud Sync</span>
          <span aria-hidden="true">·</span>
          <span>Instant Local Preview Demo Fallback</span>
        </div>
      </div>

      {/* Right Authentication & Quick Demo Console */}
      <div className="lg:w-5/12 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold text-white">Enter Studio Control</h2>
            <p className="text-sm text-slate-400">
              Sign in with Google for live Firebase sync, or launch Local Preview Demo Mode
              immediately.
            </p>
          </div>

          {authError && (
            <div className="p-3.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 leading-relaxed">
              {authError}
            </div>
          )}

          {/* Official Google Sign-In Styled Button */}
          <button
            type="button"
            disabled={isSigningIn}
            onClick={() => void onGoogleSignIn()}
            className="w-full h-12 px-4 rounded-lg bg-white hover:bg-slate-100 text-slate-900 font-medium text-sm flex items-center justify-center gap-3 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {isSigningIn ? (
              <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
            ) : (
              <svg viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
            )}
            <span>{isSigningIn ? 'Connecting to Google...' : 'Sign in with Google'}</span>
          </button>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <div className="flex-1 h-px bg-[var(--studio-border)]" />
            <span>or test immediately in demo mode</span>
            <div className="flex-1 h-px bg-[var(--studio-border)]" />
          </div>

          {/* Local Preview Demo Mode Selector */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2">
              {DEMO_ROLES.map((item) => {
                const active = selectedRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => setSelectedRole(item.role)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--studio-surface-elevated)] border-rose-500/80 text-white'
                        : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{item.title}</span>
                      <span className="text-[11px] text-slate-400">
                        {active ? 'Selected' : ''}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">{item.subtitle}</p>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onDemoLogin(selectedRole)}
              className="w-full h-11 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Quick Demo Login</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
