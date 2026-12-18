import React, { useState } from 'react';
import { CheckCircle2, Globe, Plus, Shield, Users, X } from 'lucide-react';
import type { HackableKind, OnlineMission } from '../game/types';

interface MissionsModalProps {
  missions: OnlineMission[];
  activeMissionId: string | null;
  isSignedIn: boolean;
  onJoinMission: (mission: OnlineMission) => void;
  onCreateMission: (payload: {
    title: string;
    description: string;
    category: 'white' | 'grey' | 'black';
    targetType: HackableKind | 'any';
    targetCount: number;
  }) => Promise<void>;
  onClose: () => void;
}

const CAT_COLORS: Record<'white' | 'grey' | 'black', { label: string; color: string }> = {
  white: { label: 'White Hat · Autorizada', color: '#38bdf8' },
  grey: { label: 'Grey Hat · Silenciosa', color: '#cbd5e1' },
  black: { label: 'Black Hat · Clandestina', color: '#fb7185' },
};

export const MissionsModal: React.FC<MissionsModalProps> = ({
  missions,
  activeMissionId,
  isSignedIn,
  onJoinMission,
  onCreateMission,
  onClose,
}) => {
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<'white' | 'grey' | 'black'>('white');
  const [targetType, setTargetType] = useState<HackableKind | 'any'>('camera');
  const [targetCount, setTargetCount] = useState(2);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      setFormError('Informe um título com pelo menos 3 caracteres.');
      return;
    }
    if (description.trim().length < 5) {
      setFormError('Informe um objetivo com pelo menos 5 caracteres.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await onCreateMission({
        title: title.trim(),
        description: description.trim(),
        category,
        targetType,
        targetCount,
      });
      setTitle('');
      setDescription('');
      setCreating(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao criar missão.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Central de Missões Online"
    >
      <div className="w-full max-w-2xl rounded-xl hud-surface border border-sky-400/40 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/75">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display font-bold text-lg text-slate-50">
                Missões Online &amp; Raids de Setor
              </h2>
              <p className="text-xs text-slate-400">
                Entre em operações cooperativas ou publique um novo contrato na rede.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {creating ? 'Ver Missões' : 'Nova Missão'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar central de missões"
              className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 max-h-[75vh] overflow-y-auto slim-scroll space-y-3">
          {creating ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {!isSignedIn && (
                <div className="p-3 rounded-lg bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200">
                  No modo visitante a missão fica ativa localmente. Faça login com Google para
                  publicar sua missão para todos os jogadores online via Firebase!
                </div>
              )}

              <div>
                <label className="block text-xs text-slate-300 mb-1" htmlFor="msn-title">
                  Título da Operação
                </label>
                <input
                  id="msn-title"
                  type="text"
                  maxLength={64}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Invasão Coordenada ao Hub BytePark"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1" htmlFor="msn-desc">
                  Descrição do Objetivo
                </label>
                <textarea
                  id="msn-desc"
                  rows={2}
                  maxLength={200}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descreva quais alvos o esquadrão deve comprometer ou auditar..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1" htmlFor="msn-cat">
                    Classificação
                  </label>
                  <select
                    id="msn-cat"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as 'white' | 'grey' | 'black')
                    }
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"
                  >
                    <option value="white">White Hat (Autorizada)</option>
                    <option value="grey">Grey Hat (Silenciosa)</option>
                    <option value="black">Black Hat (Clandestina)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1" htmlFor="msn-target">
                    Alvo Principal
                  </label>
                  <select
                    id="msn-target"
                    value={targetType}
                    onChange={(e) =>
                      setTargetType(e.target.value as HackableKind | 'any')
                    }
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"
                  >
                    <option value="camera">Câmeras GridOS</option>
                    <option value="turret">Torretas Sentinel</option>
                    <option value="car">Carros Autônomos</option>
                    <option value="phone">Celulares</option>
                    <option value="terminal">Servidores / Totens</option>
                    <option value="any">Qualquer Dispositivo</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1" htmlFor="msn-count">
                    Quantidade ({targetCount})
                  </label>
                  <input
                    id="msn-count"
                    type="range"
                    min={1}
                    max={6}
                    value={targetCount}
                    onChange={(e) => setTargetCount(Number(e.target.value))}
                    className="w-full mt-2 accent-sky-400"
                  />
                </div>
              </div>

              {formError && (
                <p className="text-xs text-rose-400" role="alert">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Publicando...' : 'Publicar Missão'}
                </button>
              </div>
            </form>
          ) : (
            missions.map((m) => {
              const cat = CAT_COLORS[m.category];
              const isActive = activeMissionId === m.id;
              const isDone = m.status === 'completed';

              return (
                <div
                  key={m.id}
                  className={`p-4 rounded-xl border transition-colors ${
                    isActive
                      ? 'bg-sky-950/35 border-sky-400/60'
                      : 'bg-slate-900/80 border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tech">
                        <span style={{ color: cat.color }} className="font-bold">
                          {cat.label}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-400">{m.sector}</span>
                      </div>

                      <h3 className="font-display font-bold text-base text-slate-50">
                        {m.title}
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {m.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono-tech text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-sky-400" />
                          {m.participantCount} operador(es)
                        </span>
                        <span className="text-amber-400 font-semibold">
                          +{m.rewardCredits} CR
                        </span>
                        <span className="text-emerald-400">+{m.rewardXp} XP</span>
                        <span>
                          Progresso: {m.progressCount}/{m.targetCount}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isDone ? (
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-semibold">
                          <CheckCircle2 className="w-4 h-4" />
                          Concluída
                        </span>
                      ) : isActive ? (
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500/20 border border-sky-400/60 text-sky-300 text-xs font-semibold">
                          <Shield className="w-3.5 h-3.5" />
                          Em Andamento
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onJoinMission(m)}
                          className="px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-xs cursor-pointer whitespace-nowrap"
                        >
                          Entrar na Missão
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
