import React, { useRef, useState } from 'react';
import {
  Bell,
  Camera,
  Check,
  ChevronRight,
  Globe,
  Moon,
  Paintbrush,
  Pencil,
  RotateCcw,
  Ruler,
  Scale,
  Shield,
  Sun,
  Target,
  Trash2,
  TrendingUp,
  User,
} from 'lucide-react';
import {
  AppSettings,
  AppState,
  Language,
  NutritionGoals,
  ThemeMode,
  UnitSystem,
  UserProfile,
} from '../types';
import { t } from '../i18n/translations';

interface SettingsViewProps {
  state: AppState;
  userEmail?: string | null;
  syncError?: string | null;
  onSignOut?: () => void;
  onDeleteAccount?: () => Promise<void>;
  onUpdateProfile: (patch: Partial<UserProfile>, recalc?: boolean) => void;
  onUpdateGoals: (patch: Partial<NutritionGoals>) => void;
  onRecalcGoals: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRemoveWeightEntry: (id: string) => void;
  onResetAll: () => void;
  onOpenModal: (modal: 'personal' | 'nutrition' | 'weightGoal' | 'weightHistory' | 'about') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  userEmail,
  syncError,
  onSignOut,
  onDeleteAccount,
  onUpdateProfile,
  onUpdateSettings,
  onResetAll,
  onOpenModal,
}) => {
  const { profile, settings } = state;
  const tr = t(settings.language);
  const isTr = settings.language === 'tr';

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);

  const handleSaveName = () => {
    onUpdateProfile({ name: nameDraft.trim() }, false);
    setEditingName(false);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateProfile({ avatarDataUrl: reader.result }, false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="px-4 pt-5 pb-28 space-y-6">
      {/* HESAP */}
      <div>
        <div className="text-xs font-bold tracking-wider text-neutral-400 mb-2.5 px-1">
          {tr.account}
        </div>
        <div className="rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 p-4 flex items-center gap-4 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
          <div className="relative shrink-0">
            {profile.avatarDataUrl ? (
              <img
                src={profile.avatarDataUrl}
                alt="Avatar"
                className="w-16 h-16 rounded-full object-cover border border-neutral-200 dark:border-neutral-700"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-neutral-200 dark:bg-neutral-800 flex items-center justify-center text-neutral-500">
                <User className="w-8 h-8" />
              </div>
            )}
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center border-2 border-white dark:border-[#161920]"
              aria-label="Upload Avatar"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarUpload}
            />
          </div>

          <div className="flex-1 min-w-0">
            {editingName ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={nameDraft} maxLength={40}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                  autoFocus
                  placeholder={tr.enterName}
                  className="w-full px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm font-bold"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white text-xs font-bold"
                >
                  OK
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setNameDraft(profile.name);
                  setEditingName(true);
                }}
                className="flex items-center gap-2 text-left group"
              >
                <span className="font-bold text-lg text-neutral-700 dark:text-neutral-100 truncate">
                  {profile.name || tr.enterName}
                </span>
                <Pencil className="w-4 h-4 text-neutral-400 group-hover:text-neutral-700 shrink-0" />
              </button>
            )}
            <div className="text-base text-neutral-400 mt-0.5">
              {profile.age} {tr.yearsOld}
            </div>
            <div className="mt-1.5 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                {userEmail && (
                  <>
                    <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 truncate max-w-full">
                      ☁️ {userEmail}
                    </span>
                    {onSignOut && (
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="text-xs font-bold text-rose-500 hover:underline"
                      >
                        {isTr ? 'Çıkış Yap' : 'Sign Out'}
                      </button>
                    )}
                  </>
                )}
              </div>
              {syncError && (
                <div className="text-xs font-semibold text-rose-500 break-words">
                  ⚠️ {syncError}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* HEDEFLER (Screenshot 2) */}
      <div>
        <div className="text-xs font-bold tracking-wider text-neutral-400 mb-2.5 px-1">
          {tr.goalsSection}
        </div>
        <div className="rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800 overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
          {[
            {
              key: 'personal' as const,
              label: tr.personalInfo,
              icon: <User className="w-5 h-5 text-blue-500" />,
              bg: 'bg-blue-50 dark:bg-blue-500/15',
            },
            {
              key: 'nutrition' as const,
              label: tr.nutritionGoals,
              icon: <Target className="w-5 h-5 text-emerald-600" />,
              bg: 'bg-emerald-50 dark:bg-emerald-500/15',
            },
            {
              key: 'weightGoal' as const,
              label: tr.targetAndWeight,
              icon: <Scale className="w-5 h-5 text-amber-500" />,
              bg: 'bg-amber-50 dark:bg-amber-500/15',
            },
            {
              key: 'weightHistory' as const,
              label: tr.weightHistory,
              icon: <TrendingUp className="w-5 h-5 text-purple-500" />,
              bg: 'bg-purple-50 dark:bg-purple-500/15',
            },
          ].map((row) => (
            <button
              key={row.key}
              type="button"
              onClick={() => onOpenModal(row.key)}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition"
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl ${row.bg} flex items-center justify-center`}>
                  {row.icon}
                </div>
                <span className="font-semibold text-base">{row.label}</span>
              </div>
              <ChevronRight className="w-5 h-5 text-neutral-400" />
            </button>
          ))}
        </div>
      </div>

      {/* TERCIHLER (Screenshots 2 & 13) */}
      <div>
        <div className="text-xs font-bold tracking-wider text-neutral-400 mb-2.5 px-1">
          {tr.preferences}
        </div>
        <div className="rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800 overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
          {/* Language */}
          <div className="px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 flex items-center justify-center">
                <Globe className="w-5 h-5" />
              </div>
              <span className="font-semibold text-base">{tr.language}</span>
            </div>
            <select
              value={settings.language}
              onChange={(e) => onUpdateSettings({ language: e.target.value as Language })}
              className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-sm font-semibold focus:outline-none"
            >
              <option value="tr">Türkçe</option>
              <option value="en">English</option>
            </select>
          </div>

          {/* Theme Settings */}
          <div className="p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-purple-500 flex items-center justify-center">
                <Paintbrush className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-base">{tr.themeSettings}</div>
                <div className="text-xs text-neutral-400">{tr.themeSub}</div>
              </div>
            </div>

            <div className="space-y-2">
              {(
                [
                  { id: 'light', label: tr.lightTheme, icon: <Sun className="w-5 h-5" /> },
                  { id: 'dark', label: tr.darkTheme, icon: <Moon className="w-5 h-5" /> },
                ] as { id: ThemeMode; label: string; icon: React.ReactNode }[]
              ).map((themeOpt) => {
                const selected = settings.theme === themeOpt.id;
                return (
                  <button
                    key={themeOpt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: themeOpt.id })}
                    className={`w-full px-3.5 py-3 rounded-2xl border flex items-center justify-between transition ${
                      selected
                        ? 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-500/15'
                        : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 text-base font-semibold">
                      <span className="text-neutral-500">{themeOpt.icon}</span>
                      <span>{themeOpt.label}</span>
                    </div>
                    {selected && (
                      <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unit System */}
          <div className="p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 flex items-center justify-center">
                <Ruler className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-base">{tr.unitSystem}</div>
                <div className="text-xs text-neutral-400">{tr.unitSub}</div>
              </div>
            </div>

            <div className="space-y-2">
              {(
                [
                  { id: 'metric', label: tr.metric, sub: tr.metricSub },
                  { id: 'imperial', label: tr.imperial, sub: tr.imperialSub },
                ] as { id: UnitSystem; label: string; sub: string }[]
              ).map((uOpt) => {
                const selected = settings.unitSystem === uOpt.id;
                return (
                  <button
                    key={uOpt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ unitSystem: uOpt.id })}
                    className={`w-full px-3.5 py-3 rounded-2xl border flex items-center justify-between text-left transition ${
                      selected
                        ? 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-500/15'
                        : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40'
                    }`}
                  >
                    <div>
                      <div className="text-base font-semibold">{uOpt.label}</div>
                      <div className="text-xs text-neutral-400">{uOpt.sub}</div>
                    </div>
                    {selected && (
                      <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Daily Meal Reminder */}
          <div className="p-4 space-y-3 border-t border-neutral-100 dark:border-neutral-800">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-500 flex items-center justify-center">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-semibold text-base">
                    {isTr ? 'Günlük Hatırlatıcı' : 'Daily Reminder'}
                  </div>
                  <div className="text-xs text-neutral-400">
                    {isTr ? 'Öğünlerini girmeyi unutma bildirimi' : 'Reminder to log your meals'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.reminderEnabled !== false}
                onClick={() =>
                  onUpdateSettings({
                    reminderEnabled: settings.reminderEnabled === false,
                  })
                }
                className={`w-12 h-7 rounded-full transition-colors p-0.5 shrink-0 ${
                  settings.reminderEnabled !== false
                    ? 'bg-emerald-500'
                    : 'bg-neutral-300 dark:bg-neutral-700'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full bg-white shadow transition-transform ${
                    settings.reminderEnabled !== false ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {settings.reminderEnabled !== false && (
              <div className="grid grid-cols-4 gap-2 pt-1">
                {[19, 20, 21, 22].map((hr) => {
                  const active = (settings.reminderHour ?? 21) === hr;
                  return (
                    <button
                      key={hr}
                      type="button"
                      onClick={() => onUpdateSettings({ reminderHour: hr })}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${
                        active
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                      }`}
                    >
                      {hr}:00
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* VERI VE GIZLILIK (Screenshot 11) */}
      <div>
        <div className="text-xs font-bold tracking-wider text-neutral-400 mb-2.5 px-1">
          {tr.dataAndPrivacy}
        </div>
        <div className="rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800 overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-rose-50/40 dark:hover:bg-rose-500/10 transition"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-semibold text-base text-rose-500">{tr.clearAllData}</div>
                  <div className="text-xs text-neutral-400 leading-snug mt-0.5">{tr.clearAllSub}</div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-neutral-400 shrink-0" />
            </button>
          ) : (
            <div className="p-4 bg-rose-50 dark:bg-rose-500/10 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-rose-600 dark:text-rose-300">
                {isTr ? 'Emin misiniz? Tüm veriler silinecek.' : 'Are you sure? All data will reset.'}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-neutral-800 text-xs font-bold"
                >
                  {tr.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    onResetAll();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-bold flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> {isTr ? 'Sıfırla' : 'Reset'}
                </button>
              </div>
            </div>
          )}

          {userEmail && onDeleteAccount && (
            !confirmDeleteAccount ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteAccount(true)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-rose-50/40 dark:hover:bg-rose-500/10 transition"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-base text-rose-600">
                      {isTr ? 'Hesabımı Kalıcı Sil' : 'Delete Account Permanently'}
                    </div>
                    <div className="text-xs text-neutral-400 leading-snug mt-0.5">
                      {isTr
                        ? 'Bulut hesabın ve tüm verilerin kalıcı olarak silinir.'
                        : 'Permanently removes your cloud account and all data.'}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-neutral-400 shrink-0" />
              </button>
            ) : (
              <div className="p-4 bg-rose-50 dark:bg-rose-500/10 space-y-2.5">
                <div className="text-xs font-semibold text-rose-600 dark:text-rose-300">
                  {isTr
                    ? 'Hesabınız ve buluttaki tüm verileriniz kalıcı olarak silinecek. Bu işlem geri alınamaz.'
                    : 'Your account and all cloud data will be permanently deleted. This cannot be undone.'}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={() => setConfirmDeleteAccount(false)}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-neutral-800 text-xs font-bold"
                  >
                    {tr.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={async () => {
                      setDeletingAccount(true);
                      try {
                        await onDeleteAccount();
                      } finally {
                        setDeletingAccount(false);
                        setConfirmDeleteAccount(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {deletingAccount
                      ? isTr
                        ? 'Siliniyor...'
                        : 'Deleting...'
                      : isTr
                        ? 'Evet, Kalıcı Sil'
                        : 'Yes, Delete Forever'}
                  </button>
                </div>
              </div>
            )
          )}

          <a
            href="/privacy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 flex items-center justify-center">
                <Shield className="w-5 h-5" />
              </div>
              <span className="font-semibold text-base">{tr.privacyPolicy}</span>
            </div>
            <ChevronRight className="w-5 h-5 text-neutral-400" />
          </a>
        </div>

        <p className="text-xs text-neutral-400 text-center leading-relaxed mt-3 px-2">
          {isTr
            ? 'Bilgilendirme: KiloVer uygulamasındaki kalori, makro ve yapay zeka analizleri genel bilgilendirme amaçlıdır; tıbbi teşhis veya diyetisyen tavsiyesi yerine geçmez.'
            : 'Disclaimer: Calorie, macro, and AI estimates in KiloVer are for informational purposes only and do not constitute medical advice.'}
        </p>
      </div>
    </div>
  );
};
