import React, { useRef, useState } from 'react';
import { Radar, Terminal } from 'lucide-react';

interface TouchJoystickProps {
  onMove: (x: number, z: number) => void;
  onScan: () => void;
  onHack: () => void;
  hasTarget: boolean;
}

export const TouchJoystick: React.FC<TouchJoystickProps> = ({
  onMove,
  onScan,
  onHack,
  hasTarget,
}) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointer = useRef<number | null>(null);
  const maxR = 36;

  const updateStick = (clientX: number, clientY: number) => {
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, dy / maxR);
  };

  const resetStick = () => {
    activePointer.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div className="md:hidden fixed inset-x-0 bottom-20 px-4 flex items-end justify-between pointer-events-none z-20">
      {/* Left Virtual Thumbstick for Android / Touch */}
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          activePointer.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointer.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        className="w-24 h-24 rounded-full border-2 border-sky-400/45 bg-slate-950/65 flex items-center justify-center pointer-events-auto touch-none"
        aria-label="Direcional virtual de movimento"
      >
        <div
          className="w-10 h-10 rounded-full bg-sky-400/80 border border-white/60 shadow-lg"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right Thumb Action Triggers (SCAN & HACK) */}
      <div className="flex items-center gap-2.5 pointer-events-auto">
        <button
          type="button"
          onClick={onScan}
          aria-label="Ativar Drone Scan"
          className="w-14 h-14 rounded-full hud-surface border-sky-400/60 text-sky-300 flex flex-col items-center justify-center gap-0.5 active:scale-95 cursor-pointer"
        >
          <Radar className="w-5 h-5" />
          <span className="text-[10px] font-mono-tech font-bold">SCAN</span>
        </button>

        <button
          type="button"
          onClick={onHack}
          aria-label="Hackear alvo próximo"
          className={`w-16 h-16 rounded-full border-2 flex flex-col items-center justify-center gap-0.5 active:scale-95 cursor-pointer ${
            hasTarget
              ? 'bg-amber-400 border-amber-200 text-slate-950'
              : 'hud-surface border-slate-600 text-slate-300'
          }`}
        >
          <Terminal className="w-5 h-5" />
          <span className="text-[10px] font-mono-tech font-bold">HACK</span>
        </button>
      </div>
    </div>
  );
};
