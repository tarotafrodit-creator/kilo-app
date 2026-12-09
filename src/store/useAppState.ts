import { useEffect, useState } from 'react';
import {
  AppSettings,
  AppState,
  ChatMessage,
  DailyLogEntry,
  NutritionGoals,
  SavedFoodItem,
  UserProfile,
  WeightEntry,
} from '../types';
import { calculateNutritionGoals, getTodayKey } from '../utils/calculations';
import {
  LIMITS,
  inRange,
  sanitizeAppState,
  sanitizeGoals,
  sanitizeProfile,
} from '../utils/validation';

const STORAGE_KEY = 'kilo_app_state_v1';

const DEFAULT_PROFILE: UserProfile = {
  name: '',
  gender: 'male',
  age: 31,
  heightCm: 170,
  currentWeightKg: 70,
  targetWeightKg: 65,
  goalType: 'lose',
  activityLevel: 'light',
  weeklyPaceKg: 0.5,
  useSafeDeficitCap: false,
  notificationsEnabled: false,
  onboardingCompleted: false,
};

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  unitSystem: 'metric',
  language: 'tr',
  geminiApiKey: 'configured',
  geminiModel: 'gemini-3-flash-preview',
};

function createInitialState(): AppState {
  const goals = calculateNutritionGoals(DEFAULT_PROFILE);
  return {
    profile: DEFAULT_PROFILE,
    goals,
    entries: [],
    waterByDate: {},
    savedFoods: [
      {
        id: 'saved-1',
        name: '2 Haşlanmış Yumurta & Peynir Kahvaltısı',
        portionLabel: '1 porsiyon',
        calories: 320,
        proteinG: 24,
        carbsG: 4,
        fatG: 23,
      },
      {
        id: 'saved-2',
        name: 'Izgara Tavuk Göğsü + Salata',
        portionLabel: '1 porsiyon (300g)',
        calories: 360,
        proteinG: 48,
        carbsG: 10,
        fatG: 13,
      },
    ],
    weightHistory: [
      {
        id: 'w-init',
        date: getTodayKey(),
        weightKg: DEFAULT_PROFILE.currentWeightKg,
        createdAt: Date.now(),
      },
    ],
    chatMessages: [],
    settings: DEFAULT_SETTINGS,
  };
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const initial = createInitialState();
    const mergedProfile = sanitizeProfile({ ...initial.profile, ...(parsed.profile || {}) }, initial.profile);
    const parsedGoals = sanitizeGoals({ ...initial.goals, ...(parsed.goals || {}) }, initial.goals);
    const syncedGoals = parsedGoals.customOverride
      ? parsedGoals
      : calculateNutritionGoals(mergedProfile);
    return sanitizeAppState(
      {
        ...initial,
        ...parsed,
        profile: mergedProfile,
        goals: syncedGoals,
      },
      initial
    );
  } catch {
    return createInitialState();
  }
}

export function useAppState() {
  const [state, setState] = useState<AppState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.theme]);

  const updateProfile = (patch: Partial<UserProfile>, recalculate = true) => {
    setState((prev) => {
      const nextProfile = sanitizeProfile({ ...prev.profile, ...patch }, prev.profile);
      // Keep goalType aligned with weight targets if changed
      if (nextProfile.targetWeightKg < nextProfile.currentWeightKg) {
        nextProfile.goalType = 'lose';
      } else if (nextProfile.targetWeightKg > nextProfile.currentWeightKg) {
        nextProfile.goalType = 'gain';
      } else {
        nextProfile.goalType = 'maintain';
      }
      const nextGoals =
        recalculate && !prev.goals.customOverride
          ? calculateNutritionGoals(nextProfile)
          : prev.goals;
      return {
        ...prev,
        profile: nextProfile,
        goals: nextGoals,
      };
    });
  };

  const completeOnboarding = (rawProfile: UserProfile) => {
    setState((prev) => {
      const finalProfile = sanitizeProfile(rawProfile, prev.profile);
      const computedGoals = calculateNutritionGoals(finalProfile);
      const today = getTodayKey();
      const hasTodayWeight = prev.weightHistory.some((w) => w.date === today);
      const weightHistory: WeightEntry[] = hasTodayWeight
        ? prev.weightHistory.map((w) =>
            w.date === today ? { ...w, weightKg: finalProfile.currentWeightKg } : w
          )
        : [
            ...prev.weightHistory,
            {
              id: `w-${Date.now()}`,
              date: today,
              weightKg: finalProfile.currentWeightKg,
              createdAt: Date.now(),
            },
          ];
      return {
        ...prev,
        profile: { ...finalProfile, onboardingCompleted: true },
        goals: computedGoals,
        weightHistory,
      };
    });
  };

  const updateGoals = (patch: Partial<NutritionGoals>) => {
    setState((prev) => ({
      ...prev,
      goals: sanitizeGoals({ ...prev.goals, ...patch }, prev.goals),
    }));
  };

  const recalculateGoalsFromProfile = () => {
    setState((prev) => ({
      ...prev,
      goals: calculateNutritionGoals(prev.profile),
    }));
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const addEntry = (entry: DailyLogEntry) => {
    setState((prev) => ({
      ...prev,
      entries: [entry, ...prev.entries],
    }));
  };

  const removeEntry = (id: string) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== id),
    }));
  };

  const updateEntry = (updated: DailyLogEntry) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.map((e) => (e.id === updated.id ? updated : e)),
    }));
  };

  const addWater = (date: string, deltaMl: number) => {
    setState((prev) => {
      const current = prev.waterByDate[date] || 0;
      const next = Math.max(0, current + deltaMl);
      return {
        ...prev,
        waterByDate: { ...prev.waterByDate, [date]: next },
      };
    });
  };

  const toggleSaveFood = (item: SavedFoodItem) => {
    setState((prev) => {
      const exists = prev.savedFoods.some(
        (f) => f.name.toLowerCase() === item.name.toLowerCase()
      );
      if (exists) {
        return {
          ...prev,
          savedFoods: prev.savedFoods.filter(
            (f) => f.name.toLowerCase() !== item.name.toLowerCase()
          ),
        };
      }
      return {
        ...prev,
        savedFoods: [item, ...prev.savedFoods],
      };
    });
  };

  const removeSavedFood = (id: string) => {
    setState((prev) => ({
      ...prev,
      savedFoods: prev.savedFoods.filter((f) => f.id !== id),
    }));
  };

  const addWeightEntry = (weightKg: number, date: string) => {
    if (!inRange(weightKg, LIMITS.weightKg) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    setState((prev) => {
      const entry: WeightEntry = {
        id: `w-${Date.now()}`,
        date,
        weightKg,
        createdAt: Date.now(),
      };
      const updatedHistory = [...prev.weightHistory, entry].sort((a, b) =>
        a.date.localeCompare(b.date)
      );
      const nextProfile = { ...prev.profile, currentWeightKg: weightKg };
      const nextGoals = !prev.goals.customOverride
        ? calculateNutritionGoals(nextProfile)
        : prev.goals;
      return {
        ...prev,
        profile: nextProfile,
        goals: nextGoals,
        weightHistory: updatedHistory,
      };
    });
  };

  const removeWeightEntry = (id: string) => {
    setState((prev) => ({
      ...prev,
      weightHistory: prev.weightHistory.filter((w) => w.id !== id),
    }));
  };

  const appendChatMessages = (msgs: ChatMessage[]) => {
    setState((prev) => ({
      ...prev,
      chatMessages: [...prev.chatMessages, ...msgs],
    }));
  };

  const clearChatMessages = () => {
    setState((prev) => ({
      ...prev,
      chatMessages: [],
    }));
  };

  const resetAllData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(createInitialState());
  };

  const importState = (next: AppState) => {
    setState((prev) => {
      const cleaned = sanitizeAppState(next, prev);
      const goals = cleaned.goals.customOverride
        ? cleaned.goals
        : calculateNutritionGoals(cleaned.profile);
      return { ...cleaned, goals };
    });
  };

  return {
    state,
    updateProfile,
    completeOnboarding,
    updateGoals,
    recalculateGoalsFromProfile,
    updateSettings,
    addEntry,
    removeEntry,
    updateEntry,
    addWater,
    toggleSaveFood,
    removeSavedFood,
    addWeightEntry,
    removeWeightEntry,
    appendChatMessages,
    clearChatMessages,
    resetAllData,
    importState,
  };
}
