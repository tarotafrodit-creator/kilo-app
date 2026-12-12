import React, { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  Activity,
  Armchair,
  Bell,
  Check,
  ChevronLeft,
  Droplet,
  Dumbbell,
  Flame,
  Footprints,
  Leaf,
  Loader2,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  User,
  Zap,
} from 'lucide-react';
import { ActivityLevel, Gender, Language, UnitSystem, UserProfile } from '../types';
import {
  calculateBMI,
  calculateNutritionGoals,
  estimateGoalTimeline,
  formatHeight,
  formatWeight,
  getBMICategory,
} from '../utils/calculations';
import { WheelOption, WheelPicker } from './WheelPicker';

interface OnboardingWizardProps {
  initialProfile: UserProfile;
  unitSystem: UnitSystem;
  language: Language;
  onBackToWelcome?: () => void;
  onComplete: (profile: UserProfile) => void;
}

const TOTAL_STEPS = 9;

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  initialProfile,
  unitSystem,
  language,
  onBackToWelcome,
  onComplete,
}) => {
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [loadingPct, setLoadingPct] = useState(0);

  const isTr = language === 'tr';
  const weightDiff = Math.abs(profile.currentWeightKg - profile.targetWeightKg);
  const isLosing = profile.targetWeightKg < profile.currentWeightKg;
  const isGaining = profile.targetWeightKg > profile.currentWeightKg;

  const goals = useMemo(() => calculateNutritionGoals(profile), [profile]);
  const bmi = useMemo(
    () => calculateBMI(profile.currentWeightKg, profile.heightCm),
    [profile.currentWeightKg, profile.heightCm]
  );
  const bmiInfo = useMemo(() => getBMICategory(bmi, language), [bmi, language]);
  const rawTimeline = useMemo(
    () =>
      estimateGoalTimeline(
        profile.currentWeightKg,
        profile.targetWeightKg,
        profile.weeklyPaceKg,
        language
      ),
    [profile.currentWeightKg, profile.targetWeightKg, profile.weeklyPaceKg, language]
  );

  const requestedDeficit = Math.round((profile.weeklyPaceKg * 7700) / 7);
  const actualDeficit = Math.max(0, goals.tdee - goals.calories);
  const exceedsSafeCap = isLosing && requestedDeficit > Math.round(goals.tdee * 0.3);

  const timeline = useMemo(() => {
    if (profile.useSafeDeficitCap && actualDeficit > 0) {
      return estimateGoalTimeline(
        profile.currentWeightKg,
        profile.targetWeightKg,
        profile.weeklyPaceKg,
        language,
        actualDeficit
      );
    }
    return rawTimeline;
  }, [
    profile.useSafeDeficitCap,
    profile.currentWeightKg,
    profile.targetWeightKg,
    profile.weeklyPaceKg,
    language,
    actualDeficit,
    rawTimeline,
  ]);

  const heightOptions = useMemo<WheelOption<number>[]>(() => {
    const opts: WheelOption<number>[] = [];
    for (let cm = 130; cm <= 220; cm++) {
      opts.push({ value: cm, label: formatHeight(cm, unitSystem) });
    }
    return opts;
  }, [unitSystem]);

  const weightOptions = useMemo<WheelOption<number>[]>(() => {
    const opts: WheelOption<number>[] = [];
    for (let kg10 = 350; kg10 <= 1800; kg10 += 5) {
      const kg = kg10 / 10;
      opts.push({ value: kg, label: formatWeight(kg, unitSystem) });
    }
    return opts;
  }, [unitSystem]);

  // Loading simulation on step 7
  useEffect(() => {
    if (step !== 7) return;
    setLoadingPct(0);
    const interval = setInterval(() => {
      setLoadingPct((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => setStep(8), 400);
          return 100;
        }
        return Math.min(100, prev + 4);
      });
    }, 95);
    return () => clearInterval(interval);
  }, [step]);

  const handleBack = () => {
    if (step === 0) {
      if (onBackToWelcome) onBackToWelcome();
      return;
    }
    if (step === 8) setStep(5);
    else if (step === 4 && weightDiff < 0.1) setStep(2);
    else setStep((s) => s - 1);
  };

  const handleNext = () => {
    if (step === 2 && weightDiff < 0.1) {
      setStep(4);
      return;
    }
    if (step === 5) {
      setStep(7);
      return;
    }
    setStep((s) => s + 1);
  };

  const handleFinish = () => {
    onComplete(profile);
  };

  const activityOptions: {
    id: ActivityLevel;
    title: string;
    desc: string;
    bg: string;
    iconColor: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'sedentary',
      title: isTr ? 'Hareketsiz' : 'Sedentary',
      desc: isTr ? 'Masa başı iş, günlük yürüyüş yok' : 'Desk job, little or no daily walking',
      bg: 'bg-neutral-100 dark:bg-neutral-800',
      iconColor: 'text-neutral-500',
      icon: <Armchair className="w-5 h-5" />,
    },
    {
      id: 'light',
      title: isTr ? 'Az Hareketli' : 'Lightly Active',
      desc: isTr
        ? 'Ofis işi, haftada 1-3 kez yürüyüş veya hafif egzersiz'
        : 'Office work, 1-3 light workouts or walks per week',
      bg: 'bg-blue-50 dark:bg-blue-500/15',
      iconColor: 'text-blue-500',
      icon: <Footprints className="w-5 h-5" />,
    },
    {
      id: 'moderate',
      title: isTr ? 'Orta Hareketli' : 'Moderately Active',
      desc: isTr
        ? 'Haftada 3-5 kez spor, aktif yaşam tarzı'
        : '3-5 workouts per week, active lifestyle',
      bg: 'bg-emerald-50 dark:bg-emerald-500/15',
      iconColor: 'text-emerald-500',
      icon: <Activity className="w-5 h-5" />,
    },
    {
      id: 'very',
      title: isTr ? 'Çok Hareketli' : 'Very Active',
      desc: isTr
        ? 'Günlük yoğun antrenman veya fiziksel iş'
        : 'Daily intense training or physical job',
      bg: 'bg-amber-50 dark:bg-amber-500/15',
      iconColor: 'text-amber-500',
      icon: <Dumbbell className="w-5 h-5" />,
    },
    {
      id: 'extreme',
      title: isTr ? 'Aşırı Hareketli' : 'Extremely Active',
      desc: isTr
        ? 'Günde 2+ antrenman veya ağır fiziksel meslek'
        : '2+ daily workouts or heavy physical labor',
      bg: 'bg-rose-50 dark:bg-rose-500/15',
      iconColor: 'text-rose-500',
      icon: <Flame className="w-5 h-5" />,
    },
  ];

  const loadingSteps = isTr
    ? [
        'Profil verilerin işleniyor...',
        'BMR (Bazal Metabolizma) hesaplanıyor...',
        'TDEE (Günlük Kalori İhtiyacı) hesaplanıyor...',
        'Hedef kalori aralığı belirleniyor...',
        'Makro dağılımın dengeleniyor...',
        'Hedef tarihin belirleniyor...',
        'Neredeyse hazır...',
      ]
    : [
        'Processing your profile...',
        'Calculating BMR (Basal Metabolic Rate)...',
        'Calculating TDEE (Daily Energy Expenditure)...',
        'Determining target calorie range...',
        'Balancing your macro split...',
        'Estimating your target date...',
        'Almost ready...',
      ];

  const filledSegments = Math.min(TOTAL_STEPS, step + 1);

  const isNative = Capacitor.isNativePlatform();
  return (
    <div
      className={
        isNative
          ? 'min-h-screen w-full bg-white dark:bg-[#0D0F12]'
          : 'min-h-screen w-full bg-neutral-100 dark:bg-neutral-950 flex items-center justify-center sm:p-4'
      }
    >
      <div
        className={
          isNative
            ? 'w-full min-h-screen bg-white dark:bg-[#0D0F12] text-neutral-900 dark:text-neutral-50 flex flex-col overflow-hidden relative'
            : 'w-full max-w-[430px] min-h-screen sm:min-h-[844px] sm:max-h-[900px] sm:rounded-[40px] bg-white dark:bg-[#0D0F12] text-neutral-900 dark:text-neutral-50 shadow-2xl sm:border border-neutral-200 dark:border-neutral-800 flex flex-col overflow-hidden relative'
        }
      >
        {/* Top bar with Back & Segmented progress */}
        <div
          className="px-5 pb-3 flex items-center gap-3"
          style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}
        >
          <button
            type="button"
            onClick={handleBack}
            disabled={(step === 0 && !onBackToWelcome) || step === 7}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition ${
              (step === 0 && !onBackToWelcome) || step === 7
                ? 'opacity-0 pointer-events-none'
                : 'bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700'
            }`}
            aria-label="Geri"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex-1 flex items-center gap-1.5">
            {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
              <div
                key={idx}
                className={`h-[3px] flex-1 rounded-full transition-colors duration-300 ${
                  idx < filledSegments
                    ? 'bg-neutral-900 dark:bg-white'
                    : 'bg-neutral-200 dark:bg-neutral-800'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Main Step Body */}
        <div className="flex-1 overflow-y-auto px-6 pb-28 no-scrollbar flex flex-col">
          {/* STEP 0: Gender, Age, Name */}
          {step === 0 && (
            <div className="flex-1 flex flex-col pt-4 animate-fade-in">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 flex items-center justify-center text-emerald-600">
                  <Sparkles className="w-5 h-5" />
                </div>
                <span className="text-xl font-extrabold tracking-tight">KiloVer</span>
              </div>

              <h1 className="text-[28px] font-extrabold leading-tight tracking-tight mb-2">
                {isTr ? 'Seni tanıyalım' : 'Let’s get to know you'}
              </h1>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-6">
                {isTr
                  ? 'BMR ve günlük kalori ihtiyacını bilimsel olarak hesaplayalım.'
                  : 'We use this to calculate your exact BMR and daily calorie target.'}
              </p>

              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-2">
                {isTr ? 'Cinsiyet' : 'Gender'}
              </label>
              <div className="grid grid-cols-2 gap-3 mb-6">
                {(['male', 'female'] as Gender[]).map((g) => {
                  const selected = profile.gender === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setProfile((p) => ({ ...p, gender: g }))}
                      className={`p-4 rounded-2xl border-2 text-left transition flex items-center gap-3 ${
                        selected
                          ? 'border-neutral-900 dark:border-white bg-neutral-50 dark:bg-neutral-800/60'
                          : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          g === 'male'
                            ? 'bg-blue-50 text-blue-500 dark:bg-blue-500/15'
                            : 'bg-rose-50 text-rose-500 dark:bg-rose-500/15'
                        }`}
                      >
                        <User className="w-5 h-5" />
                      </div>
                      <span className="font-semibold">
                        {g === 'male' ? (isTr ? 'Erkek' : 'Male') : isTr ? 'Kadın' : 'Female'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                    {isTr ? 'Yaşın' : 'Your Age'}
                  </label>
                  <span className="text-2xl font-extrabold">
                    {profile.age} {isTr ? 'yaş' : 'yrs'}
                  </span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={85}
                  value={profile.age}
                  onChange={(e) => setProfile((p) => ({ ...p, age: Number(e.target.value) }))}
                  className="w-full accent-neutral-900 dark:accent-white cursor-pointer"
                />
                <div className="flex justify-between text-xs text-neutral-400 mt-1">
                  <span>14</span>
                  <span>30</span>
                  <span>50</span>
                  <span>85</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-neutral-400 block mb-2">
                  {isTr ? 'İsmin (İsteğe bağlı)' : 'Your Name (Optional)'}
                </label>
                <input
                  type="text"
                  value={profile.name}
                  onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                  placeholder={isTr ? 'Örn: Akın' : 'e.g. Alex'}
                  className="w-full px-4 py-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
                />
              </div>
            </div>
          )}

          {/* STEP 1: Activity Level (Screenshot 15) */}
          {step === 1 && (
            <div className="flex-1 flex flex-col pt-3 animate-fade-in">
              <h1 className="text-[28px] font-extrabold text-center leading-tight tracking-tight mb-2">
                {isTr ? 'Ne kadar hareketlisin?' : 'How active are you?'}
              </h1>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 text-center mb-6">
                {isTr ? 'Kalori ihtiyacın buna göre değişiyor' : 'Your daily calorie target adapts to this'}
              </p>

              <div className="space-y-3">
                {activityOptions.map((opt) => {
                  const selected = profile.activityLevel === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setProfile((p) => ({ ...p, activityLevel: opt.id }))}
                      className={`w-full p-3.5 rounded-2xl border-2 text-left transition flex items-center gap-3.5 ${
                        selected
                          ? 'border-neutral-900 dark:border-white bg-neutral-50 dark:bg-neutral-800/70 shadow-sm'
                          : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 hover:border-neutral-300'
                      }`}
                    >
                      <div
                        className={`w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center ${opt.bg} ${opt.iconColor}`}
                      >
                        {opt.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-[15px]">{opt.title}</div>
                        <div className="text-xs text-neutral-500 dark:text-neutral-400 leading-snug mt-0.5">
                          {opt.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: Height, Weight & Target Weight (Screenshot 14) */}
          {step === 2 && (
            <div className="flex-1 flex flex-col pt-3 animate-fade-in">
              <h1 className="text-[28px] font-extrabold text-center leading-tight tracking-tight mb-6">
                {isTr ? 'Boyun ve kilon ne?' : 'What is your height & weight?'}
              </h1>

              <div className="grid grid-cols-2 gap-4 mb-6">
                {/* Boy */}
                <div className="flex flex-col items-center">
                  <span className="text-sm font-bold mb-2">{isTr ? 'Boy' : 'Height'}</span>
                  <WheelPicker
                    options={heightOptions}
                    value={profile.heightCm}
                    onChange={(cm) => setProfile((p) => ({ ...p, heightCm: cm }))}
                  />
                </div>

                {/* Kilo */}
                <div className="flex flex-col items-center">
                  <span className="text-sm font-bold mb-2">{isTr ? 'Kilo' : 'Weight'}</span>
                  <WheelPicker
                    options={weightOptions}
                    value={profile.currentWeightKg}
                    onChange={(kg) => setProfile((p) => ({ ...p, currentWeightKg: kg }))}
                  />
                </div>
              </div>

              {/* Target Weight */}
              <div className="text-center mb-4">
                <div className="text-base font-bold mb-1">
                  {isTr ? 'Hedef Kilon' : 'Target Weight'}
                </div>
                <div className="text-4xl font-extrabold tracking-tight my-2">
                  {formatWeight(profile.targetWeightKg, unitSystem)}
                </div>

                <div className="max-w-[260px] mx-auto">
                  <WheelPicker
                    options={weightOptions}
                    value={profile.targetWeightKg}
                    onChange={(kg) => setProfile((p) => ({ ...p, targetWeightKg: kg }))}
                  />
                </div>
              </div>

              <div className="mt-auto bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700 rounded-2xl py-3 px-4 text-center text-sm font-medium text-neutral-700 dark:text-neutral-200">
                {isTr
                  ? isLosing
                    ? `Hedef: ${weightDiff.toFixed(1).replace('.0', '')} kg vererek ${formatWeight(profile.targetWeightKg, unitSystem)}'a ulaşmak`
                    : isGaining
                      ? `Hedef: ${weightDiff.toFixed(1).replace('.0', '')} kg alarak ${formatWeight(profile.targetWeightKg, unitSystem)}'a ulaşmak`
                      : `Hedef: ${formatWeight(profile.targetWeightKg, unitSystem)} kilonu korumak`
                  : isLosing
                    ? `Goal: Lose ${weightDiff.toFixed(1)} kg to reach ${formatWeight(profile.targetWeightKg, unitSystem)}`
                    : isGaining
                      ? `Goal: Gain ${weightDiff.toFixed(1)} kg to reach ${formatWeight(profile.targetWeightKg, unitSystem)}`
                      : `Goal: Maintain ${formatWeight(profile.targetWeightKg, unitSystem)}`}
              </div>
            </div>
          )}

          {/* STEP 3: Weekly Pace (Screenshot 12) */}
          {step === 3 && (
            <div className="flex-1 flex flex-col items-center justify-center text-center animate-fade-in">
              <h1 className="text-[28px] font-extrabold leading-tight tracking-tight mb-2">
                {isTr
                  ? 'Hedefine ne kadar hızlı ulaşmak istersin?'
                  : 'How fast do you want to reach your goal?'}
              </h1>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 mb-8">
                {isTr
                  ? isGaining
                    ? 'Haftalık kilo alma hızı'
                    : 'Haftalık kilo verme hızı'
                  : 'Weekly weight pace'}
              </p>

              <div className="text-4xl font-extrabold tracking-tight mb-8">
                {profile.weeklyPaceKg.toFixed(1).replace('.', isTr ? ',' : '.')} kg
              </div>

              <div className="w-full grid grid-cols-3 gap-2 mb-5 text-xs font-medium text-neutral-500">
                <div className="flex flex-col items-center gap-1.5">
                  <span className="text-2xl">🐢</span>
                  <span>0,1 kg</span>
                </div>
                <div className="flex flex-col items-center gap-1.5">
                  <span className="text-2xl">🐇</span>
                  <span>0,8 kg</span>
                </div>
                <div className="flex flex-col items-center gap-1.5">
                  <Zap className="w-6 h-6 text-rose-500 fill-rose-500" />
                  <span>1,5 kg</span>
                </div>
              </div>

              <div className="w-full px-2 mb-6">
                <input
                  type="range"
                  min={0.1}
                  max={1.5}
                  step={0.1}
                  value={profile.weeklyPaceKg}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, weeklyPaceKg: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-500 h-2 rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 pl-[24%]">
                  <span>▲ {isTr ? 'Önerilen (0,5 kg)' : 'Recommended'}</span>
                </div>
              </div>

              <div
                className={`px-4 py-3 rounded-2xl text-sm font-medium flex items-center gap-2 ${
                  profile.weeklyPaceKg <= 0.7
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : profile.weeklyPaceKg <= 1.0
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                }`}
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  {profile.weeklyPaceKg <= 0.7
                    ? isTr
                      ? 'Önerilen hız! Sağlıklı ve sürdürülebilir ilerleme.'
                      : 'Recommended pace! Healthy and sustainable progress.'
                    : profile.weeklyPaceKg <= 1.0
                      ? isTr
                        ? 'Hızlı tempo — düzenli protein alımına dikkat et.'
                        : 'Fast pace — keep protein intake high.'
                      : isTr
                        ? 'Agresif hedef — yüksek kalori açığı gerektirir.'
                        : 'Aggressive pace — requires a large calorie deficit.'}
                </span>
              </div>
            </div>
          )}

          {/* STEP 4: Honest Feature Highlights */}
          {step === 4 && (
            <div className="flex-1 flex flex-col justify-center animate-fade-in">
              <h1 className="text-[28px] font-extrabold text-center leading-tight tracking-tight mb-6">
                {isTr ? "KiloVer'le Hedefine Ulaş" : 'Reach Your Goal with KiloVer'}
              </h1>

              <div className="rounded-3xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 mb-5">
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <span className="font-bold text-sm">{isTr ? "KiloVer'le" : 'With KiloVer'}</span>
                  <span className="text-xs text-neutral-500 text-right leading-tight">
                    {isTr
                      ? 'Düzenli takip ile net kalori ve makro kontrolü'
                      : 'Consistent calorie & macro tracking'}
                  </span>
                </div>
                <div className="w-full h-9 rounded-xl bg-neutral-200 dark:bg-neutral-800 overflow-hidden mb-5">
                  <div className="h-full w-[88%] rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 flex items-center pl-3.5 text-white font-bold text-sm">
                    {isTr ? 'Planlı & Ölçülü' : 'Planned & Tracked'}
                  </div>
                </div>

                <div className="text-sm font-semibold mb-2">
                  {isTr ? 'Takipsiz ilerleme' : 'Without tracking'}
                </div>
                <div className="w-full h-9 rounded-xl bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                  <div className="h-full w-[32%] rounded-xl bg-neutral-400/70 flex items-center pl-3.5 text-neutral-900 font-bold text-sm">
                    {isTr ? 'Tahmini' : 'Guesswork'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 mb-6">
                <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3.5 text-center">
                  <div className="text-lg mb-1">📸</div>
                  <div className="text-xs font-bold">{isTr ? 'AI Fotoğraf' : 'AI Photo'}</div>
                </div>
                <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3.5 text-center">
                  <div className="text-lg mb-1">🏷️</div>
                  <div className="text-xs font-bold">{isTr ? 'Barkod Tara' : 'Barcode'}</div>
                </div>
                <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3.5 text-center">
                  <Trophy className="w-5 h-5 text-amber-500 mx-auto mb-1" />
                  <div className="text-xs font-bold">{isTr ? 'Türk Mutfağı' : 'Local Meals'}</div>
                </div>
              </div>

              <p className="text-sm text-neutral-500 dark:text-neutral-400 text-center leading-relaxed px-2">
                {isTr
                  ? 'KiloVer, kalori ve egzersiz takibi süreçlerini çok kolay ve sürdürülebilir hale getirir. Yapay zeka destekli fotoğraf, barkod ve metin analizleriyle hedefine ulaşman çok daha kolay!'
                  : 'KiloVer makes tracking calories and workouts effortless. Reach your goals faster with AI photo, barcode, and meal analysis!'}
              </p>
            </div>
          )}

          {/* STEP 5: Goal Achievable Roadmap (Screenshot 9) */}
          {step === 5 && (
            <div className="flex-1 flex flex-col justify-center animate-fade-in">
              <div className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto mb-4 shadow-lg shadow-emerald-500/25">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>

              <h1 className="text-[28px] font-extrabold text-center text-emerald-500 mb-1">
                {isTr ? 'Hedefin ulaşılabilir!' : 'Your goal is achievable!'}
              </h1>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 text-center mb-6">
                {isTr ? 'Verilerine göre yol haritan' : 'Your personalized roadmap'}
              </p>

              <div className="rounded-3xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 p-5 space-y-3.5 mb-5">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2.5 text-neutral-600 dark:text-neutral-300">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold">⚖</span>
                    {isTr ? 'Mevcut kilo' : 'Current weight'}
                  </span>
                  <span className="font-bold">{formatWeight(profile.currentWeightKg, unitSystem)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2.5 text-neutral-600 dark:text-neutral-300">
                    <Target className="w-5 h-5 text-emerald-500" />
                    {isTr ? 'Hedef kilo' : 'Target weight'}
                  </span>
                  <span className="font-bold">{formatWeight(profile.targetWeightKg, unitSystem)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2.5 text-neutral-600 dark:text-neutral-300">
                    <TrendingUp className="w-5 h-5 text-amber-500" />
                    {isTr ? 'Tahmini süre' : 'Estimated time'}
                  </span>
                  <span className="font-bold">
                    {timeline.weeks} {isTr ? 'hafta' : 'weeks'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2.5 text-neutral-600 dark:text-neutral-300">
                    <span className="text-purple-500">⚑</span>
                    {isTr ? 'Hedef tarih' : 'Target date'}
                  </span>
                  <span className="font-bold">{timeline.targetDateLabel}</span>
                </div>
              </div>

              {/* Projection Curve SVG */}
              <div className="rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900 p-4">
                <svg viewBox="0 0 320 90" className="w-full h-24 overflow-visible">
                  <line x1="12" y1="20" x2="308" y2="20" stroke="currentColor" className="text-neutral-200 dark:text-neutral-800" strokeWidth="1" />
                  <line x1="12" y1="45" x2="308" y2="45" stroke="currentColor" className="text-neutral-200 dark:text-neutral-800" strokeWidth="1" />
                  <line x1="12" y1="70" x2="308" y2="70" stroke="currentColor" className="text-neutral-200 dark:text-neutral-800" strokeWidth="1" />
                  <path
                    d={
                      isGaining
                        ? 'M 14 72 C 80 68, 120 55, 175 45 C 225 35, 260 22, 306 16'
                        : 'M 14 16 C 75 20, 115 35, 165 45 C 215 54, 260 68, 306 72'
                    }
                    fill="none"
                    stroke="#22C55E"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <circle cx="14" cy={isGaining ? 72 : 16} r="4.5" fill="#22C55E" />
                  <circle cx="306" cy={isGaining ? 16 : 72} r="4.5" fill="#22C55E" />
                </svg>
                <div className="flex justify-between text-xs mt-1">
                  <div>
                    <div className="text-neutral-500">{isTr ? 'Bugün' : 'Today'}</div>
                    <div className="font-bold">{formatWeight(profile.currentWeightKg, unitSystem)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-emerald-600 dark:text-emerald-400 font-medium">
                      {timeline.targetDateLabel}
                    </div>
                    <div className="font-bold text-emerald-600 dark:text-emerald-400">
                      {formatWeight(profile.targetWeightKg, unitSystem)}
                    </div>
                  </div>
                </div>
              </div>

              {exceedsSafeCap && (
                <button
                  type="button"
                  onClick={() =>
                    setProfile((p) => ({ ...p, useSafeDeficitCap: !p.useSafeDeficitCap }))
                  }
                  className={`mt-4 w-full text-left rounded-2xl border p-3.5 transition ${
                    profile.useSafeDeficitCap
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40'
                      : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                      {isTr
                        ? '🛡️ Sağlıklı %30 Açık Sınırını Uygula (İsteğe Bağlı)'
                        : '🛡️ Apply Safe 30% Deficit Cap (Optional)'}
                    </span>
                    <span
                      className={`w-10 h-6 rounded-full p-0.5 transition flex items-center shrink-0 ${
                        profile.useSafeDeficitCap
                          ? 'bg-emerald-500 justify-end'
                          : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                    </span>
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1.5 leading-relaxed">
                    {profile.useSafeDeficitCap
                      ? isTr
                        ? `Sağlıklı sınır nedeniyle hedef ${rawTimeline.weeks} haftadan (${rawTimeline.targetDateLabel}) → ${timeline.weeks} haftaya (${timeline.targetDateLabel}) güncellendi.`
                        : `Adjusted from ${rawTimeline.weeks} wks (${rawTimeline.targetDateLabel}) to ${timeline.weeks} wks (${timeline.targetDateLabel}).`
                      : isTr
                        ? `Seçtiğin ${profile.weeklyPaceKg} kg/hf hızı (%100 senin tercihin) uygulanıyor. İstersen açıp daha yumuşak bir açık seçebilirsin.`
                        : `Your exact ${profile.weeklyPaceKg} kg/wk pace is active. Toggle on for a gentler 30% cap.`}
                  </div>
                </button>
              )}
            </div>
          )}

          {/* STEP 6: Notification Prompt (Screenshot 7) */}
          {step === 6 && (
            <div className="flex-1 flex flex-col items-center justify-center text-center animate-fade-in">
              <div className="w-14 h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-5">
                <Bell className="w-7 h-7" />
              </div>
              <h1 className="text-[28px] font-extrabold leading-tight mb-6">
                {isTr ? 'Hedeflerine bildirimlerle ulaş' : 'Reach your goals with reminders'}
              </h1>

              <div className="w-full rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 shadow-sm">
                <div className="bg-white dark:bg-neutral-900 py-5 px-4 text-sm font-semibold">
                  {isTr
                    ? 'Kilo size öğün ve su hatırlatma bildirimi göndermek istiyor'
                    : 'Kilo would like to send you meal and water reminders'}
                </div>
                <div className="grid grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setProfile((p) => ({ ...p, notificationsEnabled: false }));
                      setStep(7);
                    }}
                    className="py-3.5 bg-neutral-100 dark:bg-neutral-800 font-semibold text-sm hover:bg-neutral-200 dark:hover:bg-neutral-700 transition"
                  >
                    {isTr ? 'İzin Verme' : "Don't Allow"}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (typeof Notification !== 'undefined' && Notification.requestPermission) {
                        try {
                          await Notification.requestPermission();
                        } catch {
                          // ignore
                        }
                      }
                      setProfile((p) => ({ ...p, notificationsEnabled: true }));
                      setStep(7);
                    }}
                    className="py-3.5 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-semibold text-sm hover:opacity-90 transition"
                  >
                    {isTr ? 'İzin Ver' : 'Allow'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 7: Creating Plan Loading (Screenshot 5) */}
          {step === 7 && (
            <div className="flex-1 flex flex-col items-center justify-center animate-fade-in">
              <div className="relative w-32 h-32 mb-6 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="currentColor"
                    className="text-neutral-200 dark:text-neutral-800"
                    strokeWidth="9"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="#22C55E"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={314}
                    strokeDashoffset={314 - (314 * loadingPct) / 100}
                    className="transition-all duration-100"
                  />
                </svg>
                <span className="absolute text-2xl font-extrabold">{loadingPct}%</span>
              </div>

              <h2 className="text-xl font-extrabold mb-6 text-center">
                {isTr ? 'Kişisel planın oluşturuluyor...' : 'Creating your personal plan...'}
              </h2>

              <div className="w-full space-y-3.5 px-2">
                {loadingSteps.map((label, idx) => {
                  const threshold = ((idx + 1) / loadingSteps.length) * 100;
                  const activeStart = (idx / loadingSteps.length) * 100;
                  const done = loadingPct >= threshold;
                  const active = !done && loadingPct >= activeStart;
                  return (
                    <div key={label} className="flex items-center gap-3 text-sm">
                      {done ? (
                        <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      ) : active ? (
                        <div className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 flex items-center justify-center shrink-0">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        </div>
                      ) : (
                        <div className="w-6 h-6 rounded-full bg-neutral-100 dark:bg-neutral-800 shrink-0" />
                      )}
                      <span
                        className={
                          done || active
                            ? 'font-medium text-neutral-900 dark:text-neutral-100'
                            : 'text-neutral-400'
                        }
                      >
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 8: Plan Ready! (Screenshot 8) */}
          {step === 8 && (
            <div className="flex-1 flex flex-col pt-2 animate-fade-in">
              <h1 className="text-[28px] font-extrabold text-center mb-1.5">
                {isTr ? 'Planın Hazır!' : 'Your Plan is Ready!'}
              </h1>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 text-center mb-5 px-4">
                {isTr
                  ? 'Takibi yorucu bulmuştun — artık tek fotoğraf yeterli.'
                  : 'Tracking used to be exhausting — now one photo is enough.'}
              </p>

              {/* 3 Stat Cards: BMI, BMR, TDEE */}
              <div className="grid grid-cols-3 gap-2.5 mb-4">
                <div className="rounded-2xl bg-blue-50/80 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-500/20 p-3 text-center">
                  <div className="text-[11px] font-semibold text-neutral-500">
                    {isTr ? 'BMI · Kitle İndeksi' : 'BMI'}
                  </div>
                  <div className="text-xl font-extrabold text-blue-600 dark:text-blue-400 my-0.5">
                    {String(bmi).replace('.', isTr ? ',' : '.')}
                  </div>
                  <div className="text-[11px] text-neutral-500">{bmiInfo.label}</div>
                </div>
                <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 p-3 text-center">
                  <div className="text-[11px] font-semibold text-neutral-500">
                    {isTr ? 'BMR · Bazal Yakım' : 'BMR'}
                  </div>
                  <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 my-0.5">
                    {goals.bmr}
                  </div>
                  <div className="text-[11px] text-neutral-500 leading-tight">
                    {isTr ? 'Dinlenirken yakılan' : 'Resting burn'}
                  </div>
                </div>
                <div className="rounded-2xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 p-3 text-center">
                  <div className="text-[11px] font-semibold text-neutral-500">
                    {isTr ? 'TDEE · Günlük Yakım' : 'TDEE'}
                  </div>
                  <div className="text-xl font-extrabold text-amber-600 dark:text-amber-400 my-0.5">
                    {goals.tdee}
                  </div>
                  <div className="text-[11px] text-neutral-500 leading-tight">
                    {isTr ? 'Günlük toplam harcama' : 'Daily total burn'}
                  </div>
                </div>
              </div>

              {/* Macro & Target Card */}
              <div className="rounded-3xl bg-emerald-50/60 dark:bg-emerald-500/10 border border-emerald-200/60 dark:border-emerald-500/20 p-4 space-y-3 mb-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2.5 font-medium">
                    <Flame className="w-4 h-4 text-amber-500" />
                    {isTr ? 'Kalori' : 'Calories'}
                  </span>
                  <span className="font-extrabold">{goals.calories} kcal</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2.5 font-medium">
                    <span className="text-rose-500">🥩</span>
                    Protein
                  </span>
                  <span className="font-extrabold">{goals.proteinG}g</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2.5 font-medium">
                    <Leaf className="w-4 h-4 text-emerald-500" />
                    {isTr ? 'Karbonhidrat' : 'Carbohydrates'}
                  </span>
                  <span className="font-extrabold">{goals.carbsG}g</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2.5 font-medium">
                    <Droplet className="w-4 h-4 text-yellow-500 fill-yellow-400" />
                    {isTr ? 'Yağ' : 'Fat'}
                  </span>
                  <span className="font-extrabold">{goals.fatG}g</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2.5 font-medium">
                    <Droplet className="w-4 h-4 text-blue-500 fill-blue-500" />
                    {isTr ? 'Su' : 'Water'}
                  </span>
                  <span className="font-extrabold">
                    {String(goals.waterLiters).replace('.', isTr ? ',' : '.')} L
                  </span>
                </div>

                <div className="border-t border-emerald-200/70 dark:border-emerald-500/20 pt-3 space-y-2.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2.5 font-medium">
                      <Target className="w-4 h-4 text-blue-500" />
                      {isTr ? 'Hedef kilo' : 'Target weight'}
                    </span>
                    <span className="font-bold">
                      {formatWeight(profile.currentWeightKg, unitSystem)} →{' '}
                      {formatWeight(profile.targetWeightKg, unitSystem)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2.5 font-medium">
                      <span className="text-purple-500">📅</span>
                      {isTr ? 'Tahmini süre' : 'Estimated time'}
                    </span>
                    <span className="font-bold">
                      {timeline.weeks} {isTr ? 'hafta' : 'weeks'}
                    </span>
                  </div>
                </div>
              </div>

              {exceedsSafeCap && (
                <button
                  type="button"
                  onClick={() =>
                    setProfile((p) => ({ ...p, useSafeDeficitCap: !p.useSafeDeficitCap }))
                  }
                  className={`mb-4 w-full text-left rounded-2xl border px-3.5 py-3 transition ${
                    profile.useSafeDeficitCap
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40'
                      : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">
                      {isTr
                        ? '🛡️ Sağlıklı %30 Açık Sınırını Uygula'
                        : '🛡️ Apply Safe 30% Deficit Cap'}
                    </span>
                    <span
                      className={`w-9 h-5 rounded-full p-0.5 transition flex items-center shrink-0 ${
                        profile.useSafeDeficitCap
                          ? 'bg-emerald-500 justify-end'
                          : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                    </span>
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
                    {profile.useSafeDeficitCap
                      ? isTr
                        ? `Aktif: ${goals.calories} kcal ile süre ${rawTimeline.weeks} haftadan (${rawTimeline.targetDateLabel}) → ${timeline.weeks} haftaya (${timeline.targetDateLabel}) uzatıldı.`
                        : `Active: ${goals.calories} kcal, timeline ${rawTimeline.weeks} wks → ${timeline.weeks} wks (${timeline.targetDateLabel}).`
                      : isTr
                        ? `Kapalı: Seçtiğin ${profile.weeklyPaceKg} kg/hf hızına göre ${goals.calories} kcal ve ${timeline.weeks} hafta uygulanıyor.`
                        : `Off: Using your exact ${profile.weeklyPaceKg} kg/wk pace (${goals.calories} kcal, ${timeline.weeks} wks).`}
                  </div>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Bottom Primary CTA Button */}
        {step !== 6 && step !== 7 && (
          <div className="absolute bottom-0 inset-x-0 px-6 pb-6 pt-3 bg-gradient-to-t from-white via-white to-transparent dark:from-[#0D0F12] dark:via-[#0D0F12]">
            {step === 8 && (
              <div className="mb-2 text-center text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                ✨ {isTr ? 'Kişisel planın hazır — hemen başlayalım' : 'Your personal plan is ready'}
              </div>
            )}
            <button
              type="button"
              onClick={() => (step === 8 ? handleFinish() : handleNext())}
              className="w-full py-4 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold text-base shadow-lg hover:opacity-95 active:scale-[0.99] transition"
            >
              {isTr ? 'Devam Et' : 'Continue'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
