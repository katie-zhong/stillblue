// Artifact transactions share the same saved progress used by the HUD and world.
import { PARTS, WORLD } from './data.js';
import { state, save, nextPart } from './state.js';

export const artifactPosition = part => state.progress.droppedParts[part.id] ?? part;

export function pickupArtifact() {
  const part = nextPart(PARTS), p = state.player;
  if (state.view !== 'ocean' || p.hp <= 0 || !part || state.progress.carriedPart) return null;
  const pos = artifactPosition(part);
  if (Math.hypot(pos.x - p.x, pos.y - p.y) >= 70) return null;
  state.progress.carriedPart = part.id;
  delete state.progress.droppedParts[part.id];
  save();
  return part;
}

export function dropCarriedArtifact() {
  const id = state.progress.carriedPart;
  if (!id) return null;
  const p = state.player;
  state.progress.droppedParts[id] = {
    x: Math.max(0, Math.min(WORLD.w, p.x)),
    y: Math.max(0, Math.min(WORLD.h, p.y)),
  };
  state.progress.carriedPart = null;
  save();
  return id;
}

export function installCarriedArtifact() {
  const id = state.progress.carriedPart;
  if (state.view !== 'rocket' || !id || nextPart(PARTS)?.id !== id) return null;
  state.progress.installed.push(id);
  state.progress.carriedPart = null;
  delete state.progress.droppedParts[id];
  save();
  return id;
}
