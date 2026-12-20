import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowUpRight,
  Check,
  Copy,
  Headphones,
  Radio,
  Sparkles,
  Users,
  Volume2,
} from 'lucide-react';
import { EntrancePortal } from './components/EntrancePortal';
import { OrbitDock } from './components/OrbitDock';
import { SoundboardDeck } from './components/SoundboardDeck';
import { SpotlightCard } from './components/SpotlightCard';
import { PlanetCanvas } from './scene/PlanetCanvas';
import {
  DISCORD_INVITE_URL,
  INITIAL_DISCORD_DATA,
  REALM_IMAGES,
  type CameraMode,
  type DiscordInviteData,
} from './types/discord';
import { audioEngine, type SoundPadId } from './utils/audioEngine';

gsap.registerPlugin(ScrollTrigger);

function formatExpiryDate(iso: string) {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'January 9, 2027';
  return parsed.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function App() {
  const [discord, setDiscord] = useState<DiscordInviteData>(INITIAL_DISCORD_DATA);
  const [portalVisible, setPortalVisible] = useState(true);
  const [portalExiting, setPortalExiting] = useState(false);
  const [hasEntered, setHasEntered] = useState(false);

  const [cameraMode, setCameraMode] = useState<CameraMode>('hero');
  const [warpSignal, setWarpSignal] = useState(0);
  const [pulseSignal, setPulseSignal] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [copied, setCopied] = useState(false);
  const [warpFlash, setWarpFlash] = useState(false);

  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const heroRef = useRef<HTMLDivElement | null>(null);
  const sectionsRef = useRef<HTMLDivElement | null>(null);

  const markImageFailed = (key: string) => {
    setFailedImages((prev) => ({ ...prev, [key]: true }));
  };

  // Fetch live Discord invite metadata from our Express proxy
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch('/api/discord-invite');
        if (!res.ok) return;
        const json = (await res.json()) as DiscordInviteData;
        if (active && json && typeof json.memberCount === 'number') {
          setDiscord(json);
        }
      } catch {
        // Fallback snapshot already loaded cleanly
      }
    };
    void load();
    const interval = window.setInterval(load, 60_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  // Track scroll progress for 3D camera choreography
  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        setScrollProgress(Math.min(1, Math.max(0, window.scrollY / max)));
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // GSAP stagger reveal for content sections after entering
  useEffect(() => {
    if (!hasEntered || !sectionsRef.current) return;
    const ctx = gsap.context(() => {
      const revealNodes = sectionsRef.current!.querySelectorAll('[data-reveal]');
      gsap.fromTo(
        revealNodes,
        { y: 34, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.78,
          ease: 'power3.out',
          stagger: 0.08,
          scrollTrigger: {
            trigger: sectionsRef.current,
            start: 'top 84%',
            once: true,
          },
        },
      );
    }, sectionsRef);
    return () => ctx.revert();
  }, [hasEntered]);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      audioEngine.setEnabled(next);
      return next;
    });
  }, []);

  const triggerWarpEffects = useCallback((withSound = true) => {
    setWarpSignal((n) => n + 1);
    setPulseSignal((n) => n + 1);
    setWarpFlash(true);
    window.setTimeout(() => setWarpFlash(false), 520);
    if (withSound) {
      audioEngine.playEntranceWarp();
    }
  }, []);

  const handleEnterPortal = useCallback(() => {
    if (portalExiting) return;
    setPortalExiting(true);
    setHasEntered(true);
    triggerWarpEffects(true);

    // Animate hero content arrival with GSAP
    if (heroRef.current) {
      const items = heroRef.current.querySelectorAll('[data-hero-item]');
      gsap.fromTo(
        items,
        { y: 38, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.92,
          stagger: 0.09,
          delay: 0.22,
          ease: 'expo.out',
          clearProps: 'transform',
        },
      );
    }

    window.setTimeout(() => {
      setPortalVisible(false);
    }, 760);
  }, [portalExiting, triggerWarpEffects]);

  const handleReplayEntrance = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setCameraMode('hero');
    setPortalVisible(true);
    setPortalExiting(false);
    setHasEntered(false);
  }, []);

  const handleWarpJump = useCallback(() => {
    triggerWarpEffects(true);
  }, [triggerWarpEffects]);

  const handlePulse = useCallback(() => {
    setPulseSignal((n) => n + 1);
    audioEngine.playPad('orbit');
  }, []);

  const handlePadTrigger = useCallback((id: SoundPadId) => {
    setPulseSignal((n) => n + 1);
    if (id === 'warp' || id === 'boom') {
      setWarpSignal((n) => n + 1);
    }
  }, []);

  const handleCopyInvite = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(DISCORD_INVITE_URL);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = DISCORD_INVITE_URL;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    setCopied(true);
    setPulseSignal((n) => n + 1);
    audioEngine.playPad('chime');
    window.setTimeout(() => setCopied(false), 2200);
  }, []);

  const tickerItems = [
    'كوكب نجوم أشرف',
    'moh.ashr:)',
    `${discord.channelName} Voice Channel`,
    'Community Soundboard',
    `${discord.memberCount} Members`,
    `discord.gg/${discord.code}`,
  ];

  return (
    <div className="relative min-h-screen bg-[#06040c] text-[#f4f2fa]">
      {/* Continuous 3D WebGL Cosmic Planet Portal */}
      <PlanetCanvas
        cameraMode={cameraMode}
        memberCount={discord.memberCount}
        warpSignal={warpSignal}
        pulseSignal={pulseSignal}
        scrollProgress={scrollProgress}
        entered={hasEntered}
      />

      {/* Hyperspace Warp Flash Overlay */}
      <div
        className={`pointer-events-none fixed inset-0 z-40 transition-opacity duration-500 ${
          warpFlash ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(255, 224, 250, 0.35) 0%, rgba(230, 38, 198, 0.22) 32%, rgba(155, 81, 224, 0.14) 55%, rgba(6, 4, 12, 0) 78%)',
        }}
        aria-hidden="true"
      />

      {/* Subtle readability gradient scrim */}
      <div
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{
          background:
            'linear-gradient(180deg, rgba(6,4,12,0.45) 0%, rgba(6,4,12,0.16) 45%, rgba(6,4,12,0.72) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Entrance Warp Portal Overlay */}
      <EntrancePortal
        data={discord}
        visible={portalVisible}
        exiting={portalExiting}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onEnter={handleEnterPortal}
      />

      {/* Top Navigation Bar (Strict 3-zone contract: Wordmark — 4 links — 1 primary CTA) */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#080511]/88">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-5 sm:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#overview"
            className="font-arabic text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 transition-opacity hover:opacity-85"
            dir="rtl"
          >
            {discord.arabicTitle}
          </a>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav className="hidden items-center gap-7 text-sm font-medium text-[#c5bad9] md:flex" aria-label="Primary navigation">
            <a
              href="#overview"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
            >
              Overview
            </a>
            <a
              href="#channels"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
            >
              Channels
            </a>
            <a
              href="#soundboard"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
            >
              Soundboard
            </a>
            <a
              href="#invite"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
            >
              Invite
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="cta-sheen inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#9b51e0] to-[#e626c6] px-4 py-2 text-xs font-semibold text-white transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <span>Join Discord</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      {/* Main Content Layer */}
      <main className="relative z-10 pb-28">
        {/* HERO SECTION */}
        <section
          id="overview"
          ref={heroRef}
          className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1200px] flex-col justify-center px-5 py-16 sm:px-8"
        >
          <div className="max-w-2xl">
            {/* Clean unboxed metadata kicker (no pills, no pulsing dots) */}
            <p
              data-hero-item
              className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#c9bddf] sm:text-sm"
            >
              <span>{discord.latinTag}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{discord.memberCount} members</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{discord.onlineCount} online now</span>
            </p>

            {/* Primary Display Title */}
            <h1
              data-hero-item
              className="mt-5 text-balance font-arabic text-[clamp(2.6rem,5.4vw,4.5rem)] font-extrabold leading-[1.08] tracking-tight silver-wordmark"
              dir="rtl"
            >
              {discord.arabicTitle}
            </h1>

            {/* Signature Smile Arc Underline */}
            <div data-hero-item className="mt-1">
              <svg className="h-7 w-40" viewBox="0 0 180 34" fill="none" aria-hidden="true">
                <path
                  d="M 6 8 Q 88 36 172 6"
                  stroke="url(#heroSmile)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  className="animate-smile-draw"
                />
                <defs>
                  <linearGradient id="heroSmile" x1="6" y1="0" x2="172" y2="0" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#9b51e0" />
                    <stop offset="0.55" stopColor="#e626c6" />
                    <stop offset="1" stopColor="#f4f2fa" />
                  </linearGradient>
                </defs>
              </svg>
            </div>

            <p
              data-hero-item
              className="mt-4 max-w-xl text-base leading-relaxed text-[#cbc1df] sm:text-lg"
            >
              Step into the orbital hub for late-night gaming sessions, custom soundboard moments,
              and hangouts hosted by {discord.inviterUsername}.
            </p>

            {/* Hero Actions */}
            <div
              data-hero-item
              className="mt-8 flex flex-wrap items-center gap-3.5"
            >
              <a
                href={DISCORD_INVITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="cta-sheen inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#9b51e0] to-[#e626c6] px-7 py-3 text-sm font-semibold text-white shadow-[0_14px_38px_rgba(182,52,216,0.34)] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Join {discord.channelName} Server</span>
                <ArrowUpRight className="h-4 w-4" />
              </a>

              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/18 bg-[#120b22]/85 px-5 py-3 text-sm font-medium text-[#eee9f8] transition-colors hover:border-[#e626c6]/55 hover:bg-[#1e1236] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e626c6] cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-[#f08be1]" />
                    <span>Invite Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span className="font-mono text-xs sm:text-sm">discord.gg/{discord.code}</span>
                  </>
                )}
              </button>
            </div>

            {/* Quiet Real Server Summary Line */}
            <div
              data-hero-item
              className="mt-12 grid max-w-xl grid-cols-3 gap-6 border-t border-white/12 pt-6"
            >
              <div>
                <p className="font-mono text-2xl font-medium tabular-nums text-white sm:text-3xl">
                  {discord.memberCount}
                </p>
                <p className="mt-1 text-xs text-[#a89cc2]">Total Members</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-medium tabular-nums text-white sm:text-3xl">
                  {discord.onlineCount}
                </p>
                <p className="mt-1 text-xs text-[#a89cc2]">Online Now</p>
              </div>
              <div>
                <p className="truncate text-2xl font-semibold text-white sm:text-3xl">
                  {discord.channelName}
                </p>
                <p className="mt-1 text-xs text-[#a89cc2]">Entry Voice Channel</p>
              </div>
            </div>
          </div>
        </section>

        {/* Kinetic Orbital Marquee Strip */}
        <div className="overflow-hidden border-y border-white/10 bg-[#0b0715]/85 py-3.5">
          <div className="animate-marquee flex w-max items-center gap-10 whitespace-nowrap text-sm font-medium text-[#c5bad9]">
            {[...tickerItems, ...tickerItems, ...tickerItems].map((item, idx) => (
              <span key={`${item}-${idx}`} className="inline-flex items-center gap-10">
                <span>{item}</span>
                <span className="text-[#e626c6]" aria-hidden="true">✦</span>
              </span>
            ))}
          </div>
        </div>

        <div ref={sectionsRef}>
          {/* CHANNELS & FEATURES ASYMMETRIC BENTO GRID */}
          <section
            id="channels"
            className="mx-auto max-w-[1200px] px-5 pt-24 sm:px-8"
          >
            <div data-reveal className="max-w-2xl">
              <h2 className="text-balance text-[clamp(1.85rem,3.4vw,2.75rem)] font-bold tracking-tight text-white">
                Inside the planet
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#beb4d2]">
                Everything tied directly to the live Discord invite — jump straight into the voice
                room, test the soundboard, or meet the founder behind the stars.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Primary Feature Card: Gaming Voice Channel */}
              <SpotlightCard className="lg:col-span-7">
                <div className="flex h-full flex-col">
                  <div className="relative h-64 overflow-hidden bg-[#140c24] sm:h-72">
                    {!failedImages.gamingOrbit ? (
                      <img
                        src={REALM_IMAGES.gamingOrbit}
                        alt="Orbital gaming command deck overlooking violet nebula"
                        referrerPolicy="no-referrer"
                        onError={() => markImageFailed('gamingOrbit')}
                        className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#2b1448] to-[#0b0614]">
                        <Headphones className="h-12 w-12 text-[#c9adff]" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d0818] via-[#0d0818]/35 to-transparent" />
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                    <div>
                      <p className="text-xs font-medium text-[#b5a7d1]">
                        01. Voice Room · Direct Invite Target
                      </p>
                      <h3 className="mt-2 text-2xl font-semibold text-white">
                        {discord.channelName} Voice Channel
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#c3b8d9]">
                        The invite link lands you right inside the {discord.channelName} voice
                        room. Hop in with your squad, share screens, and queue up matches with
                        zero setup friction.
                      </p>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
                      <span className="font-mono text-xs tabular-nums text-[#a89cc2]">
                        {discord.onlineCount} online · {discord.memberCount} total
                      </span>
                      <a
                        href={DISCORD_INVITE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-white transition-colors hover:text-[#f08be1] whitespace-nowrap"
                      >
                        <span>Enter {discord.channelName}</span>
                        <ArrowUpRight className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                </div>
              </SpotlightCard>

              {/* Secondary Card: Founder & Star Lounge */}
              <SpotlightCard className="lg:col-span-5">
                <div className="flex h-full flex-col">
                  <div className="relative h-56 overflow-hidden bg-[#140c24] sm:h-60">
                    {!failedImages.starLounge ? (
                      <img
                        src={REALM_IMAGES.starLounge}
                        alt="Celestial observatory lounge overlooking ringed violet planet"
                        referrerPolicy="no-referrer"
                        onError={() => markImageFailed('starLounge')}
                        className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#2a1345] to-[#0a0514]">
                        <Users className="h-10 w-10 text-[#c9adff]" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d0818] via-[#0d0818]/35 to-transparent" />
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                    <div>
                      <p className="text-xs font-medium text-[#b5a7d1]">
                        02. Host &amp; Community Circle
                      </p>
                      <div className="mt-4 flex items-center gap-3.5">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-[#d6c2ff]/35 bg-[#120922]">
                          {!failedImages.founderAvatar ? (
                            <img
                              src={REALM_IMAGES.founderAvatar}
                              alt="moh.ashr:) founder avatar"
                              referrerPolicy="no-referrer"
                              onError={() => markImageFailed('founderAvatar')}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-sm font-bold text-white">
                              MA
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-arabic text-base font-bold text-white" dir="rtl">
                            {discord.inviterDisplayName}
                          </p>
                          <p className="truncate font-mono text-xs text-[#aba0c4]">
                            @{discord.inviterUsername}
                          </p>
                        </div>
                      </div>
                      <p className="mt-4 text-sm leading-relaxed text-[#c3b8d9]">
                        A close-knit crew where everyone knows each other by name, built around
                        good energy, gaming nights, and effortless hangouts.
                      </p>
                    </div>

                    <div className="mt-6 border-t border-white/10 pt-4 text-xs text-[#a89cc2]">
                      Invite valid until {formatExpiryDate(discord.expiresAt)}
                    </div>
                  </div>
                </div>
              </SpotlightCard>
            </div>
          </section>

          {/* SOUNDBOARD EXPERIENCE SECTION */}
          <section
            id="soundboard"
            className="mx-auto max-w-[1200px] px-5 pt-24 sm:px-8"
          >
            <div data-reveal className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
              <div className="flex flex-col justify-between lg:col-span-5">
                <div>
                  <p className="text-xs font-medium text-[#b5a7d1]">
                    03. Enabled Server Feature · Soundboard
                  </p>
                  <h2 className="mt-2 text-balance text-[clamp(1.85rem,3.4vw,2.75rem)] font-bold tracking-tight text-white">
                    Sound effects that shockwave the planet
                  </h2>
                  <p className="mt-3 text-base leading-relaxed text-[#c3b8d9]">
                    The Discord server has its native Soundboard feature enabled. Test this live
                    cosmic audio deck — every pad triggers real Web Audio synthesis and fires a
                    3D shockwave ring across the scene behind you.
                  </p>
                </div>

                <div className="relative mt-6 overflow-hidden rounded-2xl border border-white/12 bg-[#110a20]">
                  {!failedImages.soundboardWave ? (
                    <img
                      src={REALM_IMAGES.soundboardWave}
                      alt="Metallic concentric acoustic rings floating in violet space"
                      referrerPolicy="no-referrer"
                      onError={() => markImageFailed('soundboardWave')}
                      className="h-48 w-full object-cover sm:h-52"
                    />
                  ) : (
                    <div className="flex h-48 w-full items-center justify-center bg-gradient-to-br from-[#2a1345] to-[#0a0514]">
                      <Volume2 className="h-10 w-10 text-[#c9adff]" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b0716]/90 via-transparent to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs text-[#dfd6f2]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Radio className="h-3.5 w-3.5 text-[#e626c6]" />
                      Real-time Web Audio synth
                    </span>
                    <button
                      type="button"
                      onClick={handlePulse}
                      className="font-semibold text-white transition-colors hover:text-[#f08be1] whitespace-nowrap cursor-pointer"
                    >
                      Trigger Pulse
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <SoundboardDeck
                  soundEnabled={soundEnabled}
                  onToggleSound={handleToggleSound}
                  onPadTrigger={handlePadTrigger}
                />
              </div>
            </div>
          </section>

          {/* FINAL INVITE GATEWAY */}
          <section
            id="invite"
            className="mx-auto max-w-[1200px] px-5 pt-24 sm:px-8"
          >
            <div
              data-reveal
              className="cosmic-plate-strong relative overflow-hidden rounded-3xl px-6 py-14 text-center sm:px-12 sm:py-16"
            >
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 60% 70% at 50% 0%, rgba(155, 81, 224, 0.25) 0%, rgba(230, 38, 198, 0.1) 45%, transparent 78%)',
                }}
                aria-hidden="true"
              />

              <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center">
                <div className="animate-float-orb h-20 w-20 overflow-hidden rounded-full border border-[#d6c2ff]/40 bg-[#120922] shadow-[0_0_50px_rgba(230,38,198,0.3)]">
                  {!failedImages.serverIconFooter ? (
                    <img
                      src={REALM_IMAGES.serverIcon}
                      alt="كوكب نجوم أشرف emblem"
                      referrerPolicy="no-referrer"
                      onError={() => markImageFailed('serverIconFooter')}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Sparkles className="h-7 w-7 text-[#e626c6]" />
                    </div>
                  )}
                </div>

                <h2
                  className="mt-6 text-balance font-arabic text-[clamp(2rem,4vw,3.2rem)] font-extrabold tracking-tight silver-wordmark"
                  dir="rtl"
                >
                  {discord.arabicTitle}
                </h2>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#c6bcda] sm:text-base">
                  Accept the live invite to join {discord.inviterDisplayName} inside the{' '}
                  {discord.channelName} voice channel.
                </p>

                <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                  <a
                    href={DISCORD_INVITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cta-sheen inline-flex min-h-[50px] items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#9b51e0] to-[#e626c6] px-8 py-3 text-sm font-semibold text-white shadow-[0_14px_40px_rgba(182,52,216,0.4)] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <span>Join Discord Now</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </a>

                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-white/18 bg-white/[0.05] px-6 py-3 text-sm font-medium text-white transition-colors hover:border-[#e626c6]/55 hover:bg-white/[0.09] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copied ? <Check className="h-4 w-4 text-[#f08be1]" /> : <Copy className="h-4 w-4" />}
                    <span>{copied ? 'Copied Link' : 'Copy Invite Link'}</span>
                  </button>
                </div>

                <p className="mt-5 font-mono text-xs text-[#9e92b8]">
                  {DISCORD_INVITE_URL}
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-[#06040c]/92 pb-24 pt-8">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-5 text-xs text-[#9b8fb6] sm:flex-row sm:px-8">
          <div className="flex items-center gap-3">
            <span className="font-arabic text-sm font-bold text-[#eae4f7]" dir="rtl">
              {discord.arabicTitle}
            </span>
            <span aria-hidden="true">·</span>
            <span>{discord.latinTag}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#overview" className="transition-colors hover:text-white">
              Overview
            </a>
            <a href="#channels" className="transition-colors hover:text-white">
              Channels
            </a>
            <a href="#soundboard" className="transition-colors hover:text-white">
              Soundboard
            </a>
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              Discord Invite
            </a>
          </div>
        </div>
      </footer>

      {/* Collapsible Bottom 3D Orbit Control Dock (zero viewport center occlusion) */}
      {!portalVisible && (
        <OrbitDock
          cameraMode={cameraMode}
          onCameraMode={setCameraMode}
          onWarpJump={handleWarpJump}
          onPulse={handlePulse}
          onReplayEntrance={handleReplayEntrance}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
        />
      )}
    </div>
  );
}
