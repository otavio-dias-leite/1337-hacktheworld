import React, { useState } from 'react';
import { Cpu, Globe, Monitor, Terminal, Wrench, X, Zap } from 'lucide-react';
import type { PlayerProfile } from '../game/types';
import { computeHardwareBonuses, HAT_META } from '../game/rules';
import { soundEngine } from '../game/sound';

interface RoomPcModalProps {
  profile: PlayerProfile;
  isMyRoom: boolean;
  onMineCredits: (amount: number) => void;
  onOpenWorkbench: () => void;
  onOpenMissions: () => void;
  onClose: () => void;
}

export const RoomPcModal: React.FC<RoomPcModalProps> = ({
  profile,
  isMyRoom,
  onMineCredits,
  onOpenWorkbench,
  onOpenMissions,
  onClose,
}) => {
  const [cmdInput, setCmdInput] = useState('');
  const [mineCooldown, setMineCooldown] = useState(false);
  const [lines, setLines] = useState<string[]>([
    '1337-OS v9.4 // TECH CITY TERMINAL WORKSTATION',
    `USUÁRIO: ${profile.handle} [${HAT_META[profile.hatRank].shortTag}] · LVL ${profile.level}`,
    'Digite "help" para ver comandos disponíveis ou use os aplicativos ao lado.',
  ]);

  const bonuses = computeHardwareBonuses(profile.roomItems);

  const runCommand = (raw: string) => {
    const cmd = raw.trim().toLowerCase();
    if (!cmd) return;
    const out: string[] = [`> ${raw}`];

    if (cmd === 'help') {
      out.push(
        'Comandos: whoami | status | scan | mine | arsenal | missoes | clear',
      );
    } else if (cmd === 'whoami') {
      out.push(
        `${profile.handle} · ${HAT_META[profile.hatRank].label} · ${profile.credits} CR · ${profile.hackedCount} invasões`,
      );
    } else if (cmd === 'status') {
      out.push(
        `PC Tier ${bonuses.computerTier} | Visão +${bonuses.visionBonus}m | RAM +${bonuses.ramBonus} | Impressora 3D: ${bonuses.has3DPrinter ? 'ATIVA' : 'AUSENTE'}`,
      );
    } else if (cmd === 'scan') {
      out.push(
        'Varredura da Ilha Tech City: 10 Câmeras GridOS · 8 Veículos · 5 Torretas · Chuva pesada detectada.',
      );
    } else if (cmd === 'mine') {
      if (!isMyRoom) {
        out.push('Acesso negado: você só pode minerar créditos no seu próprio PC!');
      } else if (mineCooldown) {
        out.push('GPU resfriando... aguarde 4 segundos antes de minerar outro bloco.');
      } else {
        const reward = 25 + bonuses.computerTier * 15;
        onMineCredits(reward);
        setMineCooldown(true);
        window.setTimeout(() => setMineCooldown(false), 4000);
        out.push(`Bloco validado com sucesso! +${reward} CR creditados na sua conta.`);
      }
    } else if (cmd === 'arsenal') {
      onClose();
      onOpenWorkbench();
      return;
    } else if (cmd === 'missoes') {
      onClose();
      onOpenMissions();
      return;
    } else if (cmd === 'clear') {
      setLines(['Terminal limpo. Digite "help" para comandos.']);
      return;
    } else {
      out.push(`Comando não reconhecido: "${cmd}". Digite "help".`);
    }

    soundEngine.uiClick();
    setLines((prev) => [...prev.slice(-14), ...out]);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Computador Pessoal 1337-OS"
    >
      <div className="w-full max-w-3xl hud-surface border-sky-400/70 overflow-hidden shadow-2xl">
        {/* Monitor Bezel Header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-950 border-b-2 border-slate-800">
          <div className="flex items-center gap-2 text-xs font-display text-sky-400">
            <Monitor className="w-4 h-4" />
            <span>1337-OS WORKSTATION · {profile.handle}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Desligar tela do PC"
            className="w-8 h-8 border-2 border-slate-700 bg-slate-900 hover:border-rose-400 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Desktop Screen */}
        <div className="grid grid-cols-1 md:grid-cols-12 bg-[#060c16]">
          {/* Quick App Icons */}
          <div className="md:col-span-4 p-3 border-b-2 md:border-b-0 md:border-r-2 border-slate-800 space-y-2">
            <div className="text-[10px] font-display text-slate-400">APLICATIVOS DO PC</div>

            {isMyRoom && (
              <button
                type="button"
                disabled={mineCooldown}
                onClick={() => runCommand('mine')}
                className="w-full pixel-btn p-2.5 bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/70 text-left text-xs text-amber-200 flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <div className="font-bold">Minerar Créditos</div>
                  <div className="text-[10px] text-amber-300/80">
                    +{25 + bonuses.computerTier * 15} CR (Tier {bonuses.computerTier})
                  </div>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWorkbench();
              }}
              className="w-full pixel-btn p-2.5 bg-sky-500/20 hover:bg-sky-500/30 border-sky-400/70 text-left text-xs text-sky-200 flex items-center gap-2 cursor-pointer"
            >
              <Wrench className="w-4 h-4 text-sky-400 shrink-0" />
              <div>
                <div className="font-bold">Bancada de Armas 3D</div>
                <div className="text-[10px] text-sky-300/80">Montar, desmontar e equipar</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMissions();
              }}
              className="w-full pixel-btn p-2.5 bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/60 text-left text-xs text-emerald-200 flex items-center gap-2 cursor-pointer"
            >
              <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <div className="font-bold">Rede de Missões Online</div>
                <div className="text-[10px] text-emerald-300/80">Raids cooperativas em Tech City</div>
              </div>
            </button>

            <div className="p-2.5 bg-slate-950 border border-slate-800 text-[11px] font-mono-tech text-slate-300 space-y-1">
              <div className="flex items-center gap-1.5 text-sky-400 font-bold">
                <Cpu className="w-3.5 h-3.5" /> HARDWARE ATIVO
              </div>
              <div>Itens 3D: {profile.roomItems.length}</div>
              <div>Bônus Visão: +{bonuses.visionBonus.toFixed(1)}m</div>
              <div>Bônus RAM: +{bonuses.ramBonus}</div>
            </div>
          </div>

          {/* Interactive Shell Terminal */}
          <div className="md:col-span-8 p-3 flex flex-col h-[320px]">
            <div className="flex items-center gap-1.5 text-[10px] font-display text-emerald-400 mb-2">
              <Terminal className="w-3.5 h-3.5" />
              <span>ROOT@TECHCITY-1337:~#</span>
            </div>

            <div className="flex-1 overflow-y-auto slim-scroll bg-black/70 border-2 border-slate-800 p-2.5 font-mono-tech text-xs text-emerald-300 space-y-1">
              {lines.map((ln, idx) => (
                <div key={idx} className={ln.startsWith('>') ? 'text-sky-300' : ''}>
                  {ln}
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runCommand(cmdInput);
                setCmdInput('');
              }}
              className="mt-2 flex gap-2"
            >
              <input
                type="text"
                value={cmdInput}
                onChange={(e) => setCmdInput(e.target.value)}
                placeholder='Digite um comando (ex: help, scan, mine)...'
                className="flex-1 px-2.5 py-2 bg-slate-950 border-2 border-slate-700 text-xs text-emerald-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                className="pixel-btn px-3.5 py-2 bg-sky-500 border-sky-300 text-slate-950 font-display font-bold text-xs cursor-pointer"
              >
                RUN
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
