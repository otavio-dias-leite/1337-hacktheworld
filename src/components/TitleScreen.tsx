import React, { useEffect } from 'react';
import { ShieldCheck, LogIn, Play, User as UserIcon } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { PlayerProfile } from '../game/types';
import { HAT_META } from '../game/rules';

interface TitleScreenProps {
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  profile: PlayerProfile;
  onStart: () => void;
  onGoogleLogin: () => void;
  onLogout: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  user,
  authLoading,
  authError,
  profile,
  onStart,
  onGoogleLogin,
  onLogout,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'BUTTON') return;
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  const hat = HAT_META[profile.hatRank];

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between p-6 sm:p-10 md:p-14 pointer-events-none"
      style={{
        background:
          'linear-gradient(90deg, rgba(7,11,18,0.92) 0%, rgba(7,11,18,0.68) 42%, rgba(7,11,18,0.12) 78%, rgba(7,11,18,0.32) 100%)',
      }}
    >
      {/* Top quiet brand / account row */}
      <div className="flex items-center justify-between gap-4 pointer-events-auto">
        <div className="flex items-center gap-3 text-xs text-slate-300 font-mono-tech">
          <span className="text-sky-400 font-semibold">ILHA TECH CITY</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>PIXEL ART 32 BITS</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>VOXEL MMO 3D</span>
        </div>

        {user ? (
          <div className="flex items-center gap-3 hud-surface rounded-lg px-3.5 py-2 text-xs">
            <UserIcon className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-slate-100 font-medium truncate max-w-[160px]">
              {profile.handle}
            </span>
            <span style={{ color: hat.color }} className="font-mono-tech font-semibold">
              {hat.label}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="text-slate-400 hover:text-white underline ml-1 cursor-pointer"
            >
              Sair
            </button>
          </div>
        ) : null}
      </div>

      {/* Asymmetric Left Third Title Lockup over calm negative space */}
      <div className="max-w-xl my-auto pointer-events-auto">
        {/* Bespoke inline SVG Title Lockup */}
        <svg
          viewBox="0 0 540 132"
          className="w-full max-w-[460px] h-auto mb-5"
          role="img"
          aria-label="1337: Hack The World"
        >
          <defs>
            <linearGradient id="accentBar" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          {/* Geometric optical reticle emblem */}
          <g transform="translate(8, 12)">
            <polygon
              points="36,2 68,20 68,56 36,74 4,56 4,20"
              fill="rgba(14, 165, 233, 0.14)"
              stroke="#38bdf8"
              strokeWidth="2.5"
            />
            <polygon
              points="36,15 55,26 55,50 36,61 17,50 17,26"
              fill="none"
              stroke="#f59e0b"
              strokeWidth="1.5"
            />
            <circle cx="36" cy="38" r="6" fill="#38bdf8" />
            <line x1="36" y1="2" x2="36" y2="15" stroke="#38bdf8" strokeWidth="2" />
            <line x1="36" y1="61" x2="36" y2="74" stroke="#38bdf8" strokeWidth="2" />
          </g>

          <text
            x="92"
            y="64"
            fill="#f8fafc"
            fontFamily="Silkscreen, monospace"
            fontWeight="700"
            fontSize="56"
            letterSpacing="2"
          >
            1337
          </text>
          <rect x="94" y="76" width="240" height="4" fill="url(#accentBar)" />
          <text
            x="94"
            y="108"
            fill="#cbd5e1"
            fontFamily="Silkscreen, monospace"
            fontWeight="700"
            fontSize="22"
            letterSpacing="2"
          >
            HACK THE WORLD
          </text>
        </svg>

        <p className="text-slate-300 text-sm sm:text-base leading-relaxed mb-7 max-w-md">
          Explore a ilha sombria de Tech City sob chuva em pixel art 32 bits. Dirija carros,
          pilote drones e carrinhos RC, escale prédios, monte armas na bancada 3D e entre no
          seu quarto hacker para operar o PC.
        </p>

        {/* Primary Action Cluster (<= 3 menu actions) */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-lg bg-sky-500 hover:bg-sky-400 active:scale-[0.99] text-slate-950 font-display font-bold text-base tracking-wide transition-colors cursor-pointer shadow-lg shadow-sky-950/50 whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            Entrar no Mundo
          </button>

          {!user && (
            <button
              type="button"
              onClick={onGoogleLogin}
              disabled={authLoading}
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-lg hud-surface hover:border-sky-400/60 text-slate-100 font-medium text-sm transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4 text-sky-400" />
              {authLoading ? 'Conectando...' : 'Entrar com Google'}
            </button>
          )}
        </div>

        {authError && (
          <p className="mt-3 text-xs text-rose-400 max-w-md" role="alert">
            {authError}
          </p>
        )}

        <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            {user
              ? 'Conta Google conectada · Progresso, quarto e missões sincronizados na nuvem.'
              : 'Autenticação segura via Firebase Google · Também jogável no modo visitante.'}
          </span>
        </div>
      </div>

      {/* Bottom flat borderless control hint line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200 font-mono-tech hud-text-shadow">
        <span>
          WASD Mover · Space Pular/Escalar · F Dirigir · 6 Drone · 7 RC · B Armas · X Tiro · Scroll Zoom
        </span>
        <span className="text-slate-200 hud-text-shadow">32-Bit Audio · PC &amp; Android</span>
      </div>
    </div>
  );
};
