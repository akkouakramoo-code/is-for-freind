import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { audioEngine, SOUND_PADS, type SoundPadId } from '../utils/audioEngine';

interface SoundboardDeckProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onPadTrigger: (id: SoundPadId) => void;
}

export function SoundboardDeck({
  soundEnabled,
  onToggleSound,
  onPadTrigger,
}: SoundboardDeckProps) {
  const [activePad, setActivePad] = useState<SoundPadId | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseEnergyRef = useRef(0);
  const activeTimerRef = useRef<number>(0);

  const firePad = (id: SoundPadId) => {
    if (!soundEnabled) {
      onToggleSound();
      audioEngine.setEnabled(true);
    }
    audioEngine.playPad(id);
    setActivePad(id);
    pulseEnergyRef.current = 1.0;
    onPadTrigger(id);

    window.clearTimeout(activeTimerRef.current);
    activeTimerRef.current = window.setTimeout(() => {
      setActivePad((curr) => (curr === id ? null : curr));
    }, 340);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const match = SOUND_PADS.find((p) => p.hotkey === e.key);
      if (match) {
        firePad(match.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(activeTimerRef.current);
    };
  });

  // Live audio-reactive equalizer canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bars = 28;
    const freqBuffer = new Uint8Array(new ArrayBuffer(32));
    let rafId = 0;
    let phase = 0;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const hasAudio = audioEngine.getFrequencyData(freqBuffer);
      pulseEnergyRef.current = Math.max(0, pulseEnergyRef.current - 0.032);
      phase += 0.045;

      const gap = 5;
      const barW = (w - gap * (bars - 1)) / bars;

      for (let i = 0; i < bars; i++) {
        const fftVal = hasAudio ? freqBuffer[i % freqBuffer.length] / 255 : 0;
        const idle = 0.08 + 0.06 * Math.sin(phase + i * 0.42);
        const burst =
          pulseEnergyRef.current *
          (0.35 + 0.55 * Math.sin((i / bars) * Math.PI));
        const level = Math.min(1, Math.max(idle, fftVal * 1.15 + burst * 0.72));
        const barH = Math.max(4, level * (h - 6));
        const x = i * (barW + gap);
        const y = h - barH;

        const grad = ctx.createLinearGradient(0, y, 0, h);
        grad.addColorStop(0, i % 3 === 0 ? '#e626c6' : '#f4f2fa');
        grad.addColorStop(0.55, '#9b51e0');
        grad.addColorStop(1, 'rgba(155, 81, 224, 0.25)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 3);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="cosmic-plate-strong rounded-2xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h3 className="text-xl font-semibold text-white">Interactive Soundboard</h3>
          <p className="mt-1 text-sm text-[#b8afc9]">
            Preview the server&apos;s soundboard vibe live. Tap pads or press keys 1–6.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-[#e7e1f5] transition-colors hover:border-[#e626c6]/50 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-[#e626c6]" /> : <VolumeX className="h-3.5 w-3.5 text-[#a296bc]" />}
          <span>{soundEnabled ? 'Sound Active' : 'Sound Muted'}</span>
        </button>
      </div>

      {/* Equalizer visualizer */}
      <div className="mt-5 overflow-hidden rounded-xl bg-[#07040e] p-3">
        <canvas
          ref={canvasRef}
          width={640}
          height={74}
          className="h-[64px] w-full"
          aria-label="Live soundboard frequency visualizer"
        />
      </div>

      {/* Sound pads */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {SOUND_PADS.map((pad) => {
          const isActive = activePad === pad.id;
          return (
            <button
              key={pad.id}
              type="button"
              onClick={() => firePad(pad.id)}
              className={`group relative flex min-h-[78px] flex-col items-start justify-between rounded-xl border p-4 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e626c6] cursor-pointer ${
                isActive
                  ? 'scale-[0.97] border-[#e626c6] bg-[#2a1242] shadow-[0_0_28px_rgba(230,38,198,0.34)]'
                  : 'border-white/10 bg-[#120b22]/75 hover:-translate-y-0.5 hover:border-[#c9adff]/35 hover:bg-[#1a1030]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white whitespace-nowrap truncate">
                  {pad.label}
                </span>
                <span className="font-mono text-xs tabular-nums text-[#9e92b8]">
                  {pad.hotkey}
                </span>
              </div>
              <span className="mt-1.5 text-xs text-[#aba0c4]">{pad.descriptor}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
