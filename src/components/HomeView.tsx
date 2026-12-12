import React, { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  Droplet,
  Dumbbell,
  Flame,
  Minus,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { DailyLogEntry, ExerciseEntry, FoodEntry, Language, NutritionGoals, SavedFoodItem } from '../types';
import { t } from '../i18n/translations';
import { formatDateKey, formatNumber } from '../utils/calculations';

interface HomeViewProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  goals: NutritionGoals;
  entries: DailyLogEntry[];
  waterMl: number;
  streakCount: number;
  savedFoods: SavedFoodItem[];
  language: Language;
  onAddWater: (deltaMl: number) => void;
  onRemoveEntry: (id: string) => void;
  onEditMeal: (entry: FoodEntry) => void;
  onEditExercise?: (entry: ExerciseEntry) => void;
  onUpdateMealType?: (entry: FoodEntry, mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack') => void;
  onToggleSaveFood: (item: SavedFoodItem) => void;
  onOpenPhotoAnalysis: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  selectedDate,
  onSelectDate,
  goals,
  entries,
  waterMl,
  streakCount,
  savedFoods,
  language,
  onAddWater,
  onRemoveEntry,
  onEditMeal,
  onEditExercise,
  onUpdateMealType,
  onToggleSaveFood,
  onOpenPhotoAnalysis,
}) => {
  const [heroPage, setHeroPage] = useState<0 | 1>(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const tr = t(language);
  const isTr = language === 'tr';

  const handleSwipeStart = (x: number, y: number) => {
    swipeStartRef.current = { x, y };
  };

  const handleSwipeEnd = (x: number, y: number) => {
    if (!swipeStartRef.current) return;
    const dx = x - swipeStartRef.current.x;
    const dy = y - swipeStartRef.current.y;
    swipeStartRef.current = null;
    // Trigger page flip only on predominantly horizontal swipes > 36px
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) setHeroPage(1);
      else setHeroPage(0);
    }
  };

  // Last 7 days ending today
  const weekDays = useMemo(() => {
    const today = new Date();
    const list: { dateKey: string; dayShort: string; dayNum: number; hasLogs: boolean }[] = [];
    const loggedDates = new Set(entries.map((e) => e.date));
    const trDays = ['PAZ', 'PZT', 'SAL', 'ÇAR', 'PER', 'CUM', 'CMT'];
    const enDays = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = formatDateKey(d);
      list.push({
        dateKey: key,
        dayShort: (isTr ? trDays : enDays)[d.getDay()],
        dayNum: d.getDate(),
        hasLogs: loggedDates.has(key),
      });
    }
    return list;
  }, [entries, isTr]);

  const dayEntries = useMemo(
    () => entries.filter((e) => e.date === selectedDate),
    [entries, selectedDate]
  );

  const totals = useMemo(() => {
    let consumedCal = 0;
    let burnedCal = 0;
    let protein = 0;
    let carbs = 0;
    let fat = 0;

    for (const e of dayEntries) {
      if (e.type === 'meal') {
        consumedCal += e.calories;
        protein += e.proteinG;
        carbs += e.carbsG;
        fat += e.fatG;
      } else {
        burnedCal += e.caloriesBurned;
      }
    }
    return { consumedCal, burnedCal, protein, carbs, fat };
  }, [dayEntries]);

  const totalBudget = goals.calories + totals.burnedCal;
  const remainingCalories = Math.max(0, totalBudget - totals.consumedCal);
  const isOverCalories = totals.consumedCal > totalBudget;
  const calorieProgress = Math.min(1, totalBudget > 0 ? totals.consumedCal / totalBudget : 0);

  const remProtein = Math.max(0, goals.proteinG - totals.protein);
  const remCarbs = Math.max(0, goals.carbsG - totals.carbs);
  const remFat = Math.max(0, goals.fatG - totals.fat);

  const overProtein = Math.max(0, Math.round(totals.protein - goals.proteinG));
  const overCarbs = Math.max(0, Math.round(totals.carbs - goals.carbsG));
  const overFat = Math.max(0, Math.round(totals.fat - goals.fatG));

  const proteinPct = Math.min(100, Math.round((totals.protein / Math.max(1, goals.proteinG)) * 100));
  const carbsPct = Math.min(100, Math.round((totals.carbs / Math.max(1, goals.carbsG)) * 100));
  const fatPct = Math.min(100, Math.round((totals.fat / Math.max(1, goals.fatG)) * 100));

  const ringRadius = 31;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - calorieProgress);

  const waterTargetMl = Math.round(goals.waterLiters * 1000);
  const waterPct = Math.min(100, Math.round((waterMl / Math.max(1, waterTargetMl)) * 100));

  const isSaved = (name: string) =>
    savedFoods.some((f) => f.name.toLowerCase() === name.toLowerCase());

  return (
    <div className="px-4 pt-4 pb-28 space-y-5">
      {/* Top Header (Screenshot 4) */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt={tr.appName} className="w-10 h-10 rounded-xl shadow-sm" />
          <span className="text-[1.65rem] font-extrabold tracking-tight text-neutral-900 dark:text-white">
            Kilo<span className="text-emerald-500">Ver</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 text-sm font-bold flex items-center gap-1">
            <Flame className="w-4 h-4 fill-amber-500 text-amber-500" />
            <span>{streakCount}</span>
          </div>
        </div>
      </div>

      {/* 7-day Horizontal Calendar Strip */}
      <div className="grid grid-cols-7 gap-1 pt-1">
        {weekDays.map((day) => {
          const selected = day.dateKey === selectedDate;
          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => onSelectDate(day.dateKey)}
              className="flex flex-col items-center gap-1.5 py-1 group"
            >
              <span
                className={`text-xs font-semibold tracking-wide ${
                  selected ? 'text-neutral-900 dark:text-white' : 'text-neutral-400'
                }`}
              >
                {day.dayShort}
              </span>
              <div
                className={`w-full max-w-[44px] aspect-square rounded-full flex items-center justify-center text-base font-bold transition relative ${
                  selected
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-sm'
                    : 'border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 group-hover:border-neutral-400'
                }`}
              >
                {day.dayNum}
                {day.hasLogs && !selected && (
                  <span className="absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-emerald-500" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Hero Stats Carousel (2 Pages — swipeable left/right) */}
      <div
        className="overflow-hidden touch-pan-y select-none cursor-grab active:cursor-grabbing"
        onTouchStart={(e) => {
          const t0 = e.touches[0];
          if (t0) handleSwipeStart(t0.clientX, t0.clientY);
        }}
        onTouchEnd={(e) => {
          const t0 = e.changedTouches[0];
          if (t0) handleSwipeEnd(t0.clientX, t0.clientY);
        }}
        onMouseDown={(e) => handleSwipeStart(e.clientX, e.clientY)}
        onMouseUp={(e) => handleSwipeEnd(e.clientX, e.clientY)}
      >
        <div
          className="flex w-[200%] transition-transform duration-300 ease-out"
          style={{ transform: `translateX(-${heroPage * 50}%)` }}
        >
          {/* Page 1: Calories + Macros */}
          <div className="w-1/2 pr-1 space-y-3">
            {/* Main Remaining Calories Card */}
            <div className="rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex items-center justify-between">
              <div>
                <div className="text-base font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                  {isOverCalories
                    ? isTr
                      ? 'Hedef Aşıldı'
                      : 'Over Target'
                    : tr.remainingCalories}
                </div>
                <div
                  className={`text-[2.75rem] leading-none font-extrabold tracking-tight ${
                    isOverCalories ? 'text-rose-500' : ''
                  }`}
                >
                  {isOverCalories
                    ? `+${formatNumber(totals.consumedCal - totalBudget, language)}`
                    : formatNumber(remainingCalories, language)}
                </div>
                {(totals.consumedCal > 0 || totals.burnedCal > 0) && (
                  <div className="text-sm text-neutral-400 mt-2 flex items-center gap-2">
                    <span>
                      {tr.consumed}: <strong className="text-neutral-700 dark:text-neutral-200">{totals.consumedCal}</strong>
                    </span>
                    {totals.burnedCal > 0 && (
                      <span>
                        · {tr.burned}: <strong className="text-emerald-600">{totals.burnedCal}</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 80 80">
                  <circle
                    cx="40"
                    cy="40"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    className="text-neutral-200 dark:text-neutral-800"
                    strokeWidth="7"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r={ringRadius}
                    fill="none"
                    stroke={isOverCalories ? '#EF4444' : '#171717'}
                    className={!isOverCalories ? 'dark:stroke-white' : ''}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <Flame
                  className={`w-7 h-7 absolute ${
                    isOverCalories
                      ? 'text-rose-500 fill-rose-500'
                      : 'text-neutral-900 dark:text-white fill-neutral-900 dark:fill-white'
                  }`}
                />
              </div>
            </div>

            {/* 3 Macro Cards */}
            <div className="grid grid-cols-3 gap-2.5">
              {/* Protein */}
              <div className="rounded-2xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
                <div className="text-center text-2xl mb-2">🍗</div>
                <div
                  className={`text-2xl font-extrabold text-center tracking-tight ${
                    overProtein > 0 ? 'text-rose-500' : ''
                  }`}
                >
                  {overProtein > 0 ? `+${overProtein}g` : `${Math.round(remProtein)}g`}
                </div>
                <div
                  className={`text-xs text-center truncate mt-0.5 mb-2.5 ${
                    overProtein > 0
                      ? 'text-rose-500 font-semibold'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {overProtein > 0
                    ? language === 'tr'
                      ? 'Protein Aştınız'
                      : 'Protein Over'
                    : tr.proteinLeft}
                </div>
                <div className="text-xs text-neutral-400 mb-1">{proteinPct}%</div>
                <div className="h-2 w-full rounded-full bg-rose-100 dark:bg-rose-500/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-rose-400 transition-all duration-300"
                    style={{ width: `${proteinPct}%` }}
                  />
                </div>
              </div>

              {/* Carbs */}
              <div className="rounded-2xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
                <div className="text-center text-2xl mb-2">🌾</div>
                <div
                  className={`text-2xl font-extrabold text-center tracking-tight ${
                    overCarbs > 0 ? 'text-rose-500' : ''
                  }`}
                >
                  {overCarbs > 0 ? `+${overCarbs}g` : `${Math.round(remCarbs)}g`}
                </div>
                <div
                  className={`text-xs text-center truncate mt-0.5 mb-2.5 ${
                    overCarbs > 0
                      ? 'text-rose-500 font-semibold'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {overCarbs > 0
                    ? language === 'tr'
                      ? 'Karb Aştınız'
                      : 'Carbs Over'
                    : tr.carbsLeft}
                </div>
                <div className="text-xs text-neutral-400 mb-1">{carbsPct}%</div>
                <div className="h-2 w-full rounded-full bg-amber-100 dark:bg-amber-500/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-300"
                    style={{ width: `${carbsPct}%` }}
                  />
                </div>
              </div>

              {/* Fat */}
              <div className="rounded-2xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
                <div className="text-center text-2xl mb-2">🧈</div>
                <div
                  className={`text-2xl font-extrabold text-center tracking-tight ${
                    overFat > 0 ? 'text-rose-500' : ''
                  }`}
                >
                  {overFat > 0 ? `+${overFat}g` : `${Math.round(remFat)}g`}
                </div>
                <div
                  className={`text-xs text-center truncate mt-0.5 mb-2.5 ${
                    overFat > 0
                      ? 'text-rose-500 font-semibold'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {overFat > 0
                    ? language === 'tr'
                      ? 'Yağ Aştınız'
                      : 'Fat Over'
                    : tr.fatLeft}
                </div>
                <div className="text-xs text-neutral-400 mb-1">{fatPct}%</div>
                <div className="h-2 w-full rounded-full bg-sky-100 dark:bg-sky-500/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-400 transition-all duration-300"
                    style={{ width: `${fatPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Compact Water Quick-Bar on Page 1 */}
            <div className="rounded-2xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-500 flex items-center justify-center shrink-0">
                  <Droplet className="w-4 h-4 fill-blue-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100 truncate">
                    {(waterMl / 1000).toFixed(1)} / {goals.waterLiters} L
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-blue-100 dark:bg-blue-500/20 overflow-hidden mt-1">
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all duration-300"
                      style={{ width: `${waterPct}%` }}
                    />
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onAddWater(250)}
                  className="px-2.5 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 text-xs font-bold hover:bg-blue-100 transition"
                >
                  +250ml
                </button>
                <button
                  type="button"
                  onClick={() => onAddWater(500)}
                  className="px-2.5 py-1.5 rounded-xl bg-blue-500 text-white text-xs font-bold hover:bg-blue-600 transition"
                >
                  +500ml
                </button>
              </div>
            </div>
          </div>

          {/* Page 2: Water Tracking + Daily Summary */}
          <div className="w-1/2 pl-1 space-y-3">
            <div className="rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
              <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-blue-500 flex items-center justify-center">
                    <Droplet className="w-5 h-5 fill-blue-500" />
                  </div>
                  <div>
                    <div className="text-base font-bold">{tr.waterTracking}</div>
                    <div className="text-sm text-neutral-500">
                      {(waterMl / 1000).toFixed(2).replace('.', isTr ? ',' : '.')} /{' '}
                      {String(goals.waterLiters).replace('.', isTr ? ',' : '.')} L ({waterPct}%)
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAddWater(-250)}
                    className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center hover:bg-neutral-200 transition"
                    aria-label="-250 ml"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddWater(250)}
                    className="px-3 h-9 rounded-xl bg-blue-500 text-white text-xs font-bold flex items-center gap-1 hover:bg-blue-600 transition"
                  >
                    <Plus className="w-4 h-4" /> 250ml
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddWater(500)}
                    className="px-3 h-9 rounded-xl bg-blue-50 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300 text-xs font-bold hover:opacity-80 transition"
                  >
                    +500ml
                  </button>
                </div>
              </div>
              <div className="h-2.5 w-full rounded-full bg-blue-100 dark:bg-blue-500/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-500 transition-all duration-300"
                  style={{ width: `${waterPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-4 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-xs text-neutral-500">{tr.consumed}</div>
                <div className="text-lg font-extrabold mt-0.5">{totals.consumedCal}</div>
                <div className="text-xs text-neutral-400">kcal</div>
              </div>
              <div className="border-x border-neutral-100 dark:border-neutral-800">
                <div className="text-xs text-neutral-500">{tr.burned}</div>
                <div className="text-lg font-extrabold text-emerald-500 mt-0.5">
                  {totals.burnedCal}
                </div>
                <div className="text-xs text-neutral-400">kcal</div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">{tr.netCalories}</div>
                <div className="text-lg font-extrabold mt-0.5">
                  {totals.consumedCal - totals.burnedCal}
                </div>
                <div className="text-xs text-neutral-400">kcal</div>
              </div>
            </div>
          </div>
        </div>

        {/* Carousel Pagination Dots */}
        <div className="flex items-center justify-center gap-2 mt-3.5">
          {[0, 1].map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setHeroPage(idx as 0 | 1)}
              className={`h-2 rounded-full transition-all ${
                heroPage === idx
                  ? 'w-5 bg-neutral-900 dark:bg-white'
                  : 'w-2 bg-neutral-300 dark:bg-neutral-700'
              }`}
              aria-label={`Page ${idx + 1}`}
            />
          ))}
        </div>
      </div>

      {/* Recently Added Section */}
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight mb-3">{tr.recentlyAdded}</h2>

        {dayEntries.length === 0 ? (
          <button
            type="button"
            onClick={onOpenPhotoAnalysis}
            className="w-full rounded-3xl bg-neutral-50 dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 py-10 px-6 flex flex-col items-center text-center hover:bg-neutral-100/70 dark:hover:bg-neutral-800/40 transition group"
          >
            <div className="w-14 h-14 rounded-2xl border-2 border-dashed border-neutral-300 dark:border-neutral-700 flex items-center justify-center text-neutral-400 group-hover:text-emerald-500 group-hover:border-emerald-400 transition mb-3">
              <Camera className="w-7 h-7" />
            </div>
            <div className="text-base font-bold text-neutral-700 dark:text-neutral-200">
              {tr.noEntriesTitle}
            </div>
            <div className="text-sm text-neutral-400 mt-1 max-w-[260px] leading-relaxed">
              {tr.noEntriesSub}
            </div>
          </button>
        ) : (
          <div className="space-y-2.5">
            {dayEntries.map((entry) => {
              if (entry.type === 'exercise') {
                return (
                  <div
                    key={entry.id}
                    className="rounded-2xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-3.5 flex items-center gap-3"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                      <Dumbbell className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-base truncate">{entry.name}</div>
                      <div className="text-sm text-neutral-500 mt-0.5">
                        {entry.durationMin} {isTr ? 'dk' : 'min'} ·{' '}
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          -{entry.caloriesBurned} kcal
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {onEditExercise && (
                        <button
                          type="button"
                          onClick={() => onEditExercise(entry)}
                          className="p-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition"
                          aria-label={isTr ? 'Düzenle' : 'Edit'}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveEntry(entry.id)}
                        className="p-2 text-neutral-400 hover:text-rose-500 transition"
                        aria-label={tr.delete}
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                );
              }

              const saved = isSaved(entry.name);
              const mealOrder = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
              const inferMealType = (): 'breakfast' | 'lunch' | 'dinner' | 'snack' => {
                if (entry.mealType) return entry.mealType;
                const hr = new Date(entry.createdAt).getHours();
                if (hr >= 5 && hr < 11) return 'breakfast';
                if (hr >= 11 && hr < 16) return 'lunch';
                if (hr >= 16 && hr < 21) return 'dinner';
                return 'snack';
              };
              const currentMealType = inferMealType();
              const mealLabelMap = {
                breakfast: isTr ? 'Kahvaltı' : 'Breakfast',
                lunch: isTr ? 'Öğle' : 'Lunch',
                dinner: isTr ? 'Akşam' : 'Dinner',
                snack: isTr ? 'Ara Öğün' : 'Snack',
              };
              const nextMealType =
                mealOrder[(mealOrder.indexOf(currentMealType) + 1) % mealOrder.length];
              return (
                <div
                  key={entry.id}
                  className="rounded-2xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-3.5 flex items-center gap-3"
                >
                  {entry.imageDataUrl ? (
                    <img
                      src={entry.imageDataUrl}
                      alt={entry.name}
                      className="w-14 h-14 rounded-2xl object-cover shrink-0 border border-neutral-200 dark:border-neutral-700"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0 text-2xl">
                      🍽️
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-base truncate">{entry.name}</div>
                      <div className="text-base font-extrabold shrink-0">{entry.calories} kcal</div>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-neutral-400 truncate">{entry.portionLabel}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateMealType?.(entry, nextMealType)}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 shrink-0"
                        title={isTr ? 'Öğünü değiştir' : 'Switch meal'}
                      >
                        {mealLabelMap[currentMealType]}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1.5 text-xs font-semibold">
                      <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300">
                        P {entry.proteinG}g
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300">
                        K {entry.carbsG}g
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-300">
                        Y {entry.fatG}g
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onToggleSaveFood({
                          id: `saved-${Date.now()}`,
                          name: entry.name,
                          portionLabel: entry.portionLabel,
                          calories: entry.calories,
                          proteinG: entry.proteinG,
                          carbsG: entry.carbsG,
                          fatG: entry.fatG,
                        })
                      }
                      className={`p-1.5 rounded-lg transition ${
                        saved ? 'text-emerald-500' : 'text-neutral-300 hover:text-neutral-500'
                      }`}
                      title={tr.savedFoods}
                    >
                      <Bookmark className={`w-5 h-5 ${saved ? 'fill-emerald-500' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditMeal(entry)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition"
                      aria-label={isTr ? 'Düzenle' : 'Edit'}
                      title={isTr ? 'Düzenle' : 'Edit'}
                    >
                      <Pencil className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
