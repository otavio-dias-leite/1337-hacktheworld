import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyHackReputation,
  computeHardwareBonuses,
  computeHatRank,
  computeLevelFromXp,
  computeWorldReaction,
  createInitialHackables,
  getDistrictName,
  isPointInVision,
  sanitizeHandle,
} from './rules';
import {
  answerPortChallenge,
  attemptTimingLock,
  generateCircuitPuzzle,
  generateDecryptPuzzle,
  generateHexPuzzle,
  generatePortsPuzzle,
  generateSignalPuzzle,
  generateTimingPuzzle,
  rotateCircuitNode,
  selectHexCell,
  submitDecryptGuess,
  tuneSignal,
} from './puzzles';
import {
  cameraModeFromZoom,
  computeWeaponStats,
  createDefaultArsenal,
  defaultZoomForCameraMode,
} from './weapons';

test('reputation starts Green Hat and transitions accurately across all 5 hats', () => {
  const start = { repWhite: 0, repGrey: 0, repBlack: 0, repScript: 0 };
  assert.equal(computeHatRank(start), 'green');

  const r1 = applyHackReputation(start, 'script', 1);
  assert.equal(r1.hatRank, 'green');
  const r2 = applyHackReputation(r1.reps, 'script', 1);
  assert.equal(r2.hatRank, 'script_kiddie');

  const rBlack = applyHackReputation(start, 'black', 3);
  assert.equal(rBlack.hatRank, 'black');
  assert.equal(computeWorldReaction('black', 60).turretPosture, 'hostile');

  const rGrey = applyHackReputation(start, 'grey', 2);
  assert.equal(rGrey.hatRank, 'grey');
  assert.equal(computeWorldReaction('grey', 10).turretPosture, 'neutral');

  const rWhite = applyHackReputation(start, 'white', 3);
  assert.equal(rWhite.hatRank, 'white');
  assert.equal(computeWorldReaction('white', 0).turretPosture, 'friendly');
});

test('field-of-view hides distant targets until a CCTV camera is hacked and covers 5 districts', () => {
  const player = { x: 0, z: 14, radius: 14 };
  assert.equal(isPointInVision(2, 12, player, []), true);
  assert.equal(isPointInVision(8, -42, player, []), false);

  const hackedCam = [{ x: 9.5, z: -36.5, radius: 26 }];
  assert.equal(isPointInVision(8, -42, player, hackedCam), true);

  assert.equal(getDistrictName(0, 0), 'TECH CITY · PRAÇA CENTRAL');
  assert.equal(getDistrictName(0, -45), 'TECH CITY · DISTRITO BYTEPARK');
  assert.equal(getDistrictName(-45, 0), 'TECH CITY · AVENIDA NEON');
  assert.equal(getDistrictName(45, 0), 'TECH CITY · DOCAS DIGITAIS');
  assert.equal(getDistrictName(0, 45), 'TECH CITY · CAIS BITVERDE');

  const hackables = createInitialHackables();
  assert.ok(hackables.length >= 25);
  assert.equal(hackables.filter((h) => h.kind === 'camera').length, 10);
  const carModels = new Set(hackables.filter((h) => h.kind === 'car').map((c) => c.carModel));
  assert.equal(carModels.size, 7);
});

test('room hardware upgrades stack vision, RAM, puzzle time, and 3D printer flag', () => {
  const starter = computeHardwareBonuses(['pc_laptop_starter']);
  assert.equal(starter.has3DPrinter, false);
  assert.equal(starter.computerTier, 1);

  const upgraded = computeHardwareBonuses([
    'pc_quantum_rig',
    'printer_3d_industrial',
    'antenna_sdr_array',
  ]);
  assert.equal(upgraded.has3DPrinter, true);
  assert.equal(upgraded.computerTier, 3);
  assert.ok(upgraded.visionBonus >= 14);
  assert.ok(upgraded.ramBonus >= 150);
  assert.ok(upgraded.puzzleTimeBonus >= 20);
});

test('level and handle sanitization bounds stay valid', () => {
  assert.equal(computeLevelFromXp(0).level, 1);
  assert.equal(computeLevelFromXp(500).level, 3);
  assert.equal(sanitizeHandle('  <script>alert(1)</script>  '), 'scriptalert1script');
  assert.equal(sanitizeHandle('!'), 'Netrunner_1337');
});

test('all 6 hacking mini-games solve deterministically on valid inputs', () => {
  // 1. Hex Buffer
  let hex = generateHexPuzzle(42, 2);
  assert.equal(hex.solved, false);
  for (const byte of hex.targetSequence) {
    const idx = hex.grid.findIndex((b, i) => b === byte && !hex.selectedIndices.includes(i));
    hex = selectHexCell(hex, idx);
  }
  assert.equal(hex.solved, true);

  // 2. Ports & Protocols
  let ports = generatePortsPuzzle(7, 2);
  assert.equal(ports.solved, false);
  for (const ch of ports.challenges) {
    ports = answerPortChallenge(ports, ch.correctPayload);
  }
  assert.equal(ports.solved, true);

  // 3. Circuit Rotation
  const circuit = generateCircuitPuzzle(4, 1);
  const rotated = rotateCircuitNode(circuit, 3);
  assert.equal(rotated.nodes[3].rotation, (circuit.nodes[3].rotation + 1) % 4);

  // 4. RF Signal Oscilloscope Tuner
  const sig = generateSignalPuzzle(13, 1);
  assert.equal(sig.solved, false);
  const sigSolved = tuneSignal(sig, sig.targetFreq, sig.targetPhase);
  assert.equal(sigSolved.matchPct, 100);
  assert.equal(sigSolved.solved, true);

  // 5. Clock-Cycle Buffer Timing
  let timing = generateTimingPuzzle(9, 2);
  assert.equal(timing.solved, false);
  for (const st of timing.stages) {
    timing = attemptTimingLock(timing, (st.zoneStart + st.zoneEnd) / 2);
  }
  assert.equal(timing.solved, true);

  // 6. Cipher Keygen Decryption
  const dec = generateDecryptPuzzle(11, 2);
  assert.equal(dec.solved, false);
  const decSolved = submitDecryptGuess(dec, dec.secret);
  assert.equal(decSolved.solved, true);
});

test('weapon customization stats and scroll-wheel camera zoom map accurately', () => {
  const arsenal = createDefaultArsenal();
  const basePistol = computeWeaponStats('pistol_9mm', arsenal.configs.pistol_9mm);
  assert.equal(basePistol.isSilenced, false);

  const silencedExtended = computeWeaponStats('pistol_9mm', {
    ...arsenal.configs.pistol_9mm,
    muzzle: 'silencer',
    magazine: 'extended',
    optic: 'scope_4x',
  });
  assert.equal(silencedExtended.isSilenced, true);
  assert.ok(silencedExtended.stealth > basePistol.stealth + 30);
  assert.ok(silencedExtended.magSize > basePistol.magSize);
  assert.ok(silencedExtended.range > basePistol.range);

  const empStats = computeWeaponStats('emp_carbine', arsenal.configs.emp_carbine);
  assert.equal(empStats.isEmp, true);
  assert.ok(empStats.empPower >= 75);

  assert.equal(cameraModeFromZoom(0.05), 'first_person');
  assert.equal(cameraModeFromZoom(0.4), 'third_person');
  assert.equal(cameraModeFromZoom(0.9), 'tactical');
  assert.equal(cameraModeFromZoom(defaultZoomForCameraMode('first_person')), 'first_person');
  assert.equal(cameraModeFromZoom(defaultZoomForCameraMode('third_person')), 'third_person');
  assert.equal(cameraModeFromZoom(defaultZoomForCameraMode('tactical')), 'tactical');
});
