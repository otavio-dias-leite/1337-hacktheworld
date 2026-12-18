import React, { useRef, useState } from 'react';
import { ArrowUp, Car, Crosshair, Radar, Terminal } from 'lucide-react';

interface TouchJoystickProps {
  onMove: (x: number, z: number) => void;
  onScan: () => void;
  onHack: () => void;
  onJump: () => void;
  onFire: () => void;
  onToggleVehicle: () => void;
  hasTarget: boolean;
  canDrive: boolean;
  isPiloting: boolean;
}

export const TouchJoystick: React.FC<TouchJoystickProps> = ({
  onMove,
  onScan,
  onHack,
  onJump,
  onFire,
  onToggleVehicle,
  hasTarget,
  canDrive,
  isPiloting,
}) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointer = useRef<number | null>(null);
  const maxR = 34;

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
    <div className="md:hidden fixed inset-x-0 bottom-16 px-3.5 flex items-end justify-between pointer-events-none z-20">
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
        className="w-24 h-24 border-2 border-sky-400/55 bg-slate-950/70 flex items-center justify-center pointer-events-auto touch-none"
        aria-label="Direcional virtual de movimento"
      >
        <div
          className="w-10 h-10 bg-sky-400/85 border-2 border-white/70 shadow-lg"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right Thumb Action Cluster (PULAR, TIRO, DIRIGIR, SCAN, HACK) */}
      <div className="flex flex-col items-end gap-2 pointer-events-auto">
        <div className="flex items-center gap-2">
          {canDrive && (
            <button
              type="button"
              onClick={onToggleVehicle}
              aria-label={isPiloting ? 'Sair do veículo' : 'Dirigir veículo'}
              className="w-12 h-12 hud-surface border-amber-400 text-amber-300 flex flex-col items-center justify-center active:scale-95 cursor-pointer"
            >
              <Car className="w-4 h-4" />
              <span className="text-[8px] font-mono-tech font-bold">
                {isPiloting ? 'SAIR' : 'CARRO'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onFire}
            aria-label="Atirar arma"
            className="w-12 h-12 hud-surface border-rose-400/70 text-rose-300 flex flex-col items-center justify-center active:scale-95 cursor-pointer"
          >
            <Crosshair className="w-4 h-4" />
            <span className="text-[8px] font-mono-tech font-bold">TIRO</span>
          </button>
          <button
            type="button"
            onClick={onJump}
            aria-label="Pular ou escalar"
            className="w-12 h-12 hud-surface border-emerald-400/70 text-emerald-300 flex flex-col items-center justify-center active:scale-95 cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" />
            <span className="text-[8px] font-mono-tech font-bold">PULAR</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onScan}
            aria-label="Ativar Drone Scan"
            className="w-13 h-13 hud-surface border-sky-400/70 text-sky-300 flex flex-col items-center justify-center gap-0.5 active:scale-95 cursor-pointer"
          >
            <Radar className="w-4 h-4" />
            <span className="text-[9px] font-mono-tech font-bold">SCAN</span>
          </button>

          <button
            type="button"
            onClick={onHack}
            aria-label="Hackear alvo próximo"
            className={`w-15 h-15 border-2 flex flex-col items-center justify-center gap-0.5 active:scale-95 cursor-pointer ${
              hasTarget
                ? 'bg-amber-400 border-amber-200 text-slate-950'
                : 'hud-surface border-slate-600 text-slate-300'
            }`}
          >
            <Terminal className="w-5 h-5" />
            <span className="text-[9px] font-mono-tech font-bold">HACK</span>
          </button>
        </div>
      </div>
    </div>
  );
};
