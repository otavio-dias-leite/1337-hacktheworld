import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Cpu,
  Heart,
  Home,
  MessageSquare,
  Monitor,
  Printer,
  Send,
  ShoppingBag,
  Users,
  Wifi,
  Wrench,
} from 'lucide-react';
import type {
  GuestbookEntry,
  PlayerProfile,
  RoomHardwareItem,
  RoomTheme,
  WorldView,
} from '../game/types';
import { computeHardwareBonuses, HARDWARE_CATALOG, HAT_META } from '../game/rules';

interface RoomOverlayProps {
  view: Exclude<WorldView, 'city'>;
  myProfile: PlayerProfile;
  visitingProfile: PlayerProfile | null;
  allPlayers: PlayerProfile[];
  guestbook: GuestbookEntry[];
  isSignedIn: boolean;
  onReturnToCity: () => void;
  onSelectMyRoom: () => void;
  onVisitPlayerRoom: (player: PlayerProfile) => void;
  onBuyHardware: (item: RoomHardwareItem) => void;
  onChangeTheme: (theme: RoomTheme) => void;
  onGiveKudos: (player: PlayerProfile) => void;
  onPostGuestbook: (roomOwnerId: string, message: string) => void;
  onOpenRoomPc: () => void;
  onOpenWorkbench: () => void;
}

const THEMES: Array<{ id: RoomTheme; label: string; color: string }> = [
  { id: 'slate', label: 'Ciano GridOS', color: '#38bdf8' },
  { id: 'amber', label: 'Âmbar Fab', color: '#f59e0b' },
  { id: 'emerald', label: 'Esmeralda', color: '#10b981' },
  { id: 'crimson', label: 'Carmesim', color: '#f43f5e' },
];

export const RoomOverlay: React.FC<RoomOverlayProps> = ({
  view,
  myProfile,
  visitingProfile,
  allPlayers,
  guestbook,
  isSignedIn,
  onReturnToCity,
  onSelectMyRoom,
  onVisitPlayerRoom,
  onBuyHardware,
  onChangeTheme,
  onGiveKudos,
  onPostGuestbook,
  onOpenRoomPc,
  onOpenWorkbench,
}) => {
  const [tab, setTab] = useState<'shop' | 'visit' | 'guestbook'>(
    view === 'visit_room' ? 'visit' : 'shop',
  );
  const [noteInput, setNoteInput] = useState('');
  const [kudosSentFor, setKudosSentFor] = useState<string | null>(null);

  const displayedProfile = view === 'visit_room' && visitingProfile ? visitingProfile : myProfile;
  const isMyRoom = view === 'my_room' || displayedProfile.uid === myProfile.uid;
  const hat = HAT_META[displayedProfile.hatRank];
  const bonuses = computeHardwareBonuses(displayedProfile.roomItems);
  const ownedSet = new Set(myProfile.roomItems);

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed) return;
    onPostGuestbook(displayedProfile.uid, trimmed);
    setNoteInput('');
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Room Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onReturnToCity}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar à Cidade
          </button>

          <div className="hud-surface rounded-lg px-4 py-2">
            <div className="flex items-center gap-2">
              <Home className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="font-display font-bold text-sm sm:text-base text-slate-50">
                {isMyRoom ? 'Meu Quarto Hacker' : `Quarto de ${displayedProfile.handle}`}
              </span>
              <span
                className="text-xs font-mono-tech font-bold"
                style={{ color: hat.color }}
              >
                {hat.label}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 font-mono-tech">
              WASD andar no quarto · Space pular · Clique no PC ou [E] para usar o 1337-OS · Visão +{bonuses.visionBonus.toFixed(1)}m
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs">
          <button
            type="button"
            onClick={onOpenRoomPc}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 pixel-btn bg-emerald-500 hover:bg-emerald-400 border-emerald-300 text-slate-950 font-display font-bold text-xs cursor-pointer whitespace-nowrap"
          >
            <Monitor className="w-4 h-4" />
            Usar PC [E]
          </button>
          <button
            type="button"
            onClick={onOpenWorkbench}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 pixel-btn bg-amber-400 hover:bg-amber-300 border-amber-200 text-slate-950 font-display font-bold text-xs cursor-pointer whitespace-nowrap"
          >
            <Wrench className="w-4 h-4" />
            Bancada [B]
          </button>
          <div className="flex items-center gap-2 hud-surface px-3.5 py-2">
            <span className="text-slate-400">CR</span>
            <span className="text-amber-400 font-bold text-sm">
              {myProfile.credits.toLocaleString('pt-BR')}
            </span>
            {!isMyRoom && (
              <button
                type="button"
                onClick={onSelectMyRoom}
                className="ml-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-sans font-medium cursor-pointer whitespace-nowrap"
              >
                Meu Quarto
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Right/Center Compact Interactive Drawer (keeps central 3D room visible!) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pointer-events-none">
        {/* Room Theme & Kudos Quick Strip */}
        <div className="hud-surface rounded-xl p-3.5 pointer-events-auto max-w-sm">
          {isMyRoom ? (
            <div className="space-y-2">
              <div className="text-xs text-slate-400 font-medium">
                Iluminação LED do Quarto
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChangeTheme(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      myProfile.roomTheme === t.id
                        ? 'bg-slate-800 border-sky-400 text-white'
                        : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <span
                      className="inline-block w-2 h-2 rounded-full mr-1.5"
                      style={{ backgroundColor: t.color }}
                    />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-display font-bold text-slate-100">
                    {displayedProfile.handle} · Nível {displayedProfile.level}
                  </div>
                  <div className="text-xs text-slate-400">
                    {displayedProfile.bio || 'Operador da malha urbana 1337.'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={kudosSentFor === displayedProfile.uid}
                  onClick={() => {
                    onGiveKudos(displayedProfile);
                    setKudosSentFor(displayedProfile.uid);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-300 text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Heart className="w-3.5 h-3.5" />
                  Kudos ({displayedProfile.roomKudos})
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Main Right-Side Docked Panel: Hardware Shop / Visit Rooms / Guestbook */}
        <div className="hud-surface rounded-xl w-full lg:w-[450px] max-h-[54vh] flex flex-col overflow-hidden pointer-events-auto">
          <div className="flex items-center gap-1 p-1.5 border-b border-slate-800 bg-slate-950/60">
            <button
              type="button"
              onClick={() => setTab('shop')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'shop'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Loja de Hardware
            </button>
            <button
              type="button"
              onClick={() => setTab('visit')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'visit'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Visitar Quartos ({allPlayers.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('guestbook')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'guestbook'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Recados
            </button>
          </div>

          <div className="p-3.5 overflow-y-auto slim-scroll space-y-2.5">
            {tab === 'shop' && (
              <>
                {HARDWARE_CATALOG.filter((i) => i.price > 0).map((item) => {
                  const isOwned = ownedSet.has(item.id);
                  const canAfford = myProfile.credits >= item.price;
                  const CatIcon =
                    item.category === 'printer3d'
                      ? Printer
                      : item.category === 'network'
                        ? Wifi
                        : Cpu;

                  return (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 p-3 rounded-lg bg-slate-900/80 border border-slate-800"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <CatIcon
                            className="w-4 h-4 shrink-0"
                            style={{ color: item.accentColor }}
                          />
                          <span className="font-semibold text-sm text-slate-100 truncate">
                            {item.name}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 leading-snug">
                          {item.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tech text-sky-300">
                          {item.visionBonus > 0 && <span>+{item.visionBonus}m Visão</span>}
                          {item.ramBonus > 0 && <span>+{item.ramBonus} RAM</span>}
                          {item.puzzleTimeBonus > 0 && <span>+{item.puzzleTimeBonus}s Puzzle</span>}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {isOwned ? (
                          <span className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-semibold">
                            <Check className="w-3.5 h-3.5" />
                            Instalado
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyHardware(item)}
                            className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-mono-tech font-bold text-xs cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            {item.price} CR
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </>
            )}

            {tab === 'visit' && (
              <>
                {allPlayers.map((p) => {
                  const pHat = HAT_META[p.hatRank];
                  const active = displayedProfile.uid === p.uid;
                  return (
                    <div
                      key={p.uid}
                      className={`flex items-center justify-between gap-3 p-3 rounded-lg border ${
                        active
                          ? 'bg-sky-950/40 border-sky-400/60'
                          : 'bg-slate-900/80 border-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-display font-bold text-sm text-slate-100 truncate">
                            {p.handle}
                          </span>
                          <span
                            className="text-[11px] font-mono-tech font-semibold"
                            style={{ color: pHat.color }}
                          >
                            {pHat.label}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 font-mono-tech">
                          LVL {p.level} · {p.roomItems.length} itens 3D · {p.roomKudos} kudos
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onVisitPlayerRoom(p)}
                        className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-sky-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {active ? 'Visitando' : 'Visitar Quarto'}
                      </button>
                    </div>
                  );
                })}
              </>
            )}

            {tab === 'guestbook' && (
              <div className="space-y-3">
                <form onSubmit={handleSubmitNote} className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    maxLength={140}
                    placeholder={
                      isSignedIn
                        ? 'Deixe um recado neste quarto...'
                        : 'Deixe um recado local (entre com Google para salvar online)...'
                    }
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    aria-label="Enviar recado"
                    className="px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>

                {guestbook.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">
                    Nenhum recado neste quarto ainda. Seja o primeiro a assinar!
                  </p>
                ) : (
                  guestbook.map((g) => (
                    <div
                      key={g.id}
                      className="p-2.5 rounded-lg bg-slate-900/75 border border-slate-800 text-xs"
                    >
                      <span className="font-semibold text-sky-300">{g.visitorHandle}: </span>
                      <span className="text-slate-200">{g.message}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
