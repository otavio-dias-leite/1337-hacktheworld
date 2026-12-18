import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  Car,
  Cpu,
  KeyRound,
  Radio,
  ShieldAlert,
  Smartphone,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import type { HackIntent, HackableEntity } from '../game/types';
import {
  answerPortChallenge,
  attemptTimingLock,
  createHackPuzzle,
  getOpenDirections,
  rotateCircuitNode,
  selectHexCell,
  submitDecryptGuess,
  tuneSignal,
  type ActiveHackPuzzle,
  type PipeShape,
  type SignalPuzzleState,
} from '../game/puzzles';
import { soundEngine } from '../game/sound';

interface HackTerminalModalProps {
  entity: HackableEntity;
  puzzleTimeBonus: number;
  timeMultiplier: number;
  onSuccess: (entity: HackableEntity, intent: HackIntent, usedScript: boolean) => void;
  onClose: () => void;
}

const INTENT_OPTIONS: Array<{
  id: Exclude<HackIntent, 'script'>;
  label: string;
  hatTag: string;
  desc: string;
  color: string;
}> = [
  {
    id: 'white',
    label: 'Auditoria / Patch',
    hatTag: 'White Hat',
    desc: 'Corrige falha autorizada · Torretas aliadas',
    color: '#38bdf8',
  },
  {
    id: 'grey',
    label: 'Invasão Silenciosa',
    hatTag: 'Grey Hat',
    desc: 'Acesso sem danos · Sem aumentar alerta',
    color: '#cbd5e1',
  },
  {
    id: 'black',
    label: 'Drenar / Sabotar',
    hatTag: 'Black Hat',
    desc: '+35% créditos · Eleva resposta de segurança',
    color: '#fb7185',
  },
];

function PipeGraphic({
  shape,
  rotation,
  powered,
}: {
  shape: PipeShape;
  rotation: number;
  powered: boolean;
}) {
  const dirs = getOpenDirections(shape, rotation);
  const stroke = powered ? '#22d3ee' : '#64748b';
  return (
    <svg viewBox="0 0 60 60" className="w-full h-full">
      {dirs.includes(0) && (
        <line x1="30" y1="30" x2="30" y2="2" stroke={stroke} strokeWidth="9" strokeLinecap="round" />
      )}
      {dirs.includes(1) && (
        <line x1="30" y1="30" x2="58" y2="30" stroke={stroke} strokeWidth="9" strokeLinecap="round" />
      )}
      {dirs.includes(2) && (
        <line x1="30" y1="30" x2="30" y2="58" stroke={stroke} strokeWidth="9" strokeLinecap="round" />
      )}
      {dirs.includes(3) && (
        <line x1="30" y1="30" x2="2" y2="30" stroke={stroke} strokeWidth="9" strokeLinecap="round" />
      )}
      <circle cx="30" cy="30" r="8" fill={powered ? '#38bdf8' : '#334155'} stroke="#0f172a" strokeWidth="2" />
    </svg>
  );
}

function SignalScopeSvg({ puzzle }: { puzzle: SignalPuzzleState }) {
  const buildWave = (freq: number, phase: number) => {
    const pts: string[] = [];
    for (let x = 0; x <= 320; x += 6) {
      const t = (x / 320) * Math.PI * 2 * freq + (phase / 8) * Math.PI * 2;
      const y = 44 + Math.sin(t) * 28;
      pts.push(`${x},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <svg
      viewBox="0 0 320 88"
      className="w-full h-24 rounded-lg bg-slate-950 border border-slate-800"
      aria-label="Osciloscópio de frequência RF"
    >
      <line x1="0" y1="44" x2="320" y2="44" stroke="rgba(148,163,184,0.18)" strokeDasharray="4 4" />
      <polyline
        fill="none"
        stroke="#f59e0b"
        strokeWidth="2.5"
        strokeDasharray="5 3"
        points={buildWave(puzzle.targetFreq, puzzle.targetPhase)}
      />
      <polyline
        fill="none"
        stroke={puzzle.matchPct >= 95 ? '#34d399' : '#38bdf8'}
        strokeWidth="3"
        points={buildWave(puzzle.currentFreq, puzzle.currentPhase)}
      />
    </svg>
  );
}

export const HackTerminalModal: React.FC<HackTerminalModalProps> = ({
  entity,
  puzzleTimeBonus,
  timeMultiplier,
  onSuccess,
  onClose,
}) => {
  const seed = useMemo(() => {
    let h = 17;
    for (let i = 0; i < entity.id.length; i++) {
      h = (h * 31 + entity.id.charCodeAt(i)) % 997;
    }
    return h;
  }, [entity.id]);

  const [intent, setIntent] = useState<Exclude<HackIntent, 'script'>>(
    entity.kind === 'camera' ? 'grey' : 'white',
  );
  const [puzzle, setPuzzle] = useState<ActiveHackPuzzle>(() =>
    createHackPuzzle(entity.puzzleKind, seed, entity.difficulty),
  );
  const totalSeconds = Math.round((36 + puzzleTimeBonus) * timeMultiplier);
  const [timeLeft, setTimeLeft] = useState<number>(totalSeconds);
  const [failed, setFailed] = useState(false);

  // Timing mini-game oscillating cursor (0..100)
  const [timingCursor, setTimingCursor] = useState(12);
  const timingDirRef = useRef(1);

  // Decrypt mini-game draft guess slots
  const [decryptDraft, setDecryptDraft] = useState<string[]>([]);

  useEffect(() => {
    if (puzzle.solved || failed) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setFailed(true);
          soundEngine.puzzleError();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [puzzle.solved, failed]);

  // Smooth oscillating bar for Timing mini-game
  useEffect(() => {
    if (puzzle.kind !== 'timing' || puzzle.solved || failed) return;
    const stage = puzzle.stages[puzzle.currentStage];
    const speed = stage?.speed ?? 75;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTimingCursor((prev) => {
        let next = prev + timingDirRef.current * speed * dt;
        if (next >= 98) {
          next = 98;
          timingDirRef.current = -1;
        } else if (next <= 2) {
          next = 2;
          timingDirRef.current = 1;
        }
        return next;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [puzzle, failed]);

  useEffect(() => {
    if (puzzle.solved) {
      const done = window.setTimeout(() => {
        onSuccess(entity, intent, false);
      }, 280);
      return () => window.clearTimeout(done);
    }
  }, [puzzle.solved, entity, intent, onSuccess]);

  const KindIcon =
    entity.kind === 'camera'
      ? Camera
      : entity.kind === 'turret'
        ? ShieldAlert
        : entity.kind === 'car'
          ? Car
          : entity.kind === 'phone'
            ? Smartphone
            : Terminal;

  const handleScriptKiddieBypass = () => {
    soundEngine.hackSuccess('script');
    onSuccess(entity, 'script', true);
  };

  const handleRetry = () => {
    setPuzzle(createHackPuzzle(entity.puzzleKind, seed + 1, entity.difficulty));
    setDecryptDraft([]);
    setTimeLeft(totalSeconds);
    setFailed(false);
  };

  const handleTimingInject = () => {
    if (puzzle.kind !== 'timing') return;
    const next = attemptTimingLock(puzzle, timingCursor);
    if (next.lastError) soundEngine.puzzleError();
    else soundEngine.puzzleRotate();
    setPuzzle(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Terminal de Hacking: ${entity.label}`}
    >
      <div className="w-full max-w-2xl rounded-xl hud-surface border border-sky-400/40 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-700/60 bg-slate-950/70">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center shrink-0">
              <KindIcon className="w-5 h-5 text-sky-400" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-lg text-slate-50 truncate">
                {entity.label}
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-400 font-mono-tech">
                <span>IP {entity.ip}</span>
                <span aria-hidden="true">·</span>
                <span>{entity.ownerName}</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400">+{entity.bounty} CR</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right font-mono-tech">
              <div className="text-[11px] text-slate-400">RASTREIO</div>
              <div
                className={`text-base font-bold ${
                  timeLeft <= 8 ? 'text-rose-400' : 'text-sky-400'
                }`}
              >
                {timeLeft}s
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar terminal de hacking"
              className="w-9 h-9 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Trace Countdown Bar */}
        <div className="h-1.5 w-full bg-slate-900">
          <div
            className="h-full transition-all duration-500"
            style={{
              width: `${Math.max(0, (timeLeft / totalSeconds) * 100)}%`,
              backgroundColor: timeLeft <= 8 ? '#f43f5e' : '#38bdf8',
            }}
          />
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto slim-scroll">
          {/* Ethical Intent Selector */}
          <div>
            <div className="text-xs text-slate-400 mb-2 font-medium">
              Escolha a abordagem da invasão (define sua reputação no mundo):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {INTENT_OPTIONS.map((opt) => {
                const active = intent === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      setIntent(opt.id);
                    }}
                    className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-800/95 border-sky-400'
                        : 'bg-slate-900/70 border-slate-700/70 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <span className="text-[13px] leading-tight font-semibold text-slate-100">
                        {opt.label}
                      </span>
                      <span
                        className="text-[11px] font-mono-tech font-bold whitespace-nowrap shrink-0"
                        style={{ color: opt.color }}
                      >
                        {opt.hatTag}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 leading-snug">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6 Interactive Real-Hacking Mini-Games */}
          {failed ? (
            <div className="rounded-lg bg-rose-950/40 border border-rose-500/40 p-6 text-center space-y-3">
              <div className="font-display font-bold text-lg text-rose-300">
                Conexão Bloqueada pelo Firewall
              </div>
              <p className="text-sm text-slate-300">
                O rastreio completou antes da injeção do payload. Tente novamente ou melhore seu
                computador no quarto.
              </p>
              <button
                type="button"
                onClick={handleRetry}
                className="px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                Tentar Nova Rota
              </button>
            </div>
          ) : puzzle.kind === 'circuit' ? (
            <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs font-mono-tech mb-3">
                <span className="text-sky-400 font-semibold">
                  ROTEAMENTO DE PACOTES · CLIQUE NOS NÓS PARA GIRAR
                </span>
                <span className="text-slate-400">
                  {puzzle.sourceLabel} → {puzzle.targetLabel}
                </span>
              </div>

              <div className="flex items-center justify-center gap-3">
                <div className="hidden sm:flex flex-col items-end text-[11px] font-mono-tech text-cyan-400">
                  <span>ORIGEM</span>
                  <span>10.0.0.1 →</span>
                </div>
                <div className="grid grid-cols-3 gap-2 w-full max-w-[250px]">
                  {puzzle.nodes.map((node, idx) => (
                    <button
                      key={`${node.row}_${node.col}`}
                      type="button"
                      onClick={() => {
                        soundEngine.puzzleRotate();
                        setPuzzle((prev) =>
                          prev.kind === 'circuit' ? rotateCircuitNode(prev, idx) : prev,
                        );
                      }}
                      aria-label={`Girar nó de rede linha ${node.row + 1} coluna ${node.col + 1}`}
                      className={`aspect-square rounded-lg border p-1.5 transition-colors cursor-pointer ${
                        node.powered
                          ? 'bg-cyan-950/50 border-cyan-400/70'
                          : 'bg-slate-900 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      <PipeGraphic shape={node.shape} rotation={node.rotation} powered={node.powered} />
                    </button>
                  ))}
                </div>
                <div className="hidden sm:flex flex-col items-start text-[11px] font-mono-tech text-amber-400">
                  <span>ALVO</span>
                  <span>→ PORT 443</span>
                </div>
              </div>
            </div>
          ) : puzzle.kind === 'hex' ? (
            <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tech">
                <span className="text-sky-400 font-semibold">
                  INJEÇÃO DE MEMÓRIA HEX · SELECIONE A SEQUÊNCIA EM ORDEM
                </span>
                <div className="flex items-center gap-1.5">
                  {puzzle.targetSequence.map((byte, i) => {
                    const matched = i < puzzle.selectedIndices.length;
                    return (
                      <span
                        key={`${byte}_${i}`}
                        className={`px-2 py-0.5 rounded font-bold border ${
                          matched
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'bg-slate-900 border-amber-400/60 text-amber-300'
                        }`}
                      >
                        {byte}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 max-w-sm mx-auto">
                {puzzle.grid.map((byte, idx) => {
                  const picked = puzzle.selectedIndices.includes(idx);
                  return (
                    <button
                      key={`hex_${idx}`}
                      type="button"
                      onClick={() => {
                        const next = selectHexCell(puzzle, idx);
                        if (next.lastError) soundEngine.puzzleError();
                        else soundEngine.puzzleRotate();
                        setPuzzle(next);
                      }}
                      className={`py-3 rounded-lg font-mono-tech text-sm font-bold border transition-colors cursor-pointer ${
                        picked
                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-sky-400'
                      }`}
                    >
                      {byte}
                    </button>
                  );
                })}
              </div>
              {puzzle.lastError && (
                <p className="text-xs text-rose-400 font-mono-tech text-center">{puzzle.lastError}</p>
              )}
            </div>
          ) : puzzle.kind === 'ports' ? (
            <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono-tech">
                <span className="text-sky-400 font-semibold">
                  FIREWALL DE PORTAS &amp; PROTOCOLOS
                </span>
                <span className="text-slate-400">
                  Etapa {Math.min(puzzle.currentStep + 1, puzzle.challenges.length)} /{' '}
                  {puzzle.challenges.length}
                </span>
              </div>

              {puzzle.challenges[puzzle.currentStep] && (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg bg-slate-900 border border-slate-700/80">
                    <div className="flex items-center gap-2 font-mono-tech text-sm">
                      <span className="text-amber-400 font-bold">
                        PORTA {puzzle.challenges[puzzle.currentStep].port}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-100 font-semibold">
                        {puzzle.challenges[puzzle.currentStep].service}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {puzzle.challenges[puzzle.currentStep].hint}
                    </p>
                  </div>
                  <div className="space-y-2">
                    {puzzle.challenges[puzzle.currentStep].options.map((cmd) => (
                      <button
                        key={cmd}
                        type="button"
                        onClick={() => {
                          const next = answerPortChallenge(puzzle, cmd);
                          if (next.lastError) soundEngine.puzzleError();
                          else soundEngine.puzzleRotate();
                          setPuzzle(next);
                        }}
                        className="w-full text-left px-4 py-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-sky-400 font-mono-tech text-xs sm:text-sm text-sky-300 transition-colors cursor-pointer"
                      >
                        $ {cmd}
                      </button>
                    ))}
                  </div>
                  {puzzle.lastError && (
                    <p className="text-xs text-rose-400 font-mono-tech">{puzzle.lastError}</p>
                  )}
                </div>
              )}
            </div>
          ) : puzzle.kind === 'signal' ? (
            /* MINI-GAME 4: RF Signal Oscilloscope Tuner */
            <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono-tech">
                <span className="inline-flex items-center gap-1.5 text-sky-400 font-semibold">
                  <Radio className="w-4 h-4" />
                  SINCRONIA DE FREQUÊNCIA RF · ALINHE AS ONDAS
                </span>
                <span
                  className={`font-bold ${
                    puzzle.matchPct >= 95 ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  SINCRONIA: {puzzle.matchPct}%
                </span>
              </div>

              <SignalScopeSvg puzzle={puzzle} />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono-tech">
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">FREQUÊNCIA (GHz)</span>
                    <span className="text-sky-300 font-bold">{puzzle.currentFreq}.4 GHz</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={8}
                    step={1}
                    value={puzzle.currentFreq}
                    onChange={(e) => {
                      soundEngine.puzzleRotate();
                      setPuzzle(tuneSignal(puzzle, Number(e.target.value), puzzle.currentPhase));
                    }}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">FASE DO SINAL</span>
                    <span className="text-cyan-300 font-bold">{puzzle.currentPhase * 45}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={7}
                    step={1}
                    value={puzzle.currentPhase}
                    onChange={(e) => {
                      soundEngine.puzzleRotate();
                      setPuzzle(tuneSignal(puzzle, puzzle.currentFreq, Number(e.target.value)));
                    }}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          ) : puzzle.kind === 'timing' ? (
            /* MINI-GAME 5: Clock-Cycle Buffer Timing Lock */
            <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-4">
              <div className="flex items-center justify-between text-xs font-mono-tech">
                <span className="inline-flex items-center gap-1.5 text-sky-400 font-semibold">
                  <Activity className="w-4 h-4" />
                  INJEÇÃO DE CLOCK · TRAVE O PULSO NA ZONA VERDE
                </span>
                <span className="text-slate-300">
                  Trava {Math.min(puzzle.currentStage + 1, puzzle.stages.length)} /{' '}
                  {puzzle.stages.length}
                </span>
              </div>

              {puzzle.stages[puzzle.currentStage] && (
                <div className="space-y-3">
                  <div className="relative h-12 rounded-lg bg-slate-900 border border-slate-700 overflow-hidden">
                    <div
                      className="absolute top-0 bottom-0 bg-emerald-500/35 border-x-2 border-emerald-400"
                      style={{
                        left: `${puzzle.stages[puzzle.currentStage].zoneStart}%`,
                        width: `${
                          puzzle.stages[puzzle.currentStage].zoneEnd -
                          puzzle.stages[puzzle.currentStage].zoneStart
                        }%`,
                      }}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-2 bg-sky-300 shadow-[0_0_12px_#38bdf8]"
                      style={{ left: `calc(${timingCursor}% - 4px)` }}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleTimingInject}
                    className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm tracking-wide cursor-pointer"
                  >
                    INJETAR PAYLOAD NO CLOCK
                  </button>
                </div>
              )}

              {puzzle.lastError && (
                <p className="text-xs text-rose-400 font-mono-tech text-center">{puzzle.lastError}</p>
              )}
            </div>
          ) : (
            /* MINI-GAME 6: Cipher Keygen Decryption (Mastermind) */
            <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono-tech">
                <span className="inline-flex items-center gap-1.5 text-sky-400 font-semibold">
                  <KeyRound className="w-4 h-4" />
                  DECIFRADOR DE CHAVE · 4 SÍMBOLOS ÚNICOS
                </span>
                <span className="text-slate-400">
                  Tentativas: {puzzle.attempts.length}/{puzzle.maxAttempts}
                </span>
              </div>

              {/* Current 4-symbol guess buffer */}
              <div className="flex items-center justify-center gap-2">
                {[0, 1, 2, 3].map((slot) => (
                  <div
                    key={slot}
                    className="w-12 h-12 rounded-lg bg-slate-900 border border-sky-400/50 flex items-center justify-center font-mono-tech text-lg font-bold text-sky-300"
                  >
                    {decryptDraft[slot] ?? '_'}
                  </div>
                ))}
                <button
                  type="button"
                  disabled={decryptDraft.length !== 4}
                  onClick={() => {
                    const next = submitDecryptGuess(puzzle, decryptDraft);
                    if (next.solved) soundEngine.puzzleRotate();
                    else soundEngine.uiClick();
                    setPuzzle(next);
                    setDecryptDraft([]);
                  }}
                  className="ml-2 px-4 h-12 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display font-bold text-xs cursor-pointer disabled:cursor-not-allowed"
                >
                  TESTAR
                </button>
                <button
                  type="button"
                  onClick={() => setDecryptDraft([])}
                  className="px-3 h-12 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono-tech cursor-pointer"
                >
                  LIMPAR
                </button>
              </div>

              {/* Symbol Keypad */}
              <div className="flex items-center justify-center gap-2 flex-wrap">
                {puzzle.alphabet.map((sym) => {
                  const used = decryptDraft.includes(sym);
                  return (
                    <button
                      key={sym}
                      type="button"
                      disabled={used || decryptDraft.length >= 4}
                      onClick={() => {
                        soundEngine.uiClick();
                        setDecryptDraft((prev) => (prev.length < 4 ? [...prev, sym] : prev));
                      }}
                      className="w-11 h-10 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-700 hover:border-sky-400 font-mono-tech font-bold text-sm text-slate-100 cursor-pointer"
                    >
                      {sym}
                    </button>
                  );
                })}
              </div>

              {/* Previous attempts feedback */}
              {puzzle.attempts.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {puzzle.attempts.map((att, idx) => (
                    <div key={idx} className="flex items-center justify-center gap-1.5">
                      {att.guess.map((g, i) => {
                        const fb = att.feedback[i];
                        const cls =
                          fb === 'exact'
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                            : fb === 'misplaced'
                              ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                              : 'bg-slate-900 border-slate-700 text-slate-500';
                        return (
                          <span
                            key={i}
                            className={`w-9 h-8 rounded border flex items-center justify-center font-mono-tech text-xs font-bold ${cls}`}
                          >
                            {g}
                          </span>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}

              <div className="text-[11px] font-mono-tech text-slate-400 text-center">
                Verde = Exato · Âmbar = Existe em outra posição · Cinza = Não existe
              </div>
              {puzzle.lastError && (
                <p className="text-xs text-rose-400 font-mono-tech text-center">{puzzle.lastError}</p>
              )}
            </div>
          )}

          {/* Footer: Prebuilt Auto-Script (Script Kiddie path!) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Cpu className="w-4 h-4 text-sky-400 shrink-0" />
              <span>
                Resolver manualmente mantém prestígio técnico e paga recompensa cheia.
              </span>
            </div>

            <button
              type="button"
              onClick={handleScriptKiddieBypass}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-300 font-medium text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Zap className="w-3.5 h-3.5" />
              Usar Script Pronto (Script Kiddie)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
