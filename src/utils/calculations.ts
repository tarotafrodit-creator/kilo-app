import { ActivityLevel, DailyLogEntry, Gender, GoalType, Language, NutritionGoals, UnitSystem, UserProfile } from '../types';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  extreme: 1.9,
};

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return formatDateKey(new Date());
}

export function calculateBMR(weightKg: number, heightCm: number, age: number, gender: Gender): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(gender === 'male' ? base + 5 : base - 161);
}

export function calculateBMI(weightKg: number, heightCm: number): number {
  const hM = heightCm / 100;
  if (hM <= 0) return 0;
  return Number((weightKg / (hM * hM)).toFixed(1));
}

export function getBMICategory(bmi: number, lang: Language): {
  label: string;
  colorClass: string;
  badgeBgClass: string;
} {
  if (bmi < 18.5) {
    return {
      label: lang === 'tr' ? 'Zayıf' : 'Underweight',
      colorClass: 'text-blue-600 dark:text-blue-400',
      badgeBgClass: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
    };
  }
  if (bmi < 25) {
    return {
      label: lang === 'tr' ? 'Normal' : 'Normal',
      colorClass: 'text-emerald-600 dark:text-emerald-400',
      badgeBgClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
    };
  }
  if (bmi < 30) {
    return {
      label: lang === 'tr' ? 'Fazla Kilolu' : 'Overweight',
      colorClass: 'text-amber-600 dark:text-amber-400',
      badgeBgClass: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
    };
  }
  return {
    label: lang === 'tr' ? 'Obez' : 'Obese',
    colorClass: 'text-rose-600 dark:text-rose-400',
    badgeBgClass: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  };
}

const KCAL_PER_KG = 7700;

export function calculateNutritionGoals(profile: UserProfile): NutritionGoals {
  const bmr = calculateBMR(profile.currentWeightKg, profile.heightCm, profile.age, profile.gender);
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIERS[profile.activityLevel]);

  // Determine effective goal based on current vs target weight
  let effectiveGoal: GoalType = profile.goalType;
  if (profile.targetWeightKg < profile.currentWeightKg) effectiveGoal = 'lose';
  else if (profile.targetWeightKg > profile.currentWeightKg) effectiveGoal = 'gain';
  else effectiveGoal = 'maintain';

  // 1 kg body weight ≈ 7,700 kcal => 1,100 kcal/day per 1 kg/week
  const rawDailyDelta = Math.round((profile.weeklyPaceKg * KCAL_PER_KG) / 7);
  let targetCalories = tdee;
  if (effectiveGoal === 'lose') {
    if (profile.useSafeDeficitCap) {
      const minCalories = profile.gender === 'male' ? 1500 : 1200;
      const maxSafeDeficit = Math.round(tdee * 0.3);
      const appliedDeficit = Math.min(rawDailyDelta, maxSafeDeficit);
      targetCalories = Math.max(minCalories, tdee - appliedDeficit);
    } else {
      // Respect user's exact selected pace without imposing the 30% cap
      targetCalories = Math.max(1000, tdee - rawDailyDelta);
    }
  } else if (effectiveGoal === 'gain') {
    targetCalories = tdee + rawDailyDelta;
  }

  // 30% Protein / 40% Carbs / 30% Fat macro split
  const proteinG = Math.round((targetCalories * 0.3) / 4);
  const carbsG = Math.round((targetCalories * 0.4) / 4);
  const fatG = Math.round((targetCalories * 0.3) / 9);

  // Water liters (~0.035L per kg + activity bonus)
  const waterLiters = Number(
    Math.min(4.8, Math.max(2.0, profile.currentWeightKg * 0.035 + 0.85)).toFixed(1)
  );

  return {
    calories: targetCalories,
    proteinG,
    carbsG,
    fatG,
    waterLiters,
    bmr,
    tdee,
    customOverride: false,
  };
}

export function estimateGoalTimeline(
  currentWeightKg: number,
  targetWeightKg: number,
  weeklyPaceKg: number,
  lang: Language,
  actualDailyDelta?: number
): { weeks: number; targetDateLabel: string } {
  const diff = Math.abs(currentWeightKg - targetWeightKg);
  const effectiveWeeklyPace =
    actualDailyDelta && actualDailyDelta > 0 ? (actualDailyDelta * 7) / KCAL_PER_KG : weeklyPaceKg;
  if (diff < 0.1 || effectiveWeeklyPace <= 0) {
    return {
      weeks: 0,
      targetDateLabel: lang === 'tr' ? 'Bugün' : 'Today',
    };
  }
  const weeks = Math.max(1, Math.ceil(diff / effectiveWeeklyPace));
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + weeks * 7);
  const formatted = targetDate.toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });
  return {
    weeks,
    targetDateLabel: formatted.charAt(0).toUpperCase() + formatted.slice(1),
  };
}

export function formatWeight(kg: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    return `${(kg * 2.20462).toFixed(1)} lb`;
  }
  return `${Number(kg.toFixed(1))} kg`;
}

export function formatHeight(cm: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    const totalInches = Math.round(cm / 2.54);
    const feet = Math.floor(totalInches / 12);
    const inches = totalInches % 12;
    return `${feet}'${inches}"`;
  }
  return `${Math.round(cm)} cm`;
}

export function formatNumber(n: number, lang: Language): string {
  return Math.round(n).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US');
}

export function computeStreak(entries: DailyLogEntry[]): {
  streakCount: number;
  weekDaysActive: boolean[]; // Mon..Sun of current week
} {
  const datesWithEntries = new Set(entries.map((e) => e.date));
  const today = new Date();
  let streakCount = 0;

  // Count consecutive days backwards from today (or yesterday if nothing logged today yet)
  const cursor = new Date(today);
  if (!datesWithEntries.has(formatDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (datesWithEntries.has(formatDateKey(cursor))) {
    streakCount += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Current week Mon..Sun
  const dayOfWeek = today.getDay(); // 0=Sun, 1=Mon..
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekDaysActive: boolean[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + mondayOffset + i);
    weekDaysActive.push(datesWithEntries.has(formatDateKey(d)));
  }

  return { streakCount, weekDaysActive };
}
