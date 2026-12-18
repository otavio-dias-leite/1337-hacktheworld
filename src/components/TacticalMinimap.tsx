import React from 'react';
import type { HackableEntity, PlayerProfile } from '../game/types';

interface TacticalMinimapProps {
  playerX: number;
  playerZ: number;
  playerHeading: number;
  visionRadius: number;
  entities: HackableEntity[];
  onlinePlayers?: PlayerProfile[];
}

export const TacticalMinimap: React.FC<TacticalMinimapProps> = ({
  playerX,
  playerZ,
  playerHeading,
  visionRadius,
  entities,
  onlinePlayers = [],
}) => {
  const size = 152;
  const half = size / 2;
  const viewSpan = 56; // Player-centered +/- 56m radar window across the huge 168m city!
  const scale = (half - 6) / viewSpan;

  const toMap = (wx: number, wz: number) => ({
    mx: half + (wx - playerX) * scale,
    my: half + (wz - playerZ) * scale,
  });

  const raid = toMap(8.5, -45.5);
  const park = toMap(23, 23);
  const pRadPx = Math.min(half - 6, visionRadius * scale);
  const headingDeg = (Math.PI - playerHeading) * (180 / Math.PI);

  const linkedCameras = entities.filter((e) => e.kind === 'camera' && e.hacked);
  const avenues = [-46, 0, 46];

  return (
    <div
      className="relative rounded-full overflow-hidden border-2 border-sky-400/55 shadow-xl"
      style={{
        width: size,
        height: size,
        background: '#0b1420',
      }}
      aria-label="Radar Tático da Cidade"
    >
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full block">
        <defs>
          <clipPath id="radarClip">
            <circle cx={half} cy={half} r={half - 2} />
          </clipPath>
        </defs>

        <g clipPath="url(#radarClip)">
          {/* Dark Ocean Surrounding Tech City Island */}
          <rect x="0" y="0" width={size} height={size} fill="#051326" />
          {/* Tech City Concrete Island Landmass (+/-84m) */}
          <rect
            x={half + (-84 - playerX) * scale}
            y={half + (-84 - playerZ) * scale}
            width={168 * scale}
            height={168 * scale}
            fill="#0a111d"
            stroke="#38bdf8"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />

          {/* Parque BitVerde Lawn Marker */}
          <rect
            x={park.mx - 12 * scale}
            y={park.my - 12 * scale}
            width={24 * scale}
            height={24 * scale}
            fill="rgba(34, 197, 94, 0.22)"
          />

          {/* 3x3 Multi-District Avenues Grid */}
          {avenues.map((a) => {
            const vx = half + (a - playerX) * scale;
            const hz = half + (a - playerZ) * scale;
            return (
              <g key={a}>
                <rect x={vx - 7 * scale} y="0" width={14 * scale} height={size} fill="#182638" />
                <rect x="0" y={hz - 7 * scale} width={size} height={14 * scale} fill="#182638" />
                <line
                  x1={vx}
                  y1="0"
                  x2={vx}
                  y2={size}
                  stroke="rgba(148,163,184,0.2)"
                  strokeDasharray="3 3"
                />
                <line
                  x1="0"
                  y1={hz}
                  x2={size}
                  y2={hz}
                  stroke="rgba(148,163,184,0.2)"
                  strokeDasharray="3 3"
                />
              </g>
            );
          })}

          {/* Hacked CCTV Camera Expanded Vision Zones */}
          {linkedCameras.map((cam) => {
            const cp = toMap(cam.x, cam.z);
            return (
              <circle
                key={`fov_${cam.id}`}
                cx={cp.mx}
                cy={cp.my}
                r={cam.visionRange * scale}
                fill="rgba(34, 211, 238, 0.16)"
                stroke="rgba(34, 211, 238, 0.55)"
                strokeWidth="1"
              />
            );
          })}

          {/* Player Personal Vision Circle */}
          <circle
            cx={half}
            cy={half}
            r={pRadPx}
            fill="rgba(56, 189, 248, 0.15)"
            stroke="rgba(125, 211, 252, 0.65)"
            strokeWidth="1.2"
          />

          {/* Visible Hackable Entities */}
          {entities.map((ent) => {
            const ep = toMap(ent.x, ent.z);
            const fill =
              ent.kind === 'camera'
                ? ent.hacked
                  ? '#22d3ee'
                  : '#f59e0b'
                : ent.kind === 'turret'
                  ? ent.hackState === 'friendly'
                    ? '#38bdf8'
                    : '#f43f5e'
                  : ent.kind === 'car'
                    ? '#cbd5e1'
                    : ent.kind === 'terminal'
                      ? '#34d399'
                      : '#a78bfa';
            return (
              <circle
                key={ent.id}
                cx={ep.mx}
                cy={ep.my}
                r={ent.kind === 'camera' ? 3.2 : 2.4}
                fill={fill}
                stroke="#090d14"
                strokeWidth="0.8"
              />
            );
          })}

          {/* Online MMO Players on Radar */}
          {onlinePlayers.map((op) => {
            const mp = toMap(op.posX, op.posZ);
            return (
              <circle
                key={op.uid}
                cx={mp.mx}
                cy={mp.my}
                r={3}
                fill="#34d399"
                stroke="#090d14"
                strokeWidth="1"
              />
            );
          })}

          {/* Golden Raid Event Beacon */}
          <polygon
            points={`${raid.mx},${raid.my - 5} ${raid.mx + 4.5},${raid.my} ${raid.mx},${raid.my + 5} ${raid.mx - 4.5},${raid.my}`}
            fill="#fbbf24"
            stroke="#090d14"
            strokeWidth="1"
          />

          {/* Player Center Arrow */}
          <g transform={`translate(${half}, ${half}) rotate(${headingDeg})`}>
            <polygon
              points="0,-6 4.5,5 0,2.5 -4.5,5"
              fill="#f8fafc"
              stroke="#0284c7"
              strokeWidth="1"
            />
          </g>
        </g>

        <circle
          cx={half}
          cy={half}
          r={half - 2}
          fill="none"
          stroke="rgba(56,189,248,0.45)"
          strokeWidth="1.5"
        />
        <text
          x={half}
          y="12"
          textAnchor="middle"
          fill="#7dd3fc"
          fontSize="9"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          N
        </text>
      </svg>
    </div>
  );
};
