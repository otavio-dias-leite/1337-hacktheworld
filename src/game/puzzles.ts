import type { PuzzleKind } from './types';

// --- Mini-Game 1: Network Packet Route (3x3 rotating circuit) ---
export type PipeShape = 'straight' | 'corner' | 'tee' | 'cross';

export interface CircuitNode {
  row: number;
  col: number;
  shape: PipeShape;
  rotation: number; // 0, 1, 2, 3
  powered: boolean;
  isSource: boolean;
  isTarget: boolean;
}

export interface CircuitPuzzleState {
  kind: 'circuit';
  rows: number;
  cols: number;
  nodes: CircuitNode[];
  solved: boolean;
  sourceLabel: string;
  targetLabel: string;
}

// Directions: 0 = Up, 1 = Right, 2 = Down, 3 = Left
const BASE_PORTS: Record<PipeShape, number[]> = {
  straight: [1, 3],
  corner: [0, 1],
  tee: [0, 1, 3],
  cross: [0, 1, 2, 3],
};

export function getOpenDirections(shape: PipeShape, rotation: number): number[] {
  const r = ((rotation % 4) + 4) % 4;
  return BASE_PORTS[shape].map((d) => (d + r) % 4);
}

export function evaluateCircuit(
  nodes: CircuitNode[],
  rows: number,
  cols: number,
): { nodes: CircuitNode[]; solved: boolean } {
  const next = nodes.map((n) => ({ ...n, powered: false }));
  const sourceIdx = next.findIndex((n) => n.isSource);
  if (sourceIdx < 0) return { nodes: next, solved: false };

  const queue: number[] = [sourceIdx];
  next[sourceIdx].powered = true;
  const dr = [-1, 0, 1, 0];
  const dc = [0, 1, 0, -1];

  while (queue.length > 0) {
    const idx = queue.shift()!;
    const curr = next[idx];
    const dirs = getOpenDirections(curr.shape, curr.rotation);
    for (const d of dirs) {
      const nr = curr.row + dr[d];
      const nc = curr.col + dc[d];
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const nIdx = nr * cols + nc;
      const neighbor = next[nIdx];
      if (neighbor.powered) continue;
      const opp = (d + 2) % 4;
      if (getOpenDirections(neighbor.shape, neighbor.rotation).includes(opp)) {
        neighbor.powered = true;
        queue.push(nIdx);
      }
    }
  }

  const targetNode = next.find((n) => n.isTarget);
  const targetOpenRight =
    targetNode !== undefined &&
    getOpenDirections(targetNode.shape, targetNode.rotation).includes(1);
  return { nodes: next, solved: Boolean(targetNode?.powered && targetOpenRight) };
}

export function generateCircuitPuzzle(seed: number, difficulty: 1 | 2 | 3): CircuitPuzzleState {
  const layout =
    seed % 2 === 0
      ? [
          { shape: 'corner' as PipeShape, solvedRot: 1 },
          { shape: 'corner' as PipeShape, solvedRot: 1 },
          { shape: 'corner' as PipeShape, solvedRot: 2 },
          { shape: 'straight' as PipeShape, solvedRot: 0 },
          { shape: 'corner' as PipeShape, solvedRot: 3 },
          { shape: 'corner' as PipeShape, solvedRot: 0 },
          { shape: 'tee' as PipeShape, solvedRot: 0 },
          { shape: 'straight' as PipeShape, solvedRot: 0 },
          { shape: 'corner' as PipeShape, solvedRot: 3 },
        ]
      : [
          { shape: 'corner' as PipeShape, solvedRot: 1 },
          { shape: 'straight' as PipeShape, solvedRot: 0 },
          { shape: 'corner' as PipeShape, solvedRot: 2 },
          { shape: 'corner' as PipeShape, solvedRot: 2 },
          { shape: 'cross' as PipeShape, solvedRot: 0 },
          { shape: 'corner' as PipeShape, solvedRot: 1 },
          { shape: 'corner' as PipeShape, solvedRot: 0 },
          { shape: 'straight' as PipeShape, solvedRot: 0 },
          { shape: 'corner' as PipeShape, solvedRot: 3 },
        ];

  const nodes: CircuitNode[] = layout.map((cell, idx) => {
    const row = Math.floor(idx / 3);
    const col = idx % 3;
    const isSource = row === 1 && col === 0;
    const isTarget = row === 1 && col === 2;
    const scrambleOffset =
      difficulty === 1 && (idx === 0 || idx === 6 || idx === 7)
        ? 0
        : ((seed + idx * 3 + difficulty) % 3) + 1;
    return {
      row,
      col,
      shape: cell.shape,
      rotation: (cell.solvedRot + scrambleOffset) % 4,
      powered: false,
      isSource,
      isTarget,
    };
  });

  const evaluated = evaluateCircuit(nodes, 3, 3);
  return {
    kind: 'circuit',
    rows: 3,
    cols: 3,
    nodes: evaluated.nodes,
    solved: evaluated.solved,
    sourceLabel: '10.0.0.1 [SRC]',
    targetLabel: 'PORT 443 [ROOT]',
  };
}

export function rotateCircuitNode(puzzle: CircuitPuzzleState, index: number): CircuitPuzzleState {
  if (index < 0 || index >= puzzle.nodes.length) return puzzle;
  const updated = puzzle.nodes.map((node, i) =>
    i === index ? { ...node, rotation: (node.rotation + 1) % 4 } : node,
  );
  const evaluated = evaluateCircuit(updated, puzzle.rows, puzzle.cols);
  return { ...puzzle, nodes: evaluated.nodes, solved: evaluated.solved };
}

// --- Mini-Game 2: Hex Memory Buffer Matrix ---
export interface HexPuzzleState {
  kind: 'hex';
  grid: string[];
  targetSequence: string[];
  selectedIndices: number[];
  solved: boolean;
  lastError: string | null;
}

const HEX_POOL = [
  '0x7A',
  '0x1F',
  '0xE9',
  '0xC4',
  '0x3B',
  '0x9D',
  '0x55',
  '0xA2',
  '0x0F',
  '0x8E',
  '0xB1',
  '0x4C',
  '0xD6',
  '0x2A',
  '0xF0',
  '0x63',
];

export function generateHexPuzzle(seed: number, difficulty: 1 | 2 | 3): HexPuzzleState {
  const grid: string[] = [];
  for (let i = 0; i < 16; i++) {
    grid.push(HEX_POOL[(seed * 5 + i * 7) % HEX_POOL.length]);
  }
  const seqLen = difficulty >= 3 ? 4 : 3;
  const targetIndices: number[] = [];
  for (let k = 0; k < seqLen; k++) {
    let idx = (seed * 3 + k * 5 + 2) % 16;
    while (targetIndices.includes(idx)) {
      idx = (idx + 1) % 16;
    }
    targetIndices.push(idx);
  }
  return {
    kind: 'hex',
    grid,
    targetSequence: targetIndices.map((idx) => grid[idx]),
    selectedIndices: [],
    solved: false,
    lastError: null,
  };
}

export function selectHexCell(puzzle: HexPuzzleState, index: number): HexPuzzleState {
  if (puzzle.solved || index < 0 || index >= puzzle.grid.length) return puzzle;
  if (puzzle.selectedIndices.includes(index)) return puzzle;

  const expectedByte = puzzle.targetSequence[puzzle.selectedIndices.length];
  const pickedByte = puzzle.grid[index];
  if (pickedByte === expectedByte) {
    const nextSelected = [...puzzle.selectedIndices, index];
    return {
      ...puzzle,
      selectedIndices: nextSelected,
      solved: nextSelected.length === puzzle.targetSequence.length,
      lastError: null,
    };
  }
  return {
    ...puzzle,
    selectedIndices: [],
    lastError: `Byte ${pickedByte} rejeitado — esperado ${expectedByte}. Buffer reiniciado.`,
  };
}

// --- Mini-Game 3: Real Port & Protocol Firewall Match ---
export interface PortChallenge {
  port: string;
  service: string;
  hint: string;
  correctPayload: string;
  options: string[];
}

export interface PortsPuzzleState {
  kind: 'ports';
  challenges: PortChallenge[];
  currentStep: number;
  solved: boolean;
  lastError: string | null;
}

const PORT_BANK: PortChallenge[] = [
  {
    port: '22 / TCP',
    service: 'SSH Daemon',
    hint: 'Acesso remoto criptografado em terminal Linux',
    correctPayload: 'ssh-keygen -t ed25519',
    options: ['ssh-keygen -t ed25519', 'SELECT * FROM users', 'arp -a --spoof'],
  },
  {
    port: '443 / TCP',
    service: 'HTTPS / TLS 1.3',
    hint: 'Handshake de certificado e tráfego web cifrado',
    correctPayload: 'openssl s_client -tls1_3',
    options: ['ping -c 4 127.0.0.1', 'openssl s_client -tls1_3', 'chmod 777 /tmp'],
  },
  {
    port: '53 / UDP',
    service: 'DNS Resolver',
    hint: 'Resolução de nomes de domínio da rede GridOS',
    correctPayload: 'dig +short gridos.local',
    options: ['dig +short gridos.local', 'kill -9 1337', 'git status --short'],
  },
  {
    port: '3306 / TCP',
    service: 'SQL Database',
    hint: 'Banco de dados relacional de credenciais urbanas',
    correctPayload: 'sql-audit --parameterized',
    options: ['ifconfig eth0 up', 'sql-audit --parameterized', 'tar -xzf backup.tar'],
  },
  {
    port: '8080 / TCP',
    service: 'HTTP Proxy',
    hint: 'Gateway intermediário de pacotes de câmera IP',
    correctPayload: 'curl -I http://node:8080',
    options: ['curl -I http://node:8080', 'dd if=/dev/zero', 'mount /dev/sda1'],
  },
];

export function generatePortsPuzzle(seed: number, difficulty: 1 | 2 | 3): PortsPuzzleState {
  const count = difficulty >= 2 ? 3 : 2;
  const challenges: PortChallenge[] = [];
  for (let i = 0; i < count; i++) {
    challenges.push(PORT_BANK[(seed + i * 2) % PORT_BANK.length]);
  }
  return {
    kind: 'ports',
    challenges,
    currentStep: 0,
    solved: false,
    lastError: null,
  };
}

export function answerPortChallenge(puzzle: PortsPuzzleState, option: string): PortsPuzzleState {
  if (puzzle.solved) return puzzle;
  const curr = puzzle.challenges[puzzle.currentStep];
  if (!curr) return puzzle;

  if (option === curr.correctPayload) {
    const nextStep = puzzle.currentStep + 1;
    return {
      ...puzzle,
      currentStep: nextStep,
      solved: nextStep >= puzzle.challenges.length,
      lastError: null,
    };
  }
  return {
    ...puzzle,
    lastError: `Payload incompatível para porta ${curr.port}. Verifique o serviço ${curr.service}.`,
  };
}

// --- Mini-Game 4 (NEW): RF Signal Oscilloscope Tuner ---
export interface SignalPuzzleState {
  kind: 'signal';
  targetFreq: number; // 2..7
  targetPhase: number; // 0..7
  currentFreq: number;
  currentPhase: number;
  matchPct: number;
  solved: boolean;
}

export function computeSignalMatchPct(
  freq: number,
  phase: number,
  targetFreq: number,
  targetPhase: number,
): number {
  const fErr = Math.abs(freq - targetFreq) / 5;
  const rawPhaseDiff = Math.abs(phase - targetPhase);
  const pErr = Math.min(rawPhaseDiff, 8 - rawPhaseDiff) / 4;
  const score = Math.max(0, Math.round((1 - (fErr * 0.6 + pErr * 0.4)) * 100));
  return score;
}

export function generateSignalPuzzle(seed: number, _difficulty: 1 | 2 | 3): SignalPuzzleState {
  const targetFreq = 2 + (seed % 6);
  const targetPhase = (seed * 3 + 1) % 8;
  const currentFreq = targetFreq === 4 ? 2 : 4;
  const currentPhase = (targetPhase + 3) % 8;
  const matchPct = computeSignalMatchPct(currentFreq, currentPhase, targetFreq, targetPhase);
  return {
    kind: 'signal',
    targetFreq,
    targetPhase,
    currentFreq,
    currentPhase,
    matchPct,
    solved: false,
  };
}

export function tuneSignal(
  puzzle: SignalPuzzleState,
  nextFreq: number,
  nextPhase: number,
): SignalPuzzleState {
  const freq = Math.max(1, Math.min(8, Math.round(nextFreq)));
  const phase = ((Math.round(nextPhase) % 8) + 8) % 8;
  const matchPct = computeSignalMatchPct(freq, phase, puzzle.targetFreq, puzzle.targetPhase);
  return {
    ...puzzle,
    currentFreq: freq,
    currentPhase: phase,
    matchPct,
    solved: matchPct >= 95,
  };
}

// --- Mini-Game 5 (NEW): Clock-Cycle Buffer Timing Lock ---
export interface TimingStage {
  zoneStart: number; // 0..100
  zoneEnd: number;
  speed: number;
}

export interface TimingPuzzleState {
  kind: 'timing';
  stages: TimingStage[];
  currentStage: number;
  solved: boolean;
  lastError: string | null;
}

export function generateTimingPuzzle(seed: number, difficulty: 1 | 2 | 3): TimingPuzzleState {
  const count = difficulty >= 3 ? 4 : 3;
  const width = difficulty === 1 ? 26 : difficulty === 2 ? 21 : 17;
  const stages: TimingStage[] = [];
  for (let i = 0; i < count; i++) {
    const start = 16 + ((seed * 17 + i * 29) % (72 - width));
    stages.push({
      zoneStart: start,
      zoneEnd: start + width,
      speed: 62 + i * 16 + difficulty * 8,
    });
  }
  return {
    kind: 'timing',
    stages,
    currentStage: 0,
    solved: false,
    lastError: null,
  };
}

export function attemptTimingLock(
  puzzle: TimingPuzzleState,
  cursorPct: number,
): TimingPuzzleState {
  if (puzzle.solved) return puzzle;
  const st = puzzle.stages[puzzle.currentStage];
  if (!st) return puzzle;

  if (cursorPct >= st.zoneStart && cursorPct <= st.zoneEnd) {
    const nextStage = puzzle.currentStage + 1;
    return {
      ...puzzle,
      currentStage: nextStage,
      solved: nextStage >= puzzle.stages.length,
      lastError: null,
    };
  }
  return {
    ...puzzle,
    lastError: `Dessincronizado (${Math.round(cursorPct)}%) — acerte entre ${st.zoneStart}% e ${st.zoneEnd}%.`,
  };
}

// --- Mini-Game 6 (NEW): Cipher Keygen Decryption (Mastermind) ---
export type CipherFeedback = 'exact' | 'misplaced' | 'absent';

export interface DecryptAttempt {
  guess: string[];
  feedback: CipherFeedback[];
}

export interface DecryptPuzzleState {
  kind: 'decrypt';
  alphabet: string[];
  secret: string[];
  attempts: DecryptAttempt[];
  maxAttempts: number;
  solved: boolean;
  lastError: string | null;
}

const CIPHER_ALPHABET = ['A', 'B', 'C', 'D', '1', '2'];

export function generateDecryptPuzzle(seed: number, difficulty: 1 | 2 | 3): DecryptPuzzleState {
  const pool = [...CIPHER_ALPHABET];
  const secret: string[] = [];
  for (let i = 0; i < 4; i++) {
    const idx = (seed * 7 + i * 5 + difficulty) % pool.length;
    secret.push(pool.splice(idx, 1)[0]);
  }
  return {
    kind: 'decrypt',
    alphabet: CIPHER_ALPHABET,
    secret,
    attempts: [],
    maxAttempts: 6,
    solved: false,
    lastError: null,
  };
}

export function submitDecryptGuess(
  puzzle: DecryptPuzzleState,
  guess: string[],
): DecryptPuzzleState {
  if (puzzle.solved || guess.length !== 4) return puzzle;
  const feedback: CipherFeedback[] = guess.map((ch, idx) => {
    if (puzzle.secret[idx] === ch) return 'exact';
    if (puzzle.secret.includes(ch)) return 'misplaced';
    return 'absent';
  });
  const solved = feedback.every((f) => f === 'exact');
  const nextAttempts = [...puzzle.attempts, { guess: [...guess], feedback }];
  if (!solved && nextAttempts.length >= puzzle.maxAttempts) {
    return {
      ...puzzle,
      attempts: [],
      lastError: 'Tentativas esgotadas — tabela de chave rotacionada, tente novamente!',
    };
  }
  return {
    ...puzzle,
    attempts: nextAttempts,
    solved,
    lastError: null,
  };
}

export type ActiveHackPuzzle =
  | CircuitPuzzleState
  | HexPuzzleState
  | PortsPuzzleState
  | SignalPuzzleState
  | TimingPuzzleState
  | DecryptPuzzleState;

export function createHackPuzzle(
  kind: PuzzleKind,
  seed: number,
  difficulty: 1 | 2 | 3,
): ActiveHackPuzzle {
  if (kind === 'circuit') return generateCircuitPuzzle(seed, difficulty);
  if (kind === 'hex') return generateHexPuzzle(seed, difficulty);
  if (kind === 'ports') return generatePortsPuzzle(seed, difficulty);
  if (kind === 'signal') return generateSignalPuzzle(seed, difficulty);
  if (kind === 'timing') return generateTimingPuzzle(seed, difficulty);
  return generateDecryptPuzzle(seed, difficulty);
}
