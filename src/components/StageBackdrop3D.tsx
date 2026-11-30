import React, { useMemo } from 'react';
import type { StageBackgroundPreset } from '../types/studio';

interface StageBackdrop3DProps {
  preset: StageBackgroundPreset;
  customUrl: string;
  uploadedUrl: string | null;
  uploadedIsVideo?: boolean;
  audioLevel: number;
  musicPlaying: boolean;
}

function isVideoSource(url: string, uploadedIsVideo?: boolean): boolean {
  if (uploadedIsVideo !== undefined) return uploadedIsVideo;
  return /\.(mp4|webm|ogg)(\?|#|$)/i.test(url);
}

const EQ_MULTIPLIERS = [
  0.42, 0.72, 0.55, 0.94, 0.68, 0.86, 0.48, 0.98, 0.76, 0.62, 0.88, 0.52,
  0.52, 0.88, 0.62, 0.76, 0.98, 0.48, 0.86, 0.68, 0.94, 0.55, 0.72, 0.42,
];

const BOKEH_ORBS = [
  { left: '8%', top: '18%', size: 84, delay: '0s', dur: '9s', opacity: 0.24 },
  { left: '22%', top: '64%', size: 52, delay: '1.2s', dur: '7.5s', opacity: 0.2 },
  { left: '78%', top: '22%', size: 96, delay: '0.6s', dur: '10s', opacity: 0.22 },
  { left: '88%', top: '62%', size: 64, delay: '2.1s', dur: '8.5s', opacity: 0.25 },
  { left: '36%', top: '24%', size: 42, delay: '1.8s', dur: '8s', opacity: 0.16 },
  { left: '64%', top: '72%', size: 70, delay: '0.9s', dur: '9.2s', opacity: 0.2 },
];

export const StageBackdrop3D: React.FC<StageBackdrop3DProps> = ({
  preset,
  customUrl,
  uploadedUrl,
  uploadedIsVideo,
  audioLevel,
  musicPlaying,
}) => {
  // Smooth reactive audio energy factor (0.18 ambient idle -> 1.0 active speaking/singing)
  const reactiveEnergy = useMemo(() => {
    const base = musicPlaying ? 0.42 : 0.16;
    return Math.min(1, Math.max(base, audioLevel * 1.15));
  }, [audioLevel, musicPlaying]);

  // Option 5: Custom Background Upload / Synced URL
  if (preset === 'custom') {
    const activeSrc = uploadedUrl || customUrl.trim();
    if (activeSrc) {
      const asVideo = uploadedUrl
        ? isVideoSource(uploadedUrl, uploadedIsVideo)
        : isVideoSource(activeSrc);
      return (
        <div className="absolute inset-0 overflow-hidden bg-[#050811]" aria-hidden="true">
          {asVideo ? (
            <video
              src={activeSrc}
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover opacity-85"
            />
          ) : (
            <img
              src={activeSrc}
              alt="Custom Studio Background"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-85"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/45" />
        </div>
      );
    }
  }

  // Preset 4: Classic Dark Broadcast Room (Clean Minimalist Dark Studio Wall)
  if (preset === 'classic-dark') {
    return (
      <div
        className="absolute inset-0 overflow-hidden bg-gradient-to-b from-[#0C111C] via-[#090D16] to-[#05070D]"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 18%, rgba(148,163,184,0.18), transparent 56%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/40" />
      </div>
    );
  }

  // Preset 3: Cyber Equalizer Concert Stage (3D Reactive Visualizer Spectrum & Spotlight Beams)
  if (preset === 'cyber-equalizer-3d') {
    return (
      <div
        className="absolute inset-0 overflow-hidden bg-gradient-to-b from-[#050714] via-[#0E0B29] to-[#04060E]"
        aria-hidden="true"
      >
        {/* Sweeping Volumetric Spotlight Beams */}
        <div
          className="animate-spotlight-left absolute -top-12 left-[14%] w-52 h-[145%] origin-top pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(6,182,212,0.34) 0%, rgba(56,189,248,0.08) 65%, transparent 100%)',
            clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
          }}
        />
        <div
          className="animate-spotlight-right absolute -top-12 right-[14%] w-56 h-[145%] origin-top pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(236,72,153,0.32) 0%, rgba(168,85,247,0.08) 65%, transparent 100%)',
            clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
          }}
        />
        <div
          className="animate-spotlight-center absolute -top-10 left-1/2 -translate-x-1/2 w-64 h-[140%] origin-top pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(139,92,246,0.26) 0%, rgba(34,211,238,0.06) 65%, transparent 100%)',
            clipPath: 'polygon(44% 0%, 56% 0%, 100% 100%, 0% 100%)',
          }}
        />

        {/* 3D Perspective Cyber Stage Floor Grid */}
        <div className="stage-3d-floor absolute inset-x-[-20%] bottom-[-8%] h-[46%] opacity-55" />

        {/* 3D Reactive Concert Visualizer Spectrum + Mirrored Reflection */}
        <div className="absolute inset-x-8 sm:inset-x-16 bottom-[18%] flex flex-col items-center">
          <div className="w-full h-36 sm:h-48 flex items-end justify-center gap-1 sm:gap-1.5">
            {EQ_MULTIPLIERS.map((mult, idx) => {
              const pct = Math.min(100, Math.round(18 + mult * 82 * reactiveEnergy));
              const isCyan = idx % 3 === 0;
              const isMagenta = idx % 3 === 1;
              return (
                <div
                  key={`cyber_bar_${idx}`}
                  className="flex-1 max-w-[20px] rounded-t-md transition-all duration-150 ease-out animate-stage-eq"
                  style={{
                    height: `${pct}%`,
                    animationDelay: `${(idx % 7) * 0.14}s`,
                    animationDuration: `${0.75 + (idx % 4) * 0.18}s`,
                    background: isCyan
                      ? 'linear-gradient(180deg, #67e8f9 0%, #06b6d4 55%, #1d4ed8 100%)'
                      : isMagenta
                        ? 'linear-gradient(180deg, #f9a8d4 0%, #ec4899 55%, #7e22ce 100%)'
                        : 'linear-gradient(180deg, #c4b5fd 0%, #8b5cf6 55%, #0ea5e9 100%)',
                    boxShadow: isCyan
                      ? '0 0 14px rgba(6,182,212,0.7)'
                      : '0 0 14px rgba(236,72,153,0.65)',
                  }}
                />
              );
            })}
          </div>
          {/* Floor Spectrum Glow Reflection */}
          <div className="w-full h-10 flex items-start justify-center gap-1 sm:gap-1.5 opacity-25 scale-y-[-1] blur-[2px]">
            {EQ_MULTIPLIERS.map((mult, idx) => {
              const pct = Math.min(100, Math.round(18 + mult * 70 * reactiveEnergy));
              return (
                <div
                  key={`cyber_refl_${idx}`}
                  className="flex-1 max-w-[20px] rounded-t-md bg-gradient-to-b from-cyan-400 to-fuchsia-500"
                  style={{ height: `${pct}%` }}
                />
              );
            })}
          </div>
        </div>

        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/45" />
      </div>
    );
  }

  // Preset 1 (Default): 3D Neon Microphone Studio  OR  Preset 2: 3D Gold & Amber Podcast Lounge
  const isGold = preset === 'gold-podcast-3d';
  const primaryGlow = isGold ? '#f59e0b' : '#06b6d4';
  const secondaryGlow = isGold ? '#fbbf24' : '#a855f7';
  const accentRing = isGold ? 'rgba(251, 191, 36, 0.55)' : 'rgba(34, 211, 238, 0.6)';
  const accentRingOuter = isGold ? 'rgba(217, 119, 6, 0.35)' : 'rgba(168, 85, 247, 0.42)';

  return (
    <div
      className={`absolute inset-0 overflow-hidden ${
        isGold
          ? 'bg-gradient-to-br from-[#130D07] via-[#1E140A] to-[#0A0704]'
          : 'bg-gradient-to-br from-[#060913] via-[#0B1124] to-[#120821]'
      }`}
      aria-hidden="true"
    >
      {/* Acoustic Wall Panels (Gold Lounge) or Obsidian Neon Studio Glow (Neon Mic) */}
      {isGold ? (
        <>
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'repeating-linear-gradient(90deg, rgba(245,158,11,0.12) 0px, rgba(245,158,11,0.12) 2px, transparent 2px, transparent 36px), repeating-linear-gradient(0deg, rgba(180,83,9,0.1) 0px, rgba(180,83,9,0.1) 2px, transparent 2px, transparent 36px)',
            }}
          />
          {BOKEH_ORBS.map((orb, idx) => (
            <div
              key={`bokeh_${idx}`}
              className="animate-studio-bokeh absolute rounded-full blur-2xl pointer-events-none"
              style={{
                left: orb.left,
                top: orb.top,
                width: `${orb.size}px`,
                height: `${orb.size}px`,
                opacity: orb.opacity,
                animationDelay: orb.delay,
                animationDuration: orb.dur,
                background:
                  idx % 2 === 0
                    ? 'radial-gradient(circle, rgba(251,191,36,0.9) 0%, transparent 70%)'
                    : 'radial-gradient(circle, rgba(245,158,11,0.8) 0%, transparent 70%)',
              }}
            />
          ))}
        </>
      ) : (
        <>
          <div
            className="absolute -top-24 -left-20 w-[45%] h-[70%] rounded-full blur-3xl opacity-35"
            style={{
              background: 'radial-gradient(circle, rgba(6,182,212,0.55) 0%, transparent 70%)',
            }}
          />
          <div
            className="absolute -bottom-24 -right-16 w-[48%] h-[72%] rounded-full blur-3xl opacity-35"
            style={{
              background: 'radial-gradient(circle, rgba(168,85,247,0.55) 0%, transparent 70%)',
            }}
          />
          <div className="stage-3d-floor absolute inset-x-[-20%] bottom-[-10%] h-[42%] opacity-40" />
        </>
      )}

      {/* Ambient Audio-Reactive Equalizer Bars Flanking Both Sides */}
      <div className="absolute inset-x-6 sm:inset-x-12 bottom-10 h-28 sm:h-36 flex items-end justify-between pointer-events-none opacity-60">
        <div className="flex items-end gap-1 sm:gap-1.5 h-full w-[30%]">
          {EQ_MULTIPLIERS.slice(0, 10).map((mult, idx) => (
            <div
              key={`eq_l_${idx}`}
              className="flex-1 rounded-t-sm transition-all duration-150 animate-stage-eq"
              style={{
                height: `${Math.min(100, Math.round(16 + mult * 84 * reactiveEnergy))}%`,
                animationDelay: `${idx * 0.12}s`,
                background: isGold
                  ? 'linear-gradient(180deg, #fde68a 0%, #f59e0b 65%, rgba(180,83,9,0.2) 100%)'
                  : 'linear-gradient(180deg, #67e8f9 0%, #06b6d4 55%, rgba(168,85,247,0.25) 100%)',
                boxShadow: `0 0 12px ${primaryGlow}66`,
              }}
            />
          ))}
        </div>
        <div className="flex items-end gap-1 sm:gap-1.5 h-full w-[30%]">
          {EQ_MULTIPLIERS.slice(14, 24).map((mult, idx) => (
            <div
              key={`eq_r_${idx}`}
              className="flex-1 rounded-t-sm transition-all duration-150 animate-stage-eq"
              style={{
                height: `${Math.min(100, Math.round(16 + mult * 84 * reactiveEnergy))}%`,
                animationDelay: `${idx * 0.15}s`,
                background: isGold
                  ? 'linear-gradient(180deg, #fde68a 0%, #d97706 65%, rgba(146,64,14,0.2) 100%)'
                  : 'linear-gradient(180deg, #d8b4fe 0%, #a855f7 55%, rgba(6,182,212,0.25) 100%)',
                boxShadow: `0 0 12px ${secondaryGlow}66`,
              }}
            />
          ))}
        </div>
      </div>

      {/* 3D Perspective Floating Broadcast Condenser Microphone Centerpiece + Neon Soundwave Rings */}
      <div
        className="absolute inset-0 flex items-center justify-center pointer-events-none"
        style={{ perspective: '950px' }}
      >
        <div className="animate-mic-3d-float relative flex items-center justify-center">
          {/* Concentric Expanding 3D Soundwave Rings */}
          <div
            className="animate-soundwave-ring absolute rounded-full border-2"
            style={{
              width: `${Math.round(190 + reactiveEnergy * 42)}px`,
              height: `${Math.round(190 + reactiveEnergy * 42)}px`,
              borderColor: accentRing,
              boxShadow: `0 0 28px ${primaryGlow}55, inset 0 0 20px ${primaryGlow}25`,
            }}
          />
          <div
            className="animate-soundwave-ring-delayed absolute rounded-full border"
            style={{
              width: `${Math.round(270 + reactiveEnergy * 64)}px`,
              height: `${Math.round(270 + reactiveEnergy * 64)}px`,
              borderColor: accentRingOuter,
              boxShadow: `0 0 36px ${secondaryGlow}44`,
            }}
          />
          <div
            className="absolute rounded-full border border-dashed opacity-35 animate-spin"
            style={{
              width: '320px',
              height: '320px',
              borderColor: primaryGlow,
              animationDuration: '28s',
            }}
          />

          {/* Central Halo Glow Behind 3D Microphone */}
          <div
            className="absolute w-44 h-44 sm:w-56 sm:h-56 rounded-full blur-3xl transition-transform duration-150"
            style={{
              transform: `scale(${(0.92 + reactiveEnergy * 0.32).toFixed(2)})`,
              background: isGold
                ? 'radial-gradient(circle, rgba(251,191,36,0.45) 0%, rgba(217,119,6,0.18) 55%, transparent 75%)'
                : 'radial-gradient(circle, rgba(34,211,238,0.45) 0%, rgba(168,85,247,0.22) 55%, transparent 75%)',
            }}
          />

          {/* Detailed Layered 3D Broadcast Condenser Microphone SVG */}
          <svg
            viewBox="0 0 220 300"
            className="relative z-10 w-36 h-48 sm:w-48 sm:h-64 drop-shadow-[0_18px_36px_rgba(0,0,0,0.85)]"
            fill="none"
          >
            <defs>
              <linearGradient id={`micBody_${preset}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={isGold ? '#451a03' : '#0f172a'} />
                <stop offset="28%" stopColor={isGold ? '#b45309' : '#334155'} />
                <stop offset="52%" stopColor={isGold ? '#fde68a' : '#94a3b8'} />
                <stop offset="78%" stopColor={isGold ? '#92400e' : '#1e293b'} />
                <stop offset="100%" stopColor={isGold ? '#291002' : '#020617'} />
              </linearGradient>
              <linearGradient id={`micGrille_${preset}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={isGold ? '#fef3c7' : '#e0f2fe'} stopOpacity="0.9" />
                <stop offset="45%" stopColor={isGold ? '#d97706' : '#0891b2'} stopOpacity="0.55" />
                <stop offset="100%" stopColor={isGold ? '#451a03' : '#3b0764'} stopOpacity="0.95" />
              </linearGradient>
              <radialGradient id={`micCore_${preset}`} cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor={isGold ? '#fef08a' : '#67e8f9'} stopOpacity="0.95" />
                <stop offset="55%" stopColor={isGold ? '#f59e0b' : '#a855f7'} stopOpacity="0.45" />
                <stop offset="100%" stopColor="transparent" />
              </radialGradient>
              <linearGradient id={`micRing_${preset}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={primaryGlow} />
                <stop offset="50%" stopColor="#ffffff" />
                <stop offset="100%" stopColor={secondaryGlow} />
              </linearGradient>
            </defs>

            {/* Studio Shock Mount Outer Cradle */}
            <ellipse
              cx="110"
              cy="176"
              rx="66"
              ry="16"
              stroke={`url(#micRing_${preset})`}
              strokeWidth="3.5"
              opacity="0.82"
            />
            <path
              d="M50 132 C42 178, 62 214, 110 214 C158 214, 178 178, 170 132"
              stroke={`url(#micBody_${preset})`}
              strokeWidth="6"
              strokeLinecap="round"
            />
            {/* Shock Mount Elastic Tension Cords */}
            <line x1="56" y1="158" x2="80" y2="146" stroke={primaryGlow} strokeWidth="2" opacity="0.7" />
            <line x1="164" y1="158" x2="140" y2="146" stroke={secondaryGlow} strokeWidth="2" opacity="0.7" />
            <line x1="60" y1="186" x2="82" y2="192" stroke={primaryGlow} strokeWidth="2" opacity="0.7" />
            <line x1="160" y1="186" x2="138" y2="192" stroke={secondaryGlow} strokeWidth="2" opacity="0.7" />

            {/* Pedestal Stem & Base */}
            <rect x="103" y="214" width="14" height="50" rx="5" fill={`url(#micBody_${preset})`} />
            <ellipse cx="110" cy="268" rx="46" ry="11" fill={`url(#micBody_${preset})`} />
            <ellipse
              cx="110"
              cy="266"
              rx="42"
              ry="7"
              stroke={primaryGlow}
              strokeWidth="1.5"
              opacity="0.75"
            />

            {/* Microphone Capsule Outer Metallic Frame */}
            <rect
              x="72"
              y="32"
              width="76"
              height="164"
              rx="38"
              fill={`url(#micBody_${preset})`}
              stroke={`url(#micRing_${preset})`}
              strokeWidth="2.2"
            />

            {/* Illuminated Condenser Capsule Core */}
            <rect x="78" y="38" width="64" height="82" rx="32" fill={`url(#micGrille_${preset})`} />
            <circle cx="110" cy="76" r="24" fill={`url(#micCore_${preset})`} />

            {/* Fine Horizontal Acoustic Mesh Lines */}
            {[50, 58, 66, 74, 82, 90, 98, 106].map((y) => (
              <line
                key={`mesh_${y}`}
                x1="80"
                y1={y}
                x2="140"
                y2={y}
                stroke="rgba(255,255,255,0.34)"
                strokeWidth="1.4"
              />
            ))}

            {/* Glowing Neon Collar Accent Ring */}
            <rect x="70" y="118" width="80" height="8" rx="4" fill={`url(#micRing_${preset})`} />

            {/* Lower Metallic Body & ON-AIR LED Indicator */}
            <rect x="78" y="128" width="64" height="58" rx="22" fill={`url(#micBody_${preset})`} />
            <circle cx="110" cy="148" r="5" fill={primaryGlow} />
            <circle cx="110" cy="148" r="9" fill={primaryGlow} opacity="0.28" />
            <rect x="94" y="164" width="32" height="4" rx="2" fill="rgba(255,255,255,0.28)" />
          </svg>
        </div>
      </div>

      {/* Studio Contrast Vignette so Camera Tiles Pop Cleanly */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/45 pointer-events-none" />
    </div>
  );
};
