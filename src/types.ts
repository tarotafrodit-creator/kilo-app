export type Gender = 'male' | 'female';
export type GoalType = 'lose' | 'maintain' | 'gain';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very' | 'extreme';
export type ThemeMode = 'light' | 'dark';
export type UnitSystem = 'metric' | 'imperial';
export type Language = 'tr' | 'en';
export type MainTab = 'home' | 'progress' | 'settings';

export interface UserProfile {
  name: string;
  avatarDataUrl?: string;
  gender: Gender;
  age: number;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  goalType: GoalType;
  activityLevel: ActivityLevel;
  weeklyPaceKg: number; // e.g., 0.1 to 1.5
  useSafeDeficitCap?: boolean;
  notificationsEnabled: boolean;
  onboardingCompleted: boolean;
}

export interface NutritionGoals {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterLiters: number;
  bmr: number;
  tdee: number;
  customOverride?: boolean;
}

export type EntryType = 'meal' | 'exercise';

export interface FoodEntry {
  id: string;
  date: string; // YYYY-MM-DD
  createdAt: number;
  type: 'meal';
  name: string;
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  imageDataUrl?: string;
  source: 'photo' | 'text' | 'search' | 'saved' | 'chat' | 'barcode';
  notes?: string;
  mealType?: 'breakfast' | 'lunch' | 'dinner' | 'snack';
}

export interface ExerciseEntry {
  id: string;
  date: string; // YYYY-MM-DD
  createdAt: number;
  type: 'exercise';
  name: string;
  durationMin: number;
  caloriesBurned: number;
  intensityLabel?: string;
}

export type DailyLogEntry = FoodEntry | ExerciseEntry;

export interface SavedFoodItem {
  id: string;
  name: string;
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  category?: string;
}

export interface WeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  suggestedMeal?: {
    name: string;
    portionLabel: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  };
}

export interface AppSettings {
  theme: ThemeMode;
  unitSystem: UnitSystem;
  language: Language;
  geminiApiKey: string;
  geminiModel: string;
  reminderEnabled?: boolean;
  reminderHour?: number;
}

export interface AppState {
  profile: UserProfile;
  goals: NutritionGoals;
  entries: DailyLogEntry[];
  waterByDate: Record<string, number>; // ml per YYYY-MM-DD
  savedFoods: SavedFoodItem[];
  weightHistory: WeightEntry[];
  chatMessages: ChatMessage[];
  settings: AppSettings;
}
