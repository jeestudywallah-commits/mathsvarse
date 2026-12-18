import { CarDesign, RaceResultSummary } from './carPhysics';

const RESULTS_KEY = 'mathverse_race_history_v1';
const DESIGN_KEY = 'mathverse_saved_design_v1';
const BLUEPRINTS_KEY = 'mathverse_blueprints_v1';

export interface SavedBlueprint {
  id: string;
  label: string;
  savedAt: number;
  design: CarDesign;
}

export function loadRaceHistory(): RaceResultSummary[] {
  try {
    const raw = localStorage.getItem(RESULTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRaceResult(entry: RaceResultSummary): RaceResultSummary[] {
  const existing = loadRaceHistory();
  const next = [entry, ...existing].slice(0, 24);
  try {
    localStorage.setItem(RESULTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function clearRaceHistory(): void {
  try {
    localStorage.removeItem(RESULTS_KEY);
  } catch {
    // ignore
  }
}

export function loadSavedDesign(): CarDesign | null {
  try {
    const raw = localStorage.getItem(DESIGN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CarDesign;
  } catch {
    return null;
  }
}

export function saveDesign(design: CarDesign): void {
  try {
    localStorage.setItem(DESIGN_KEY, JSON.stringify(design));
  } catch {
    // ignore
  }
}

export function loadBlueprints(): SavedBlueprint[] {
  try {
    const raw = localStorage.getItem(BLUEPRINTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBlueprint(design: CarDesign): SavedBlueprint[] {
  const existing = loadBlueprints();
  const entry: SavedBlueprint = {
    id: `bp_${Date.now()}`,
    label: design.name || 'Custom Car',
    savedAt: Date.now(),
    design: { ...design },
  };
  const next = [entry, ...existing].slice(0, 12);
  try {
    localStorage.setItem(BLUEPRINTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function deleteBlueprint(id: string): SavedBlueprint[] {
  const next = loadBlueprints().filter((b) => b.id !== id);
  try {
    localStorage.setItem(BLUEPRINTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
