import { useEffect, useState } from 'react';
import { Volume2, VolumeX, ArrowRight } from 'lucide-react';
import { REALM_IMAGES, type DiscordInviteData } from '../types/discord';

interface EntrancePortalProps {
  data: DiscordInviteData;
  visible: boolean;
  exiting: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onEnter: () => void;
}

export function EntrancePortal({
  data,
  visible,
  exiting,
  soundEnabled,
  onToggleSound,
  onEnter,
}: EntrancePortalProps) {
  const [iconFailed, setIconFailed] = useState(false);

  useEffect(() => {
    if (!visible || exiting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onEnter();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, exiting, onEnter]);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 transition-all duration-700 ${
        exiting ? 'pointer-events-none scale-110 opacity-0' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 46%, rgba(44, 18, 76, 0.78) 0%, rgba(10, 6, 20, 0.94) 52%, rgba(6, 4, 12, 0.98) 100%)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Enter كوكب نجوم أشرف portal"
    >
      {/* Sound toggle anchored subtly top-right */}
      <button
        type="button"
        onClick={onToggleSound}
        className="absolute top-6 right-6 inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#120b22]/85 px-3.5 py-2 text-xs font-medium text-[#dfd7f2] transition-colors hover:border-[#e626c6]/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e626c6] whitespace-nowrap shrink-0 cursor-pointer"
        aria-label={soundEnabled ? 'Mute entrance audio' : 'Enable entrance audio'}
      >
        {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        <span>{soundEnabled ? 'Audio On' : 'Audio Off'}</span>
      </button>

      {/* Concentric animated portal seal */}
      <div className="relative flex flex-col items-center text-center">
        <div className="relative flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
          {/* Outer orbital ring */}
          <svg
            className="animate-orbit-slow absolute inset-0 h-full w-full"
            viewBox="0 0 280 280"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="140"
              cy="140"
              r="130"
              stroke="url(#portalRingA)"
              strokeWidth="1.2"
              strokeDasharray="110 38 42 28"
            />
            <defs>
              <linearGradient id="portalRingA" x1="0" y1="0" x2="280" y2="280" gradientUnits="userSpaceOnUse">
                <stop stopColor="#f4f2fa" stopOpacity="0.85" />
                <stop offset="0.5" stopColor="#9b51e0" stopOpacity="0.65" />
                <stop offset="1" stopColor="#e626c6" stopOpacity="0.9" />
              </linearGradient>
            </defs>
          </svg>

          {/* Reverse middle orbital ring */}
          <svg
            className="animate-orbit-reverse absolute inset-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)]"
            viewBox="0 0 240 240"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="120"
              cy="120"
              r="108"
              stroke="rgba(196, 173, 255, 0.34)"
              strokeWidth="1"
              strokeDasharray="64 56"
            />
            <circle cx="120" cy="12" r="3" fill="#e626c6" />
            <circle cx="120" cy="228" r="2.5" fill="#f4f2fa" />
          </svg>

          {/* Inner fast accent arc */}
          <svg
            className="animate-orbit-fast absolute inset-9 h-[calc(100%-4.5rem)] w-[calc(100%-4.5rem)]"
            viewBox="0 0 200 200"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M 100 14 A 86 86 0 0 1 182 126"
              stroke="#e626c6"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>

          {/* Real server emblem orb */}
          <div className="animate-float-orb relative h-36 w-36 overflow-hidden rounded-full border border-[#d6c2ff]/35 bg-[#120922] shadow-[0_0_70px_rgba(155,81,224,0.45),0_0_28px_rgba(230,38,198,0.28)] sm:h-40 sm:w-40">
            {!iconFailed ? (
              <img
                src={REALM_IMAGES.serverIcon}
                alt="كوكب نجوم أشرف Discord server emblem"
                referrerPolicy="no-referrer"
                onError={() => setIconFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#2a124a] to-[#0a0514] font-arabic text-xl font-bold text-white">
                كوكب أشرف
              </div>
            )}
          </div>
        </div>

        {/* Self-drawing magenta smile arc motif */}
        <svg
          className="-mt-3 h-7 w-32"
          viewBox="0 0 160 36"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M 20 8 Q 80 38 140 8"
            stroke="#e626c6"
            strokeWidth="3.5"
            strokeLinecap="round"
            className="animate-smile-draw"
          />
        </svg>

        <h1
          className="mt-3 text-balance font-arabic text-4xl font-extrabold tracking-tight silver-wordmark sm:text-5xl"
          dir="rtl"
        >
          {data.arabicTitle}
        </h1>

        <p className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-[#c5bad9] sm:text-sm">
          <span>{data.latinTag}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{data.memberCount} Members</span>
          <span aria-hidden="true">·</span>
          <span>{data.channelName} Voice Hub</span>
        </p>

        <button
          type="button"
          onClick={onEnter}
          className="cta-sheen mt-8 inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#9b51e0] to-[#e626c6] px-8 py-3 text-sm font-semibold text-white shadow-[0_12px_40px_rgba(182,52,216,0.38)] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Enter Orbit</span>
          <ArrowRight className="h-4 w-4" />
        </button>

        <p className="mt-4 text-xs text-[#8f83a8]">
          Press Enter or Space to launch
        </p>
      </div>
    </div>
  );
}
