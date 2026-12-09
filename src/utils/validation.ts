import { AppState, NutritionGoals, UserProfile } from '../types';

export const LIMITS = {
  age: [14, 100],
  heightCm: [100, 250],
  weightKg: [30, 300],
  weeklyPaceKg: [0.1, 1.5],
  calories: [800, 6000],
  proteinG: [0, 500],
  carbsG: [0, 1000],
  fatG: [0, 400],
  waterLiters: [0.5, 8],
} as const;

export const TEXT_LIMITS = {
  name: 40,
  chat: 500,
  mealText: 500,
  photoNote: 300,
} as const;

type Range = readonly [number, number];

export function inRange(v: unknown, [min, max]: Range): boolean {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}

/** Keep `next` if valid, otherwise fall back to `fallback`. */
function pick(next: unknown, range: Range, fallback: number): number {
  return inRange(next, range) ? (next as number) : fallback;
}

export function sanitizeText(value: unknown, max: number): string {
  // strip control chars, collapse whitespace, cap length
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Returns a list of human readable problems (Turkish) for the draft profile values. */
export function profileProblems(
  d: Partial<Pick<UserProfile, 'age' | 'heightCm' | 'currentWeightKg' | 'targetWeightKg' | 'weeklyPaceKg'>>,
  isTr = true
): string[] {
  const out: string[] = [];
  const t = (tr: string, en: string) => (isTr ? tr : en);
  if (d.age !== undefined && !inRange(d.age, LIMITS.age)) out.push(t('Yaş 14–100 arası olmalı.', 'Age must be 14–100.'));
  if (d.heightCm !== undefined && !inRange(d.heightCm, LIMITS.heightCm))
    out.push(t('Boy 100–250 cm arası olmalı.', 'Height must be 100–250 cm.'));
  if (d.currentWeightKg !== undefined && !inRange(d.currentWeightKg, LIMITS.weightKg))
    out.push(t('Güncel kilo 30–300 kg arası olmalı.', 'Current weight must be 30–300 kg.'));
  if (d.targetWeightKg !== undefined && !inRange(d.targetWeightKg, LIMITS.weightKg))
    out.push(t('Hedef kilo 30–300 kg arası olmalı.', 'Target weight must be 30–300 kg.'));
  if (d.weeklyPaceKg !== undefined && !inRange(d.weeklyPaceKg, LIMITS.weeklyPaceKg))
    out.push(t('Haftalık hız 0.1–1.5 kg olmalı.', 'Weekly pace must be 0.1–1.5 kg.'));
  return out;
}

export function goalsProblems(
  d: Partial<Pick<NutritionGoals, 'calories' | 'proteinG' | 'carbsG' | 'fatG' | 'waterLiters'>>,
  isTr = true
): string[] {
  const out: string[] = [];
  const t = (tr: string, en: string) => (isTr ? tr : en);
  if (d.calories !== undefined && !inRange(d.calories, LIMITS.calories))
    out.push(t('Kalori 800–6000 arası olmalı.', 'Calories must be 800–6000.'));
  if (d.proteinG !== undefined && !inRange(d.proteinG, LIMITS.proteinG))
    out.push(t('Protein 0–500 g olmalı.', 'Protein must be 0–500 g.'));
  if (d.carbsG !== undefined && !inRange(d.carbsG, LIMITS.carbsG))
    out.push(t('Karbonhidrat 0–1000 g olmalı.', 'Carbs must be 0–1000 g.'));
  if (d.fatG !== undefined && !inRange(d.fatG, LIMITS.fatG))
    out.push(t('Yağ 0–400 g olmalı.', 'Fat must be 0–400 g.'));
  if (d.waterLiters !== undefined && !inRange(d.waterLiters, LIMITS.waterLiters))
    out.push(t('Su 0.5–8 litre olmalı.', 'Water must be 0.5–8 L.'));
  return out;
}

/** Apply a profile patch but drop any out-of-range / NaN numeric values. */
export function sanitizeProfile(next: UserProfile, prev: UserProfile): UserProfile {
  return {
    ...next,
    name: sanitizeText(next.name, TEXT_LIMITS.name),
    age: pick(next.age, LIMITS.age, prev.age),
    heightCm: pick(next.heightCm, LIMITS.heightCm, prev.heightCm),
    currentWeightKg: pick(next.currentWeightKg, LIMITS.weightKg, prev.currentWeightKg),
    targetWeightKg: pick(next.targetWeightKg, LIMITS.weightKg, prev.targetWeightKg),
    weeklyPaceKg: pick(next.weeklyPaceKg, LIMITS.weeklyPaceKg, prev.weeklyPaceKg),
  };
}

export function sanitizeGoals(next: NutritionGoals, prev: NutritionGoals): NutritionGoals {
  return {
    ...next,
    calories: pick(next.calories, LIMITS.calories, prev.calories),
    proteinG: pick(next.proteinG, LIMITS.proteinG, prev.proteinG),
    carbsG: pick(next.carbsG, LIMITS.carbsG, prev.carbsG),
    fatG: pick(next.fatG, LIMITS.fatG, prev.fatG),
    waterLiters: pick(next.waterLiters, LIMITS.waterLiters, prev.waterLiters),
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Clean an untrusted AppState (imported JSON, cloud data, tampered localStorage).
 * Falls back to `fallback` for anything malformed so the app never white-screens.
 */
export function sanitizeAppState(raw: unknown, fallback: AppState): AppState {
  if (!isObj(raw)) return fallback;
  const r = raw as Partial<AppState>;
  const profile = sanitizeProfile(
    { ...fallback.profile, ...(isObj(r.profile) ? (r.profile as Partial<UserProfile>) : {}) } as UserProfile,
    fallback.profile
  );
  const goals = sanitizeGoals(
    { ...fallback.goals, ...(isObj(r.goals) ? (r.goals as Partial<NutritionGoals>) : {}) } as NutritionGoals,
    fallback.goals
  );
  const arr = <T,>(v: unknown, d: T[]): T[] => (Array.isArray(v) ? (v as T[]) : d);
  return {
    ...fallback,
    ...r,
    profile,
    goals,
    settings: { ...fallback.settings, ...(isObj(r.settings) ? r.settings : {}) },
    entries: arr(r.entries, fallback.entries).filter(isObj) as AppState['entries'],
    savedFoods: arr(r.savedFoods, fallback.savedFoods).filter(isObj) as AppState['savedFoods'],
    weightHistory: arr(r.weightHistory, fallback.weightHistory)
      .filter((w) => isObj(w) && inRange((w as { weightKg?: unknown }).weightKg, LIMITS.weightKg)) as AppState['weightHistory'],
    chatMessages: arr(r.chatMessages, fallback.chatMessages).filter(isObj) as AppState['chatMessages'],
    waterByDate: isObj(r.waterByDate) ? (r.waterByDate as AppState['waterByDate']) : fallback.waterByDate,
  };
}
