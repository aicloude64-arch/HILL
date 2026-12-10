import { isValidStageId, isValidVehicleId } from './storage';
import { GhostRecording, GhostSample, StageId } from './types';

const GHOST_STORAGE_PREFIX = 'crestline_ghost_v1_';

export const GHOST_SAMPLE_INTERVAL = 0.14;
const MAX_GHOST_SAMPLES = 900;

export function loadGhost(stageId: StageId): GhostRecording | null {
  try {
    const raw = window.localStorage.getItem(`${GHOST_STORAGE_PREFIX}${stageId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GhostRecording>;
    if (!isValidStageId(parsed.stageId) || !isValidVehicleId(parsed.vehicleId)) return null;
    if (typeof parsed.distance !== 'number' || !Array.isArray(parsed.samples) || parsed.samples.length < 2) {
      return null;
    }
    const samples: GhostSample[] = [];
    for (const s of parsed.samples) {
      if (
        s &&
        typeof s.x === 'number' &&
        typeof s.y === 'number' &&
        typeof s.a === 'number' &&
        Number.isFinite(s.x) &&
        Number.isFinite(s.y) &&
        Number.isFinite(s.a)
      ) {
        samples.push({ x: s.x, y: s.y, a: s.a });
      }
      if (samples.length >= MAX_GHOST_SAMPLES) break;
    }
    if (samples.length < 2) return null;
    return {
      stageId: parsed.stageId,
      vehicleId: parsed.vehicleId,
      distance: Math.max(0, Math.floor(parsed.distance)),
      recordedAt: typeof parsed.recordedAt === 'number' ? parsed.recordedAt : Date.now(),
      sampleInterval:
        typeof parsed.sampleInterval === 'number' && parsed.sampleInterval > 0.04
          ? parsed.sampleInterval
          : GHOST_SAMPLE_INTERVAL,
      samples,
    };
  } catch {
    return null;
  }
}

export function saveGhostIfBest(recording: GhostRecording): boolean {
  if (recording.distance < 15 || recording.samples.length < 2) return false;
  const existing = loadGhost(recording.stageId);
  if (existing && existing.distance >= recording.distance) {
    return false;
  }
  const trimmedSamples = recording.samples.slice(0, MAX_GHOST_SAMPLES);
  const payload: GhostRecording = {
    ...recording,
    samples: trimmedSamples,
  };
  try {
    window.localStorage.setItem(`${GHOST_STORAGE_PREFIX}${recording.stageId}`, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function sampleGhostAtTime(ghost: GhostRecording, timeSec: number): GhostSample | null {
  if (!ghost || ghost.samples.length === 0) return null;
  const exactIdx = Math.max(0, timeSec) / ghost.sampleInterval;
  const idx = Math.floor(exactIdx);
  if (idx >= ghost.samples.length - 1) {
    return ghost.samples[ghost.samples.length - 1];
  }
  const frac = exactIdx - idx;
  const a = ghost.samples[idx];
  const b = ghost.samples[idx + 1];

  // Shortest angular interpolation
  let da = b.a - a.a;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;

  return {
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac,
    a: a.a + da * frac,
  };
}
