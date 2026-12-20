import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Orbit,
  Radio,
  RotateCcw,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { CameraMode } from '../types/discord';

interface OrbitDockProps {
  cameraMode: CameraMode;
  onCameraMode: (mode: CameraMode) => void;
  onWarpJump: () => void;
  onPulse: () => void;
  onReplayEntrance: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

const CAMERA_MODES: Array<{ id: CameraMode; label: string }> = [
  { id: 'hero', label: 'Hero' },
  { id: 'top', label: 'Top Orbit' },
  { id: 'rim', label: 'Ring Rim' },
  { id: 'warp', label: 'Warp Tunnel' },
];

export function OrbitDock({
  cameraMode,
  onCameraMode,
  onWarpJump,
  onPulse,
  onReplayEntrance,
  soundEnabled,
  onToggleSound,
}: OrbitDockProps) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="fixed bottom-4 left-1/2 z-40 flex max-w-[min(940px,95vw)] -translate-x-1/2 flex-col items-center">
      {/* Collapse toggle handle */}
      <button
        type="button"
        onClick={() => setCollapsed((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/15 bg-[#110a20]/90 px-3 py-1 text-xs font-medium text-[#cfc5e3] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e626c6] whitespace-nowrap shrink-0 cursor-pointer"
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Expand orbit controls' : 'Collapse orbit controls'}
      >
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        <span>{collapsed ? 'Show Controls' : 'Hide Controls'}</span>
      </button>

      {/* Main horizontal dock */}
      <div
        className={`overflow-hidden transition-all duration-300 ${
          collapsed ? 'max-h-0 translate-y-2 opacity-0 pointer-events-none' : 'max-h-24 translate-y-0 opacity-100'
        }`}
      >
        <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0f091d]/92 p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.65)] sm:flex-nowrap">
          {/* Camera presets */}
          <div className="flex items-center gap-1 rounded-lg bg-white/[0.04] p-1">
            <Orbit className="ml-1.5 mr-0.5 hidden h-3.5 w-3.5 text-[#a99bc4] sm:block" aria-hidden="true" />
            {CAMERA_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onCameraMode(m.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraMode === m.id
                    ? 'bg-gradient-to-r from-[#9b51e0] to-[#e626c6] text-white'
                    : 'text-[#c4b9da] hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="hidden h-5 w-px bg-white/12 sm:block" aria-hidden="true" />

          {/* Interactive actions */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onWarpJump}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-[#eee9f8] transition-colors hover:border-[#e626c6]/60 hover:bg-[#231036] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5 text-[#e626c6]" />
              <span>Warp</span>
            </button>

            <button
              type="button"
              onClick={onPulse}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-[#eee9f8] transition-colors hover:border-[#9b51e0]/70 hover:bg-[#201036] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Radio className="h-3.5 w-3.5 text-[#b988ff]" />
              <span>Pulse</span>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex items-center justify-center rounded-md border border-white/10 bg-white/[0.04] p-1.5 text-[#dcd3ed] transition-colors hover:border-white/25 hover:text-white shrink-0 cursor-pointer"
              aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
              title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={onReplayEntrance}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-[#dcd3ed] transition-colors hover:border-white/25 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              title="Replay entrance animation"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Replay</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
