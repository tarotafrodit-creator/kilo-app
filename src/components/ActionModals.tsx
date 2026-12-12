import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Dumbbell,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActivityLevel,
  AppState,
  ChatMessage,
  DailyLogEntry,
  ExerciseEntry,
  FoodEntry,
  Gender,
  NutritionGoals,
  SavedFoodItem,
  UserProfile,
} from '../types';
import { EXERCISE_PRESETS, FOOD_CATEGORIES, FOOD_DATABASE } from '../data/catalog';
import {
  analyzeFoodFromPhoto,
  analyzeFoodFromText,
  MealAnalysisResult,
  sendNutritionChat,
} from '../services/gemini';
import { t } from '../i18n/translations';
import {
  calculateNutritionGoals,
  estimateGoalTimeline,
  formatWeight,
  getTodayKey,
} from '../utils/calculations';
import { WheelPicker } from './WheelPicker';
import { BarcodeModalContent } from './BarcodeModalContent';
import {
  TEXT_LIMITS,
  goalsProblems,
  inRange,
  profileProblems,
  sanitizeText,
} from '../utils/validation';

export type ActiveModalType =
  | null
  | 'photo'
  | 'barcode'
  | 'text'
  | 'chat'
  | 'search'
  | 'saved'
  | 'exercise'
  | 'editMeal'
  | 'editExercise'
  | 'addWeight'
  | 'personal'
  | 'nutrition'
  | 'weightGoal'
  | 'weightHistory'
  | 'about';

interface ActionModalsProps {
  modal: ActiveModalType;
  state: AppState;
  selectedDate: string;
  editingMeal: FoodEntry | null;
  editingExercise?: ExerciseEntry | null;
  onClose: () => void;
  onSwitchModal?: (next: ActiveModalType) => void;
  onAddEntry: (entry: DailyLogEntry) => void;
  onUpdateEntry: (entry: DailyLogEntry) => void;
  onRemoveEntry: (id: string) => void;
  onAddWeight: (weightKg: number, date: string) => void;
  onRemoveWeight: (id: string) => void;
  onRemoveSavedFood: (id: string) => void;
  onAppendChat: (msgs: ChatMessage[]) => void;
  onClearChat: () => void;
  onUpdateProfile: (patch: Partial<UserProfile>, recalc?: boolean) => void;
  onUpdateGoals: (patch: Partial<NutritionGoals>) => void;
  onRecalcGoals: () => void;
}

async function compressImageToBase64(file: File): Promise<{ base64: string; mimeType: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Dosya okunamadı'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Görsel yüklenemedi'));
      img.onload = () => {
        const maxDim = 640;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas hatası'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ base64, mimeType: 'image/jpeg', dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const ActionModals: React.FC<ActionModalsProps> = ({
  modal,
  state,
  selectedDate,
  editingMeal,
  editingExercise,
  onClose,
  onSwitchModal,
  onAddEntry,
  onUpdateEntry,
  onRemoveEntry,
  onAddWeight,
  onRemoveWeight,
  onRemoveSavedFood,
  onAppendChat,
  onClearChat,
  onUpdateProfile,
  onUpdateGoals,
  onRecalcGoals,
}) => {
  const { profile, goals, settings, entries, savedFoods, weightHistory, chatMessages } = state;
  const isTr = settings.language === 'tr';
  const tr = t(settings.language);

  // Photo analysis state
  const photoInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [photoBase64, setPhotoBase64] = useState<string>('');
  const [photoMime, setPhotoMime] = useState<string>('image/jpeg');
  const [photoNote, setPhotoNote] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [analysisResult, setAnalysisResult] = useState<MealAnalysisResult | null>(null);
  const [portionMult, setPortionMult] = useState(1);

  // Text analysis state
  const [textDesc, setTextDesc] = useState('');

  // Chat state
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');

  // Search food state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState<string>('Tümü');
  const [catalogMult, setCatalogMult] = useState(1);
  const [customFoodOpen, setCustomFoodOpen] = useState(false);
  const [customFood, setCustomFood] = useState({
    name: '',
    portionLabel: '1 porsiyon',
    calories: 250,
    proteinG: 15,
    carbsG: 25,
    fatG: 8,
  });

  // Exercise state
  const [selectedExId, setSelectedExId] = useState(EXERCISE_PRESETS[0].id);
  const [exIntensity, setExIntensity] = useState<'low' | 'medium' | 'high'>('medium');
  const [manualBurned, setManualBurned] = useState<number | null>(null);
  const [editingBurned, setEditingBurned] = useState(false);
  const burnDragRef = useRef<{ startY: number; startVal: number; moved: boolean } | null>(null);
  const [exDuration, setExDuration] = useState(30);
  const [customExName, setCustomExName] = useState('');

  // Weight modal state
  const [newWeight, setNewWeight] = useState(profile.currentWeightKg);
  const [newWeightInput, setNewWeightInput] = useState(profile.currentWeightKg.toFixed(1));
  const [newWeightDate, setNewWeightDate] = useState(getTodayKey());

  const weightWholeOptions = useMemo(
    () => Array.from({ length: 220 - 35 + 1 }, (_, i) => ({ value: 35 + i, label: `${35 + i}` })),
    []
  );
  const weightTenthOptions = useMemo(
    () => Array.from({ length: 10 }, (_, d) => ({ value: d, label: `.${d} kg` })),
    []
  );

  const applyNewWeight = (val: number) => {
    const rounded = Math.round(Math.min(220, Math.max(35, val)) * 10) / 10;
    setNewWeight(rounded);
    setNewWeightInput(rounded.toFixed(1));
  };

  const totalTenths = Math.round(newWeight * 10);
  const weightWhole = Math.floor(totalTenths / 10);
  const weightTenth = totalTenths % 10;

  // Client-side cooldown to stop accidental double-taps / Enter spam hitting the AI API
  const lastCallRef = useRef(0);
  const tooSoon = () => {
    const now = Date.now();
    if (now - lastCallRef.current < 2000) return true;
    lastCallRef.current = now;
    return false;
  };


  // Personal / Nutrition / WeightGoal edits
  const [personalDraft, setPersonalDraft] = useState({
    gender: profile.gender,
    age: profile.age,
    heightCm: profile.heightCm,
    activityLevel: profile.activityLevel,
  });
  const [goalsDraft, setGoalsDraft] = useState({
    calories: goals.calories,
    proteinG: goals.proteinG,
    carbsG: goals.carbsG,
    fatG: goals.fatG,
    waterLiters: goals.waterLiters,
  });
  const [weightGoalDraft, setWeightGoalDraft] = useState({
    currentWeightKg: profile.currentWeightKg,
    targetWeightKg: profile.targetWeightKg,
    weeklyPaceKg: profile.weeklyPaceKg,
    useSafeDeficitCap: Boolean(profile.useSafeDeficitCap),
  });
  const [editMealDraft, setEditMealDraft] = useState({
    name: '',
    portionLabel: '',
    calories: '0',
    proteinG: '0',
    carbsG: '0',
    fatG: '0',
  });
  const [editPortionMult, setEditPortionMult] = useState(1);

  const [editExerciseDraft, setEditExerciseDraft] = useState({
    name: '',
    durationMin: '',
    caloriesBurned: '',
  });

  useEffect(() => {
    if (modal === 'editMeal' && editingMeal) {
      setEditPortionMult(1);
      setEditMealDraft({
        name: editingMeal.name,
        portionLabel: editingMeal.portionLabel,
        calories: String(editingMeal.calories),
        proteinG: String(editingMeal.proteinG),
        carbsG: String(editingMeal.carbsG),
        fatG: String(editingMeal.fatG),
      });
    } else if (modal === 'editExercise' && editingExercise) {
      setEditExerciseDraft({
        name: editingExercise.name,
        durationMin: String(editingExercise.durationMin),
        caloriesBurned: String(editingExercise.caloriesBurned),
      });
    } else if (modal === 'weightGoal') {
      setWeightGoalDraft({
        currentWeightKg: profile.currentWeightKg,
        targetWeightKg: profile.targetWeightKg,
        weeklyPaceKg: profile.weeklyPaceKg,
        useSafeDeficitCap: Boolean(profile.useSafeDeficitCap),
      });
    } else if (modal === 'personal') {
      setPersonalDraft({
        gender: profile.gender,
        age: profile.age,
        heightCm: profile.heightCm,
        activityLevel: profile.activityLevel,
      });
    } else if (modal === 'nutrition') {
      setGoalsDraft({
        calories: goals.calories,
        proteinG: goals.proteinG,
        carbsG: goals.carbsG,
        fatG: goals.fatG,
        waterLiters: goals.waterLiters,
      });
    } else if (modal === 'addWeight') {
      setNewWeight(profile.currentWeightKg);
      setNewWeightInput(profile.currentWeightKg.toFixed(1));
      setNewWeightDate(getTodayKey());
    } else if (modal === 'search' || modal === 'saved') {
      setCatalogMult(1);
      if (modal === 'search') setSearchCategory('Tümü');
    }
  }, [modal, profile, goals, editingMeal]);

  const personalErrors = profileProblems(
    {
      age: personalDraft.age,
      heightCm: personalDraft.heightCm,
    },
    isTr
  );
  const goalsErrors = goalsProblems(goalsDraft, isTr);
  const weightGoalErrors = profileProblems(
    {
      currentWeightKg: weightGoalDraft.currentWeightKg,
      targetWeightKg: weightGoalDraft.targetWeightKg,
      weeklyPaceKg: weightGoalDraft.weeklyPaceKg,
    },
    isTr
  );

  const weightGoalPreview = useMemo(() => {
    const previewGoals = calculateNutritionGoals({
      ...profile,
      currentWeightKg: weightGoalDraft.currentWeightKg,
      targetWeightKg: weightGoalDraft.targetWeightKg,
      weeklyPaceKg: weightGoalDraft.weeklyPaceKg,
      useSafeDeficitCap: weightGoalDraft.useSafeDeficitCap,
    });
    const actualDeficit = Math.max(0, previewGoals.tdee - previewGoals.calories);
    const tl = estimateGoalTimeline(
      weightGoalDraft.currentWeightKg,
      weightGoalDraft.targetWeightKg,
      weightGoalDraft.weeklyPaceKg,
      settings.language,
      weightGoalDraft.useSafeDeficitCap && actualDeficit > 0 ? actualDeficit : undefined
    );
    const exactDate = new Date();
    exactDate.setDate(exactDate.getDate() + tl.weeks * 7);
    const exactDateStr =
      tl.weeks === 0
        ? isTr
          ? 'Bugün'
          : 'Today'
        : exactDate.toLocaleDateString(isTr ? 'tr-TR' : 'en-US', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          });
    return {
      calories: previewGoals.calories,
      weeks: tl.weeks,
      exactDateStr,
    };
  }, [profile, weightGoalDraft, settings.language, isTr]);

  const normalizeTr = (str: string) =>
    str
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c');

  const filteredDb = useMemo(() => {
    const q = normalizeTr(searchQuery.trim());
    return FOOD_DATABASE.filter((f) => {
      if (searchCategory !== 'Tümü' && f.category !== searchCategory) return false;
      if (!q) return true;
      return (
        normalizeTr(f.name).includes(q) ||
        normalizeTr(f.category || '').includes(q) ||
        normalizeTr(f.portionLabel).includes(q)
      );
    });
  }, [searchQuery, searchCategory]);

  // Compute remaining macros for AI Chat context
  const todayStats = useMemo(() => {
    const dayEntries = entries.filter((e) => e.date === selectedDate);
    let consumed = 0;
    let burned = 0;
    let p = 0;
    let c = 0;
    let f = 0;
    for (const e of dayEntries) {
      if (e.type === 'meal') {
        consumed += e.calories;
        p += e.proteinG;
        c += e.carbsG;
        f += e.fatG;
      } else {
        burned += e.caloriesBurned;
      }
    }
    return {
      dayEntries,
      remCal: goals.calories + burned - consumed,
      remP: goals.proteinG - p,
      remC: goals.carbsG - c,
      remF: goals.fatG - f,
    };
  }, [entries, selectedDate, goals]);

  if (!modal) return null;

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnalysisError('');
    setAnalysisResult(null);
    setPortionMult(1);
    try {
      const compressed = await compressImageToBase64(file);
      setPhotoPreview(compressed.dataUrl);
      setPhotoBase64(compressed.base64);
      setPhotoMime(compressed.mimeType);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Görsel işlenemedi');
    }
  };

  const handleRunPhotoAnalysis = async () => {
    if (!photoBase64 || analyzing || tooSoon()) return;
    setAnalyzing(true);
    setAnalysisError('');
    try {
      const res = await analyzeFoodFromPhoto(
        '',
        settings.geminiModel,
        photoBase64,
        photoMime,
        photoNote,
        settings.language
      );
      setAnalysisResult(res);
      setPortionMult(1);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Analiz başarısız');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRunTextAnalysis = async () => {
    if (!textDesc.trim() || analyzing || tooSoon()) return;
    setAnalyzing(true);
    setAnalysisError('');
    try {
      const res = await analyzeFoodFromText(
        '',
        settings.geminiModel,
        textDesc.trim(),
        settings.language
      );
      setAnalysisResult(res);
      setPortionMult(1);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Analiz başarısız');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleLogAnalyzedMeal = (source: 'photo' | 'text') => {
    if (!analysisResult) return;
    onAddEntry({
      id: `meal-${Date.now()}`,
      date: selectedDate,
      createdAt: Date.now(),
      type: 'meal',
      name: analysisResult.mealTitle,
      portionLabel:
        portionMult === 1
          ? analysisResult.items.map((i) => i.name).slice(0, 2).join(', ') || '1 porsiyon'
          : `${portionMult}x porsiyon`,
      calories: Math.round(analysisResult.totalCalories * portionMult),
      proteinG: Math.round(analysisResult.totalProteinG * portionMult),
      carbsG: Math.round(analysisResult.totalCarbsG * portionMult),
      fatG: Math.round(analysisResult.totalFatG * portionMult),
      imageDataUrl: source === 'photo' ? photoPreview : undefined,
      source,
      notes: analysisResult.healthNote,
    });
    setAnalysisResult(null);
    setPhotoPreview('');
    setPhotoBase64('');
    setTextDesc('');
    onClose();
  };

  const handleSendChat = async (customPrompt?: string) => {
    if (chatLoading || tooSoon()) return;
    const msgText = (customPrompt ?? chatInput).trim().slice(0, TEXT_LIMITS.chat);
    if (!msgText) return;
    setChatError('');
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: msgText,
      timestamp: Date.now(),
    };
    onAppendChat([userMsg]);
    if (!customPrompt) setChatInput('');
    setChatLoading(true);
    try {
      const res = await sendNutritionChat('', settings.geminiModel, chatMessages, msgText, {
        profile,
        goals,
        remainingCalories: todayStats.remCal,
        remainingProtein: todayStats.remP,
        remainingCarbs: todayStats.remC,
        remainingFat: todayStats.remF,
        todayEntries: todayStats.dayEntries,
        lang: settings.language,
      });
      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        timestamp: Date.now(),
        suggestedMeal: res.suggestedMeal || undefined,
      };
      onAppendChat([aiMsg]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Sohbet hatası');
    } finally {
      setChatLoading(false);
    }
  };

  const handleLogCatalogFood = (item: SavedFoodItem, source: 'search' | 'saved') => {
    onAddEntry({
      id: `meal-${Date.now()}`,
      date: selectedDate,
      createdAt: Date.now(),
      type: 'meal',
      name: item.name,
      portionLabel: catalogMult === 1 ? item.portionLabel : `${item.portionLabel} (${catalogMult}x)`,
      calories: Math.round(item.calories * catalogMult),
      proteinG: Math.round(item.proteinG * catalogMult),
      carbsG: Math.round(item.carbsG * catalogMult),
      fatG: Math.round(item.fatG * catalogMult),
      source,
    });
    onClose();
  };

  const renderCatalogCard = (item: SavedFoodItem) => (
    <div
      key={item.id}
      className="rounded-2xl border border-neutral-200/80 dark:border-neutral-800 p-3 flex items-center justify-between gap-3"
    >
      <div className="min-w-0">
        <div className="font-bold text-sm truncate">{item.name}</div>
        <div className="text-xs text-neutral-400">
          {item.portionLabel} · P:{Math.round(item.proteinG * catalogMult)}g K:
          {Math.round(item.carbsG * catalogMult)}g Y:{Math.round(item.fatG * catalogMult)}g
        </div>
      </div>
      <button
        type="button"
        onClick={() => handleLogCatalogFood(item, 'search')}
        className="px-3 py-1.5 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-bold shrink-0"
      >
        + {Math.round(item.calories * catalogMult)} kcal
      </button>
    </div>
  );

  const isCustomExercise = selectedExId === 'other';
  const selectedEx = EXERCISE_PRESETS.find((e) => e.id === selectedExId) || EXERCISE_PRESETS[0];
  const intensityMultiplier = exIntensity === 'low' ? 0.75 : exIntensity === 'high' ? 1.3 : 1;
  const baseMet = isCustomExercise
    ? exIntensity === 'low'
      ? 3.5
      : exIntensity === 'high'
        ? 8.5
        : 5.5
    : selectedEx.met * intensityMultiplier;
  const estimatedBurned = Math.round(
    ((baseMet * 3.5 * profile.currentWeightKg) / 200) * exDuration
  );
  const displayedBurned = manualBurned ?? estimatedBurned;

  const modalTitleMap: Record<Exclude<ActiveModalType, null>, string> = {
    photo: tr.photoAnalysis,
    barcode: tr.barcodeScan,
    text: tr.textAnalysis,
    chat: tr.aiChat,
    search: tr.searchFood,
    saved: tr.savedFoods,
    exercise: tr.addExercise,
    editMeal: isTr ? 'Öğünü Düzenle' : 'Edit Meal',
    editExercise: isTr ? 'Egzersizi Düzenle' : 'Edit Exercise',
    addWeight: tr.addWeight,
    personal: tr.personalInfo,
    nutrition: tr.nutritionGoals,
    weightGoal: tr.targetAndWeight,
    weightHistory: tr.weightHistory,
    about: isTr ? 'KiloVer Hakkında' : 'About KiloVer',
  };

  return (
    <div
      className="absolute inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end justify-center animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-h-[90%] rounded-t-[32px] bg-white dark:bg-[#14171D] text-neutral-900 dark:text-neutral-50 border-t border-neutral-200 dark:border-neutral-800 flex flex-col overflow-hidden animate-float-up shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sheet Header */}
        <div className="px-5 pt-4 pb-3 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between shrink-0">
          <h3 className="text-lg font-extrabold tracking-tight">{modalTitleMap[modal]}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center hover:bg-neutral-200 dark:hover:bg-neutral-700"
            aria-label={tr.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sheet Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 no-scrollbar">
          {/* 0. BARCODE SCANNER */}
          {modal === 'barcode' && (
            <BarcodeModalContent
              language={settings.language}
              selectedDate={selectedDate}
              onAddEntry={onAddEntry}
              onClose={onClose}
              onSwitchToPhoto={() => onSwitchModal?.('photo')}
            />
          )}

          {/* 1. PHOTO ANALYSIS */}
          {modal === 'photo' && (
            <>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoSelect}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handlePhotoSelect}
              />

              {!photoPreview ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="rounded-3xl border border-neutral-200/90 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 py-7 px-3 flex flex-col items-center justify-center text-center gap-2.5 hover:border-emerald-500 active:scale-[0.98] transition"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center">
                        <Camera className="w-7 h-7" />
                      </div>
                      <div className="text-sm font-bold">
                        {isTr ? 'Kamera ile Çek' : 'Take Photo'}
                      </div>
                      <div className="text-xs text-neutral-400">
                        {isTr ? 'Anında fotoğraf çek' : 'Snap a meal photo'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="rounded-3xl border border-neutral-200/90 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 py-7 px-3 flex flex-col items-center justify-center text-center gap-2.5 hover:border-emerald-500 active:scale-[0.98] transition"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <ImagePlus className="w-7 h-7" />
                      </div>
                      <div className="text-sm font-bold">
                        {isTr ? 'Galeriden Seç' : 'Choose Photo'}
                      </div>
                      <div className="text-xs text-neutral-400">
                        {isTr ? 'Fotoğraf yükle' : 'Pick from library'}
                      </div>
                    </button>
                  </div>

                  <p className="text-xs text-neutral-400 text-center">
                    {isTr
                      ? 'Yapay zeka kaloriyi ve makroları otomatik çıkarır'
                      : 'AI estimates calories & macros automatically'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative rounded-3xl overflow-hidden border border-neutral-200 dark:border-neutral-800">
                    <img src={photoPreview} alt="Meal" className="w-full max-h-56 object-cover" />
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-black/70 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <ImagePlus className="w-5 h-5" />
                      {isTr ? 'Değiştir' : 'Change'}
                    </button>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300 block mb-1.5">
                      {isTr
                        ? 'Eklemek veya belirtmek istedikleriniz (İsteğe bağlı)'
                        : 'Details or corrections to note (Optional)'}
                    </label>
                    <textarea
                      rows={2}
                      value={photoNote}
                      maxLength={TEXT_LIMITS.photoNote}
                      onChange={(e) => setPhotoNote(e.target.value)}
                      placeholder={
                        isTr
                          ? 'Örn: Peynir: İzmir tulumu, ekmeklerin tanesi 30g, sossuz...'
                          : 'e.g. Cheese is feta, bread slices 30g each, no sauce...'
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  {!analysisResult && (
                    <button
                      type="button"
                      onClick={handleRunPhotoAnalysis}
                      disabled={analyzing}
                      className="w-full py-3.5 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {analyzing ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          <span>{isTr ? 'Analiz ediliyor...' : 'Analyzing...'}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-5 h-5" />
                          <span>{isTr ? 'Fotoğrafı Analiz Et' : 'Analyze Photo'}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}

              {analysisError && (
                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 text-xs font-semibold">
                  {analysisError}
                </div>
              )}

              {analysisResult && (
                <div className="rounded-3xl bg-emerald-50/60 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-base">{analysisResult.mealTitle}</div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                        {analysisResult.healthNote}
                      </div>
                    </div>
                    <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 shrink-0">
                      {Math.round(analysisResult.totalCalories * portionMult)} kcal
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold">
                    <div className="py-2 rounded-xl bg-white dark:bg-neutral-900">
                      Protein: {Math.round(analysisResult.totalProteinG * portionMult)}g
                    </div>
                    <div className="py-2 rounded-xl bg-white dark:bg-neutral-900">
                      Karb: {Math.round(analysisResult.totalCarbsG * portionMult)}g
                    </div>
                    <div className="py-2 rounded-xl bg-white dark:bg-neutral-900">
                      Yağ: {Math.round(analysisResult.totalFatG * portionMult)}g
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {analysisResult.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs py-1 border-b border-emerald-200/50 dark:border-emerald-500/15 last:border-0"
                      >
                        <span>
                          <strong>{item.name}</strong> ({item.portionLabel})
                        </span>
                        <span className="font-semibold">
                          {Math.round(item.calories * portionMult)} kcal
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Portion Multiplier */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-semibold text-neutral-500">
                      {isTr ? 'Porsiyon Çarpanı:' : 'Portion:'}
                    </span>
                    <div className="flex gap-1.5">
                      {[0.5, 1, 1.5, 2].map((mult) => (
                        <button
                          key={mult}
                          type="button"
                          onClick={() => setPortionMult(mult)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                            portionMult === mult
                              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
                              : 'bg-white dark:bg-neutral-800'
                          }`}
                        >
                          {mult}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleLogAnalyzedMeal('photo')}
                    className="w-full py-3.5 rounded-2xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 transition"
                  >
                    {isTr ? 'Öğüne Ekle' : 'Add Meal'}
                  </button>
                </div>
              )}
            </>
          )}

          {/* 2. TEXT ANALYSIS */}
          {modal === 'text' && (
            <>
              <textarea
                rows={3}
                value={textDesc}
                maxLength={TEXT_LIMITS.mealText}
                onChange={(e) => setTextDesc(e.target.value)}
                placeholder={
                  isTr
                    ? 'Örn: Sabah 2 haşlanmış yumurta, 1 dilim tam buğday ekmeği, 5 zeytin ve 1 fincan şekersiz kahve içtim.'
                    : 'e.g. 2 boiled eggs, 1 slice whole wheat toast, 5 olives and black coffee'
                }
                className="w-full p-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />

              <div className="flex flex-wrap gap-1.5">
                {(isTr
                  ? [
                      '2 haşlanmış yumurta ve 1 dilim beyaz peynir',
                      '150g ızgara tavuk göğsü ve bulgur pilavı',
                      '1 adet lahmacun ve ayran',
                    ]
                  : [
                      '2 boiled eggs and avocado toast',
                      '150g grilled chicken breast with rice',
                    ]
                ).map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => setTextDesc(example)}
                    className="text-xs px-2.5 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 transition text-left"
                  >
                    {example}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleRunTextAnalysis}
                disabled={analyzing || !textDesc.trim()}
                className="w-full py-3.5 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>{isTr ? 'Hesaplanıyor...' : 'Calculating...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    <span>{isTr ? 'Metni Analiz Et' : 'Analyze Meal'}</span>
                  </>
                )}
              </button>

              {analysisError && (
                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 text-xs font-semibold">
                  {analysisError}
                </div>
              )}

              {analysisResult && (
                <div className="rounded-3xl bg-emerald-50/60 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-extrabold text-base">{analysisResult.mealTitle}</div>
                      <div className="text-xs text-neutral-500 mt-0.5">
                        {analysisResult.healthNote}
                      </div>
                    </div>
                    <div className="text-xl font-extrabold text-emerald-600 shrink-0">
                      {analysisResult.totalCalories} kcal
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold">
                    <div className="py-2 rounded-xl bg-white dark:bg-neutral-900">
                      Protein: {analysisResult.totalProteinG}g
                    </div>
                    <div className="py-2 rounded-xl bg-white dark:bg-neutral-900">
                      Karb: {analysisResult.totalCarbsG}g
                    </div>
                    <div className="py-2 rounded-xl bg-white dark:bg-neutral-900">
                      Yağ: {analysisResult.totalFatG}g
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleLogAnalyzedMeal('text')}
                    className="w-full py-3.5 rounded-2xl bg-emerald-600 text-white font-bold text-sm"
                  >
                    {isTr ? 'Öğüne Ekle' : 'Add Meal'}
                  </button>
                </div>
              )}
            </>
          )}

          {/* 3. KILO AI CHAT */}
          {modal === 'chat' && (
            <div className="flex flex-col h-[62vh]">
              <div className="flex items-center justify-between text-xs text-neutral-500 py-2">
                <span>
                  {isTr ? 'Kalan:' : 'Remaining:'}{' '}
                  <strong className="text-neutral-900 dark:text-white">
                    {Math.round(todayStats.remCal)} kcal
                  </strong>{' '}
                  (P:{Math.round(todayStats.remP)}g · K:{Math.round(todayStats.remC)}g · Y:
                  {Math.round(todayStats.remF)}g)
                </span>
                {chatMessages.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearChat}
                    className="text-rose-500 font-semibold"
                  >
                    {isTr ? 'Temizle' : 'Clear'}
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-1 no-scrollbar">
                {chatMessages.length === 0 && (
                  <div className="py-6 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center mx-auto">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <div className="text-sm font-bold">
                      {isTr ? 'KiloVer AI Beslenme Koçu' : 'KiloVer AI Nutrition Coach'}
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                      {(isTr
                        ? [
                            'Kalan kalorime göre akşam yemeği öner',
                            'Protein açığımı nasıl kapatabilirim?',
                            'Sağlıklı 200 kalorilik atıştırmalık öner',
                          ]
                        : [
                            'Suggest a dinner for my remaining calories',
                            'How can I hit my protein goal today?',
                          ]
                      ).map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => handleSendChat(chip)}
                          className="px-3 py-2 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-xs font-semibold hover:bg-neutral-200 dark:hover:bg-neutral-700 transition"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                        msg.role === 'user'
                          ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-br-sm'
                          : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-bl-sm'
                      }`}
                    >
                      {msg.text}
                    </div>
                    {msg.suggestedMeal && (
                      <div className="mt-2 max-w-[85%] rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs font-bold">
                          <span>{msg.suggestedMeal.name}</span>
                          <span className="text-emerald-600">
                            {msg.suggestedMeal.calories} kcal
                          </span>
                        </div>
                        <div className="text-xs text-neutral-500">
                          P:{msg.suggestedMeal.proteinG}g · K:{msg.suggestedMeal.carbsG}g · Y:
                          {msg.suggestedMeal.fatG}g
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onAddEntry({
                              id: `meal-${Date.now()}`,
                              date: selectedDate,
                              createdAt: Date.now(),
                              type: 'meal',
                              name: msg.suggestedMeal!.name,
                              portionLabel: msg.suggestedMeal!.portionLabel,
                              calories: msg.suggestedMeal!.calories,
                              proteinG: msg.suggestedMeal!.proteinG,
                              carbsG: msg.suggestedMeal!.carbsG,
                              fatG: msg.suggestedMeal!.fatG,
                              source: 'chat',
                            });
                            onClose();
                          }}
                          className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                        >
                          + {isTr ? 'Öğüne Ekle' : 'Log Meal'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {chatLoading && (
                  <div className="flex items-center gap-2 text-xs text-neutral-400">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>{isTr ? 'KiloVer AI düşünüyor...' : 'Thinking...'}</span>
                  </div>
                )}
              </div>

              {chatError && (
                <div className="text-xs text-rose-500 font-semibold py-1">{chatError}</div>
              )}

              <div className="pt-3 flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  maxLength={TEXT_LIMITS.chat}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                  placeholder={isTr ? 'Ne yemek istersin? Sor...' : 'Ask KiloVer AI...'}
                  className="flex-1 px-4 py-3 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleSendChat()}
                  disabled={chatLoading || !chatInput.trim()}
                  className="w-12 h-12 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center disabled:opacity-40"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {/* 4. SEARCH FOOD */}
          {modal === 'search' && (
            <>
              <div className="relative">
                <Search className="w-5 h-5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isTr ? 'Yiyecek ara (karnıyarık, yumurta, elma...)' : 'Search foods...'}
                  className="w-full pl-11 pr-4 py-3 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm focus:outline-none"
                />
              </div>

              {savedFoods.length > 0 && !searchQuery.trim() && (
                <div className="space-y-2">
                  <div className="text-xs font-bold tracking-wider text-emerald-600 dark:text-emerald-400 px-1">
                    {isTr ? 'KAYITLI YİYECEKLER' : 'SAVED FOODS'}
                  </div>
                  <div className="space-y-1.5">
                    {savedFoods.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/40 dark:bg-emerald-500/10 p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-sm truncate">{item.name}</div>
                          <div className="text-xs text-neutral-500 dark:text-neutral-400">
                            {Math.round(item.calories * catalogMult)} kcal · P:{Math.round(item.proteinG * catalogMult)}g K:{Math.round(item.carbsG * catalogMult)}g Y:{Math.round(item.fatG * catalogMult)}g
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleLogCatalogFood(item, 'saved')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shrink-0"
                        >
                          + {tr.add}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveSavedFood(item.id)}
                          className="p-1.5 text-neutral-400 hover:text-rose-500"
                          aria-label={tr.delete}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Category Filter Strip */}
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {FOOD_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSearchCategory(cat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition shrink-0 ${
                      searchCategory === cat
                        ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setCustomFoodOpen((v) => !v)}
                className="w-full py-2.5 px-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-5 h-5" />
                <span>{isTr ? 'Listede yoksa manuel ekle' : 'Add custom food manually'}</span>
              </button>

              {customFoodOpen && (
                <div className="p-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-700 space-y-2.5">
                  <input
                    type="text"
                    value={customFood.name}
                    onChange={(e) => setCustomFood({ ...customFood, name: e.target.value })}
                    placeholder={isTr ? 'Yiyecek adı' : 'Food name'}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm"
                  />
                  <div className="grid grid-cols-4 gap-2 text-xs">
                    <div>
                      <span className="text-neutral-400">Kcal</span>
                      <input
                        type="number"
                        value={customFood.calories}
                        onChange={(e) =>
                          setCustomFood({ ...customFood, calories: Number(e.target.value) })
                        }
                        className="w-full mt-0.5 px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                      />
                    </div>
                    <div>
                      <span className="text-neutral-400">Prot(g)</span>
                      <input
                        type="number"
                        value={customFood.proteinG}
                        onChange={(e) =>
                          setCustomFood({ ...customFood, proteinG: Number(e.target.value) })
                        }
                        className="w-full mt-0.5 px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                      />
                    </div>
                    <div>
                      <span className="text-neutral-400">Karb(g)</span>
                      <input
                        type="number"
                        value={customFood.carbsG}
                        onChange={(e) =>
                          setCustomFood({ ...customFood, carbsG: Number(e.target.value) })
                        }
                        className="w-full mt-0.5 px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                      />
                    </div>
                    <div>
                      <span className="text-neutral-400">Yağ(g)</span>
                      <input
                        type="number"
                        value={customFood.fatG}
                        onChange={(e) =>
                          setCustomFood({ ...customFood, fatG: Number(e.target.value) })
                        }
                        className="w-full mt-0.5 px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const name = sanitizeText(customFood.name, 60);
                      const valid =
                        name &&
                        inRange(customFood.calories, [0, 5000]) &&
                        inRange(customFood.proteinG, [0, 500]) &&
                        inRange(customFood.carbsG, [0, 800]) &&
                        inRange(customFood.fatG, [0, 500]);
                      if (!valid) return;
                      handleLogCatalogFood(
                        { id: `custom-${Date.now()}`, ...customFood, name },
                        'search'
                      );
                    }}
                    className="w-full py-2.5 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-bold"
                  >
                    {tr.add}
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="text-xs text-neutral-400">
                  {isTr ? 'Porsiyon Çarpanı' : 'Portion'}
                </span>
                <div className="flex items-center gap-1.5">
                  {[0.5, 1, 1.5, 2, 3].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setCatalogMult(m)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold transition ${
                        catalogMult === m
                          ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
                          : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                      }`}
                    >
                      {m}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {filteredDb.map(renderCatalogCard)}

                {filteredDb.length === 0 && (
                  <div className="text-center py-6 space-y-3">
                    <div className="text-xs text-neutral-400">
                      {isTr
                        ? 'Listede bulunamadı. İstersen AI ile hemen hesaplatabilir veya yukarıdan manuel ekleyebilirsin.'
                        : 'Not found in list. Calculate with AI or add manually above.'}
                    </div>
                    {searchQuery.trim().length > 0 && onSwitchModal && (
                      <button
                        type="button"
                        onClick={() => {
                          setTextDesc(searchQuery.trim());
                          setAnalysisResult(null);
                          setAnalysisError('');
                          onSwitchModal('text');
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-bold"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>{isTr ? `"${searchQuery.trim()}" için AI ile Hesapla` : 'Calculate with AI'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {/* 5. SAVED FOODS */}
          {modal === 'saved' && (
            <div className="space-y-2.5">
              {savedFoods.length === 0 ? (
                <div className="text-center py-10 text-sm text-neutral-400">
                  {isTr
                    ? 'Henüz kayıtlı yiyeceğiniz yok. Anasayfadaki yemeklerin yer imi ikonuna dokunarak kaydedebilirsiniz.'
                    : 'No saved foods yet. Tap the bookmark icon on any logged meal to save it.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-xs text-neutral-400">
                      {isTr ? 'Porsiyon Çarpanı' : 'Portion'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[0.5, 1, 1.5, 2, 3].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setCatalogMult(m)}
                          className={`px-2.5 py-1 rounded-xl text-xs font-bold transition ${
                            catalogMult === m
                              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
                              : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                          }`}
                        >
                          {m}x
                        </button>
                      ))}
                    </div>
                  </div>
                  {savedFoods.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-neutral-200/80 dark:border-neutral-800 p-3.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm truncate">{item.name}</div>
                        <div className="text-xs text-neutral-400">
                          {Math.round(item.calories * catalogMult)} kcal · P:
                          {Math.round(item.proteinG * catalogMult)}g K:
                          {Math.round(item.carbsG * catalogMult)}g Y:
                          {Math.round(item.fatG * catalogMult)}g
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLogCatalogFood(item, 'saved')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shrink-0"
                      >
                        + {tr.add}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveSavedFood(item.id)}
                        className="p-2 text-neutral-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. EXERCISE */}
          {modal === 'exercise' && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                {EXERCISE_PRESETS.map((ex) => {
                  const selected = ex.id === selectedExId;
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => {
                        setSelectedExId(ex.id);
                        const defaultInt =
                          ex.met <= 3.5 ? 'low' : ex.met >= 7.8 ? 'high' : 'medium';
                        setExIntensity(defaultInt);
                        setManualBurned(null);
                      }}
                      className={`p-3 rounded-2xl border-2 text-left transition flex items-center gap-2.5 ${
                        selected
                          ? 'border-neutral-900 dark:border-white bg-neutral-50 dark:bg-neutral-800'
                          : 'border-neutral-200 dark:border-neutral-800'
                      }`}
                    >
                      <span className="text-xl">{ex.emoji}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          {isTr ? ex.nameTr : ex.nameEn}
                        </div>
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExId('other');
                    setExIntensity('medium');
                    setManualBurned(null);
                  }}
                  className={`col-span-2 p-3 rounded-2xl border-2 text-left transition flex items-center gap-2.5 ${
                    isCustomExercise
                      ? 'border-neutral-900 dark:border-white bg-neutral-50 dark:bg-neutral-800'
                      : 'border-dashed border-neutral-300 dark:border-neutral-700'
                  }`}
                >
                  <span className="text-xl">➕</span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold">
                      {isTr ? 'Diğer / Özel Spor Dalı' : 'Other / Custom Sport'}
                    </div>
                    <div className="text-xs text-neutral-400">
                      {isTr ? 'Kendi sporunu yaz ve yoğunluk seç' : 'Enter your own sport & intensity'}
                    </div>
                  </div>
                </button>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1.5">
                  {isTr ? 'Yoğunluk' : 'Intensity'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'low', labelTr: 'Düşük', labelEn: 'Low' },
                      { id: 'medium', labelTr: 'Orta', labelEn: 'Medium' },
                      { id: 'high', labelTr: 'Yüksek', labelEn: 'High' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setExIntensity(opt.id);
                        setManualBurned(null);
                      }}
                      className={`py-2 rounded-xl text-xs font-bold border-2 transition ${
                        exIntensity === opt.id
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                      }`}
                    >
                      {isTr ? opt.labelTr : opt.labelEn}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  {isCustomExercise
                    ? isTr
                      ? 'Spor dalı adı'
                      : 'Sport name'
                    : isTr
                      ? 'Özel isim (isteğe bağlı)'
                      : 'Custom name (optional)'}
                </label>
                <input
                  type="text"
                  value={customExName}
                  onChange={(e) => setCustomExName(e.target.value)}
                  placeholder={
                    isCustomExercise
                      ? isTr
                        ? 'Örn: Tenis, Boks, Voleybol, Dans...'
                        : 'e.g. Tennis, Boxing, Volleyball...'
                      : isTr
                        ? selectedEx.nameTr
                        : selectedEx.nameEn
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm"
                />
              </div>

              <div>
                <div className="flex justify-between text-sm font-bold mb-2">
                  <span>{isTr ? 'Süre' : 'Duration'}</span>
                  <span>
                    {exDuration} {isTr ? 'dk' : 'min'}
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={180}
                  step={5}
                  value={exDuration}
                  onChange={(e) => {
                    setExDuration(Number(e.target.value));
                    setManualBurned(null);
                  }}
                  className="w-full accent-emerald-500"
                />
              </div>

              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-sm font-semibold flex items-center gap-2">
                    <Dumbbell className="w-5 h-5 text-emerald-600 shrink-0" />
                    {isTr ? 'Tahmini Yakılan Kalori' : 'Estimated Burn'}
                  </span>
                  <span className="text-[11px] text-emerald-700/70 dark:text-emerald-300/70 block mt-0.5 pl-7">
                    {isTr ? 'Değiştirmek için yukarı/aşağı kaydır veya dokun' : 'Drag up/down or tap to edit'}
                  </span>
                </div>
                {editingBurned ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      autoFocus
                      value={displayedBurned}
                      onChange={(e) => {
                        const v = Math.max(0, Math.min(5000, Number(e.target.value) || 0));
                        setManualBurned(v);
                      }}
                      onBlur={() => setEditingBurned(false)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setEditingBurned(false);
                      }}
                      className="w-20 px-2 py-1 rounded-xl border border-emerald-400 bg-white dark:bg-neutral-900 text-right text-lg font-extrabold text-emerald-600 outline-none"
                    />
                    <span className="text-sm font-bold text-emerald-600">kcal</span>
                  </div>
                ) : (
                  <div
                    role="slider"
                    aria-label={isTr ? 'Yakılan kalori' : 'Calories burned'}
                    aria-valuenow={displayedBurned}
                    tabIndex={0}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      burnDragRef.current = {
                        startY: e.clientY,
                        startVal: displayedBurned,
                        moved: false,
                      };
                    }}
                    onPointerMove={(e) => {
                      if (!burnDragRef.current) return;
                      const dy = burnDragRef.current.startY - e.clientY;
                      if (Math.abs(dy) > 4) {
                        burnDragRef.current.moved = true;
                      }
                      const delta = Math.round(dy / 4) * 5;
                      const next = Math.max(5, Math.min(5000, burnDragRef.current.startVal + delta));
                      setManualBurned(next);
                    }}
                    onPointerUp={() => {
                      if (burnDragRef.current && !burnDragRef.current.moved) {
                        setEditingBurned(true);
                      }
                      burnDragRef.current = null;
                    }}
                    onPointerCancel={() => {
                      burnDragRef.current = null;
                    }}
                    className="touch-none select-none cursor-ns-resize px-3 py-1.5 rounded-xl bg-white/80 dark:bg-neutral-900/60 border border-emerald-200 dark:border-emerald-700/60 text-xl font-extrabold text-emerald-600 shrink-0 flex items-center gap-1"
                  >
                    <span>{displayedBurned} kcal</span>
                    <span className="text-xs opacity-60">↕</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onAddEntry({
                    id: `ex-${Date.now()}`,
                    date: selectedDate,
                    createdAt: Date.now(),
                    type: 'exercise',
                    name:
                      customExName.trim() ||
                      (isCustomExercise
                        ? isTr
                          ? 'Özel Egzersiz'
                          : 'Custom Exercise'
                        : isTr
                          ? selectedEx.nameTr
                          : selectedEx.nameEn),
                    durationMin: exDuration,
                    caloriesBurned: displayedBurned,
                  });
                  onClose();
                }}
                className="w-full py-3.5 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold text-sm"
              >
                {tr.addExercise}
              </button>
            </>
          )}

          {/* 7. ADD WEIGHT */}
          {/* 7b. EDIT EXERCISE */}
          {modal === 'editExercise' && editingExercise && (
            <>
              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  {isTr ? 'Egzersiz Adı' : 'Exercise Name'}
                </label>
                <input
                  type="text"
                  value={editExerciseDraft.name}
                  onChange={(e) =>
                    setEditExerciseDraft({ ...editExerciseDraft, name: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isTr ? 'Süre (dk)' : 'Duration (min)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={600}
                    value={editExerciseDraft.durationMin}
                    onChange={(e) =>
                      setEditExerciseDraft({ ...editExerciseDraft, durationMin: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-500 block mb-1">
                    {isTr ? 'Yakılan (kcal)' : 'Burned (kcal)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={editExerciseDraft.caloriesBurned}
                    onChange={(e) =>
                      setEditExerciseDraft({
                        ...editExerciseDraft,
                        caloriesBurned: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm font-bold"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={!editExerciseDraft.name.trim()}
                onClick={() => {
                  onUpdateEntry({
                    ...editingExercise,
                    name: editExerciseDraft.name.trim(),
                    durationMin: Math.max(1, Math.round(Number(editExerciseDraft.durationMin) || 0)),
                    caloriesBurned: Math.max(
                      1,
                      Math.round(Number(editExerciseDraft.caloriesBurned) || 0)
                    ),
                  });
                  onClose();
                }}
                className="w-full py-3.5 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold text-sm disabled:opacity-40"
              >
                {tr.save}
              </button>
            </>
          )}

          {modal === 'addWeight' && (
            <>
              <div className="flex items-center justify-center gap-3 py-1">
                <button
                  type="button"
                  onClick={() => applyNewWeight(newWeight - 0.1)}
                  className="w-11 h-11 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center active:scale-95 transition"
                  aria-label="-0.1 kg"
                >
                  <Minus className="w-5 h-5" />
                </button>

                <div className="flex items-baseline justify-center gap-1 px-3 py-1.5 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900/70">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={newWeightInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setNewWeightInput(raw);
                      const parsed = Number(raw.replace(',', '.'));
                      if (Number.isFinite(parsed) && parsed >= 35 && parsed <= 220) {
                        setNewWeight(Math.round(parsed * 10) / 10);
                      }
                    }}
                    onBlur={() => {
                      const parsed = Number(newWeightInput.replace(',', '.'));
                      if (Number.isFinite(parsed) && parsed >= 35 && parsed <= 220) {
                        applyNewWeight(parsed);
                      } else {
                        setNewWeightInput(newWeight.toFixed(1));
                      }
                    }}
                    className="w-24 bg-transparent text-center text-3xl font-extrabold tracking-tight focus:outline-none"
                    aria-label={isTr ? 'Kilo (kg)' : 'Weight (kg)'}
                  />
                  <span className="text-base font-bold text-neutral-400">kg</span>
                </div>

                <button
                  type="button"
                  onClick={() => applyNewWeight(newWeight + 0.1)}
                  className="w-11 h-11 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center active:scale-95 transition"
                  aria-label="+0.1 kg"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              <div className="rounded-2xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-[#0D0F12] px-3 py-2 grid grid-cols-2 gap-2">
                <WheelPicker
                  options={weightWholeOptions}
                  value={weightWhole}
                  onChange={(w) => applyNewWeight(w + weightTenth / 10)}
                />
                <WheelPicker
                  options={weightTenthOptions}
                  value={weightTenth}
                  onChange={(d) => applyNewWeight(weightWhole + d / 10)}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-500 block mb-1">
                  {isTr ? 'Tarih' : 'Date'}
                </label>
                <input
                  type="date"
                  value={newWeightDate}
                  onChange={(e) => setNewWeightDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  onAddWeight(newWeight, newWeightDate);
                  onClose();
                }}
                className="w-full py-3.5 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold text-sm"
              >
                {tr.save}
              </button>
            </>
          )}

          {/* 9. PERSONAL INFO */}
          {modal === 'personal' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                {(['male', 'female'] as Gender[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setPersonalDraft({ ...personalDraft, gender: g })}
                    className={`py-2.5 rounded-xl border font-bold text-sm ${
                      personalDraft.gender === g
                        ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-neutral-800'
                        : 'border-neutral-200 dark:border-neutral-700'
                    }`}
                  >
                    {g === 'male' ? (isTr ? 'Erkek' : 'Male') : isTr ? 'Kadın' : 'Female'}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-neutral-400">{isTr ? 'Yaş' : 'Age'}</label>
                  <input
                    type="number"
                    value={personalDraft.age === 0 ? '' : personalDraft.age}
                    onChange={(e) =>
                      setPersonalDraft({
                        ...personalDraft,
                        age: e.target.value === '' ? 0 : Number(e.target.value),
                      })
                    }
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                  />
                </div>
                <div>
                  <label className="text-xs text-neutral-400">{isTr ? 'Boy (cm)' : 'Height (cm)'}</label>
                  <input
                    type="number"
                    value={personalDraft.heightCm === 0 ? '' : personalDraft.heightCm}
                    onChange={(e) =>
                      setPersonalDraft({
                        ...personalDraft,
                        heightCm: e.target.value === '' ? 0 : Number(e.target.value),
                      })
                    }
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-neutral-400">{isTr ? 'Aktivite Seviyesi' : 'Activity'}</label>
                <select
                  value={personalDraft.activityLevel}
                  onChange={(e) =>
                    setPersonalDraft({
                      ...personalDraft,
                      activityLevel: e.target.value as ActivityLevel,
                    })
                  }
                  className="w-full mt-1 px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm"
                >
                  <option value="sedentary">{isTr ? 'Hareketsiz' : 'Sedentary'}</option>
                  <option value="light">{isTr ? 'Az Hareketli' : 'Light'}</option>
                  <option value="moderate">{isTr ? 'Orta Hareketli' : 'Moderate'}</option>
                  <option value="very">{isTr ? 'Çok Hareketli' : 'Very Active'}</option>
                  <option value="extreme">{isTr ? 'Aşırı Hareketli' : 'Extreme'}</option>
                </select>
              </div>
              {personalErrors.length > 0 && (
                <div className="text-xs font-semibold text-rose-500 space-y-0.5">
                  {personalErrors.map((m) => (
                    <div key={m}>⚠️ {m}</div>
                  ))}
                </div>
              )}
              <button
                type="button"
                disabled={personalErrors.length > 0}
                onClick={() => {
                  if (personalErrors.length > 0) return;
                  onUpdateProfile(personalDraft, true);
                  onClose();
                }}
                className="w-full py-3.5 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold text-sm disabled:opacity-40"
              >
                {tr.save}
              </button>
            </>
          )}

          {/* 10. NUTRITION GOALS */}
          {modal === 'nutrition' && (
            <>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <label className="text-xs text-neutral-400">{isTr ? 'Kalori (kcal)' : 'Calories'}</label>
                  <input
                    type="number"
                    value={goalsDraft.calories === 0 ? '' : goalsDraft.calories}
                    onChange={(e) =>
                      setGoalsDraft({
                        ...goalsDraft,
                        calories: e.target.value === '' ? 0 : Number(e.target.value),
                      })
                    }
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs text-neutral-400">{isTr ? 'Su (Litre)' : 'Water (L)'}</label>
                  <input
                    type="number"
                    step="0.1"
                    value={goalsDraft.waterLiters === 0 ? '' : goalsDraft.waterLiters}
                    onChange={(e) =>
                      setGoalsDraft({
                        ...goalsDraft,
                        waterLiters: e.target.value === '' ? 0 : Number(e.target.value),
                      })
                    }
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs text-neutral-400">Protein (g)</label>
                  <input
                    type="number"
                    value={goalsDraft.proteinG === 0 ? '' : goalsDraft.proteinG}
                    onChange={(e) =>
                      setGoalsDraft({
                        ...goalsDraft,
                        proteinG: e.target.value === '' ? 0 : Number(e.target.value),
                      })
                    }
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs text-neutral-400">{isTr ? 'Karbonhidrat (g)' : 'Carbs (g)'}</label>
                  <input
                    type="number"
                    value={goalsDraft.carbsG === 0 ? '' : goalsDraft.carbsG}
                    onChange={(e) =>
                      setGoalsDraft({
                        ...goalsDraft,
                        carbsG: e.target.value === '' ? 0 : Number(e.target.value),
                      })
                    }
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs text-neutral-400">{isTr ? 'Yağ (g)' : 'Fat (g)'}</label>
                  <input
                    type="number"
                    value={goalsDraft.fatG === 0 ? '' : goalsDraft.fatG}
                    onChange={(e) =>
                      setGoalsDraft({
                        ...goalsDraft,
                        fatG: e.target.value === '' ? 0 : Number(e.target.value),
                      })
                    }
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 font-bold"
                  />
                </div>
              </div>
              {goalsErrors.length > 0 && (
                <div className="text-xs font-semibold text-rose-500 space-y-0.5">
                  {goalsErrors.map((m) => (
                    <div key={m}>⚠️ {m}</div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onRecalcGoals();
                    onClose();
                  }}
                  className="flex-1 py-3 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold"
                >
                  {isTr ? 'Otomatik Hesapla' : 'Auto Calculate'}
                </button>
                <button
                  type="button"
                  disabled={goalsErrors.length > 0}
                  onClick={() => {
                    if (goalsErrors.length > 0) return;
                    onUpdateGoals({ ...goalsDraft, customOverride: true });
                    onClose();
                  }}
                  className="flex-1 py-3 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-bold disabled:opacity-40"
                >
                  {tr.save}
                </button>
              </div>
            </>
          )}

          {/* 11. WEIGHT GOAL */}
          {modal === 'weightGoal' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-neutral-400">{isTr ? 'Güncel Kilo (kg)' : 'Current (kg)'}</label>
                  <input
                    type="number"
                    step="0.1"
                    value={weightGoalDraft.currentWeightKg === 0 ? '' : weightGoalDraft.currentWeightKg}
                    onChange={(e) =>
                      setWeightGoalDraft({
                        ...weightGoalDraft,
                        currentWeightKg: e.target.value === '' ? 0 : Number(e.target.value),
                      })
                    }
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs text-neutral-400">{isTr ? 'Hedef Kilo (kg)' : 'Target (kg)'}</label>
                  <input
                    type="number"
                    step="0.1"
                    value={weightGoalDraft.targetWeightKg === 0 ? '' : weightGoalDraft.targetWeightKg}
                    onChange={(e) =>
                      setWeightGoalDraft({
                        ...weightGoalDraft,
                        targetWeightKg: e.target.value === '' ? 0 : Number(e.target.value),
                      })
                    }
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 font-bold"
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span>{isTr ? 'Haftalık Hedef Hız' : 'Weekly Pace'}</span>
                  <span>{weightGoalDraft.weeklyPaceKg} kg/hf</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1.5}
                  step={0.1}
                  value={weightGoalDraft.weeklyPaceKg}
                  onChange={(e) =>
                    setWeightGoalDraft({
                      ...weightGoalDraft,
                      weeklyPaceKg: Number(e.target.value),
                    })
                  }
                  className="w-full accent-emerald-500"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  setWeightGoalDraft((d) => ({
                    ...d,
                    useSafeDeficitCap: !d.useSafeDeficitCap,
                  }))
                }
                className={`w-full text-left rounded-2xl border p-3 transition flex items-center justify-between gap-2 ${
                  weightGoalDraft.useSafeDeficitCap
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40'
                    : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800'
                }`}
              >
                <div>
                  <div className="text-xs font-bold">
                    {isTr
                      ? '🛡️ Sağlıklı %30 Açık Sınırını Uygula'
                      : '🛡️ Apply Safe 30% Deficit Cap'}
                  </div>
                  <div className="text-xs text-neutral-400 mt-0.5">
                    {isTr
                      ? 'Açık kalırsa günlük açık TDEE %30 ile sınırlanır'
                      : 'Caps daily deficit at 30% of TDEE'}
                  </div>
                </div>
                <span
                  className={`w-9 h-5 rounded-full p-0.5 transition flex items-center shrink-0 ${
                    weightGoalDraft.useSafeDeficitCap
                      ? 'bg-emerald-500 justify-end'
                      : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </span>
              </button>

              <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-500 dark:text-neutral-400">
                    {isTr ? 'Tahmini Süre' : 'Estimated Duration'}
                  </span>
                  <span className="font-extrabold text-emerald-700 dark:text-emerald-300">
                    {weightGoalPreview.weeks === 0
                      ? isTr
                        ? 'Hedeftesin'
                        : 'At goal'
                      : `${weightGoalPreview.weeks} ${isTr ? 'hafta' : 'weeks'}`}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-500 dark:text-neutral-400">
                    {isTr ? 'Tahmini Ulaşma Tarihi' : 'Estimated Goal Date'}
                  </span>
                  <span className="font-extrabold text-neutral-900 dark:text-white">
                    📅 {weightGoalPreview.exactDateStr}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-500 dark:text-neutral-400">
                    {isTr ? 'Günlük Kalori Hedefi' : 'Daily Calorie Target'}
                  </span>
                  <span className="font-extrabold">{weightGoalPreview.calories} kcal</span>
                </div>
              </div>

              {weightGoalErrors.length > 0 && (
                <div className="text-xs font-semibold text-rose-500 space-y-0.5">
                  {weightGoalErrors.map((m) => (
                    <div key={m}>⚠️ {m}</div>
                  ))}
                </div>
              )}
              <button
                type="button"
                disabled={weightGoalErrors.length > 0}
                onClick={() => {
                  if (weightGoalErrors.length > 0) return;
                  onUpdateProfile(weightGoalDraft, true);
                  onClose();
                }}
                className="w-full py-3.5 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold text-sm disabled:opacity-40"
              >
                {tr.save}
              </button>
            </>
          )}

          {/* 12. WEIGHT HISTORY */}
          {modal === 'weightHistory' && (
            <div className="space-y-2">
              {weightHistory.length === 0 ? (
                <div className="text-center text-sm text-neutral-400 py-8">
                  {tr.noDataYet}
                </div>
              ) : (
                [...weightHistory]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((w) => (
                    <div
                      key={w.id}
                      className="rounded-2xl border border-neutral-200/80 dark:border-neutral-800 px-4 py-3 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-bold text-sm">
                          {formatWeight(w.weightKg, settings.unitSystem)}
                        </div>
                        <div className="text-xs text-neutral-400">{w.date}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveWeight(w.id)}
                        className="p-2 text-neutral-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  ))
              )}
            </div>
          )}

          {/* 13. ABOUT */}
          {modal === 'about' && (
            <div className="space-y-3 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
              <p>
                <strong>KiloVer</strong> — Yapay zeka destekli kişisel kalori, makro, su ve kilo takip
                uygulaması.
              </p>
              <p>
                <strong>Bilimsel Kaynaklar:</strong> BMR hesaplamaları Mifflin-St Jeor denklemine,
                BMI aralıkları Dünya Sağlık Örgütü (WHO) standartlarına ve egzersiz kalori yakımı
                Compendium of Physical Activities MET değerlerine dayanmaktadır.
              </p>
              <p>
                <strong>Gizlilik:</strong> Tüm profil verileriniz, öğün kayıtlarınız ve Gemini API
                anahtarınız yalnızca tarayıcınızın yerel belleğinde (`localStorage`) saklanır;
                üçüncü taraf bir sunucuya gönderilmez.
              </p>
            </div>
          )}

          {/* 14. EDIT MEAL */}
          {modal === 'editMeal' && editingMeal && (
            <div className="space-y-4">
              {editingMeal.imageDataUrl && (
                <img
                  src={editingMeal.imageDataUrl}
                  alt={editingMeal.name}
                  className="w-full max-h-44 object-cover rounded-2xl border border-neutral-200 dark:border-neutral-800"
                />
              )}

              <div className="space-y-3">
                <div>
                  <label className="text-xs text-neutral-400">
                    {isTr ? 'Yemek Adı' : 'Meal Name'}
                  </label>
                  <input
                    type="text"
                    value={editMealDraft.name}
                    onChange={(e) => setEditMealDraft({ ...editMealDraft, name: e.target.value })}
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs text-neutral-400">
                    {isTr ? 'Porsiyon / İçerik' : 'Portion / Details'}
                  </label>
                  <input
                    type="text"
                    value={editMealDraft.portionLabel}
                    onChange={(e) =>
                      setEditMealDraft({ ...editMealDraft, portionLabel: e.target.value })
                    }
                    className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-neutral-400">
                  {isTr ? 'Porsiyon Çarpanı' : 'Portion Multiplier'}
                </span>
                <div className="flex items-center gap-1.5">
                  {[0.5, 1, 1.5, 2, 3].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setEditPortionMult(m);
                        setEditMealDraft((d) => ({
                          ...d,
                          calories: String(Math.round(editingMeal.calories * m)),
                          proteinG: String(Math.round(editingMeal.proteinG * m)),
                          carbsG: String(Math.round(editingMeal.carbsG * m)),
                          fatG: String(Math.round(editingMeal.fatG * m)),
                        }));
                      }}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold transition ${
                        editPortionMult === m
                          ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
                          : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                      }`}
                    >
                      {m}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <label className="text-xs text-neutral-400">
                    {isTr ? 'Kalori (kcal)' : 'Calories (kcal)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={editMealDraft.calories}
                    onChange={(e) =>
                      setEditMealDraft({ ...editMealDraft, calories: e.target.value })
                    }
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs text-neutral-400">Protein (g)</label>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={editMealDraft.proteinG}
                    onChange={(e) =>
                      setEditMealDraft({ ...editMealDraft, proteinG: e.target.value })
                    }
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs text-neutral-400">
                    {isTr ? 'Karbonhidrat (g)' : 'Carbs (g)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={editMealDraft.carbsG}
                    onChange={(e) => setEditMealDraft({ ...editMealDraft, carbsG: e.target.value })}
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs text-neutral-400">{isTr ? 'Yağ (g)' : 'Fat (g)'}</label>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={editMealDraft.fatG}
                    onChange={(e) => setEditMealDraft({ ...editMealDraft, fatG: e.target.value })}
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 font-bold"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateEntry({
                      ...editingMeal,
                      name: sanitizeText(editMealDraft.name, 80) || editingMeal.name,
                      portionLabel:
                        sanitizeText(editMealDraft.portionLabel, 60) || editingMeal.portionLabel,
                      calories: Math.min(5000, Math.max(0, Math.round(Number(editMealDraft.calories) || 0))),
                      proteinG: Math.min(500, Math.max(0, Math.round(Number(editMealDraft.proteinG) || 0))),
                      carbsG: Math.min(800, Math.max(0, Math.round(Number(editMealDraft.carbsG) || 0))),
                      fatG: Math.min(500, Math.max(0, Math.round(Number(editMealDraft.fatG) || 0))),
                    });
                    onClose();
                  }}
                  className="w-full py-3.5 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold text-sm"
                >
                  {tr.save}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onRemoveEntry(editingMeal.id);
                    onClose();
                  }}
                  className="w-full py-3 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 font-bold text-sm flex items-center justify-center gap-2 hover:bg-rose-100 dark:hover:bg-rose-500/25 transition"
                >
                  <Trash2 className="w-5 h-5" />
                  <span>{isTr ? 'Öğünü Sil' : 'Delete Meal'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
