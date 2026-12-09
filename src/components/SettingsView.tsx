import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronRight,
  Download,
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
  Upload,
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
  onSyncNow?: () => Promise<boolean>;
  onSignOut?: () => void;
  onDeleteAccount?: () => Promise<void>;
  onOpenAuth?: () => void;
  onUpdateProfile: (patch: Partial<UserProfile>, recalc?: boolean) => void;
  onUpdateGoals: (patch: Partial<NutritionGoals>) => void;
  onRecalcGoals: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRemoveWeightEntry: (id: string) => void;
  onResetAll: () => void;
  onImportState: (next: AppState) => void;
  onOpenModal: (modal: 'personal' | 'nutrition' | 'weightGoal' | 'weightHistory' | 'about') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  userEmail,
  syncError,
  onSyncNow,
  onSignOut,
  onDeleteAccount,
  onOpenAuth,
  onUpdateProfile,
  onUpdateSettings,
  onResetAll,
  onImportState,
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
  const [syncMsg, setSyncMsg] = useState('');

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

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

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kilo-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (parsed && parsed.profile && parsed.goals) {
          onImportState(parsed);
        }
      } catch {
        // ignore invalid json
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="px-5 pt-5 pb-28 space-y-6">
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
              <Camera className="w-3 h-3" />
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
                  value={nameDraft}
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
                <span className="font-bold text-base text-neutral-700 dark:text-neutral-100 truncate">
                  {profile.name || tr.enterName}
                </span>
                <Pencil className="w-3.5 h-3.5 text-neutral-400 group-hover:text-neutral-700 shrink-0" />
              </button>
            )}
            <div className="text-sm text-neutral-400 mt-0.5">
              {profile.age} {tr.yearsOld}
            </div>
            <div className="mt-1.5 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                {userEmail ? (
                  <>
                    <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 truncate max-w-[150px]">
                      ☁️ {userEmail}
                    </span>
                    {onSyncNow && (
                      <button
                        type="button"
                        onClick={async () => {
                          setSyncMsg('');
                          const ok = await onSyncNow();
                          setSyncMsg(
                            ok
                              ? isTr
                                ? 'Kaydedildi!'
                                : 'Synced!'
                              : isTr
                                ? 'Hata!'
                                : 'Error!'
                          );
                          window.setTimeout(() => setSyncMsg(''), 2500);
                        }}
                        className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {syncMsg || (isTr ? 'Eşitle' : 'Sync')}
                      </button>
                    )}
                    {onSignOut && (
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="text-[11px] font-bold text-rose-500 hover:underline"
                      >
                        {isTr ? 'Çıkış Yap' : 'Sign Out'}
                      </button>
                    )}
                  </>
                ) : (
                  onOpenAuth && (
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {isTr ? 'Bulut Senkronizasyonu için Giriş Yap' : 'Sign in for Cloud Sync'}
                    </button>
                  )
                )}
              </div>
              {syncError && (
                <div className="text-[10px] font-semibold text-rose-500 break-words">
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
              icon: <User className="w-4 h-4 text-blue-500" />,
              bg: 'bg-blue-50 dark:bg-blue-500/15',
            },
            {
              key: 'nutrition' as const,
              label: tr.nutritionGoals,
              icon: <Target className="w-4 h-4 text-emerald-600" />,
              bg: 'bg-emerald-50 dark:bg-emerald-500/15',
            },
            {
              key: 'weightGoal' as const,
              label: tr.targetAndWeight,
              icon: <Scale className="w-4 h-4 text-amber-500" />,
              bg: 'bg-amber-50 dark:bg-amber-500/15',
            },
            {
              key: 'weightHistory' as const,
              label: tr.weightHistory,
              icon: <TrendingUp className="w-4 h-4 text-purple-500" />,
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
                <div className={`w-9 h-9 rounded-xl ${row.bg} flex items-center justify-center`}>
                  {row.icon}
                </div>
                <span className="font-semibold text-[15px]">{row.label}</span>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-400" />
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
              <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 flex items-center justify-center">
                <Globe className="w-4 h-4" />
              </div>
              <span className="font-semibold text-[15px]">{tr.language}</span>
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
              <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-purple-500 flex items-center justify-center">
                <Paintbrush className="w-4 h-4" />
              </div>
              <div>
                <div className="font-semibold text-[15px]">{tr.themeSettings}</div>
                <div className="text-xs text-neutral-400">{tr.themeSub}</div>
              </div>
            </div>

            <div className="space-y-2">
              {(
                [
                  { id: 'light', label: tr.lightTheme, icon: <Sun className="w-4 h-4" /> },
                  { id: 'dark', label: tr.darkTheme, icon: <Moon className="w-4 h-4" /> },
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
                    <div className="flex items-center gap-2.5 text-sm font-semibold">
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
              <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 flex items-center justify-center">
                <Ruler className="w-4 h-4" />
              </div>
              <div>
                <div className="font-semibold text-[15px]">{tr.unitSystem}</div>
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
                      <div className="text-sm font-semibold">{uOpt.label}</div>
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
        </div>
      </div>

      {/* VERI VE GIZLILIK (Screenshot 11) */}
      <div>
        <div className="text-xs font-bold tracking-wider text-neutral-400 mb-2.5 px-1">
          {tr.dataAndPrivacy}
        </div>
        <div className="rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200/80 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800 overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
          <div className="px-4 py-3.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="flex-1 py-2.5 px-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isTr ? 'Yedeği İndir' : 'Export JSON'}</span>
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="flex-1 py-2.5 px-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isTr ? 'Yedekten Yükle' : 'Import JSON'}</span>
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportJson}
            />
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-rose-50/40 dark:hover:bg-rose-500/10 transition"
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-semibold text-[15px] text-rose-500">{tr.clearAllData}</div>
                  <div className="text-xs text-neutral-400 leading-snug mt-0.5">{tr.clearAllSub}</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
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
                  <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 flex items-center justify-center shrink-0">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-[15px] text-rose-600">
                      {isTr ? 'Hesabımı Kalıcı Sil' : 'Delete Account Permanently'}
                    </div>
                    <div className="text-xs text-neutral-400 leading-snug mt-0.5">
                      {isTr
                        ? 'Bulut hesabın ve tüm verilerin kalıcı olarak silinir.'
                        : 'Permanently removes your cloud account and all data.'}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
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
              <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 flex items-center justify-center">
                <Shield className="w-4 h-4" />
              </div>
              <span className="font-semibold text-[15px]">{tr.privacyPolicy}</span>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          </a>
        </div>

        <p className="text-[11px] text-neutral-400 text-center leading-relaxed mt-3 px-2">
          {isTr
            ? 'Bilgilendirme: Kilo uygulamasındaki kalori, makro ve yapay zeka analizleri genel bilgilendirme amaçlıdır; tıbbi teşhis veya diyetisyen tavsiyesi yerine geçmez.'
            : 'Disclaimer: Calorie, macro, and AI estimates in Kilo are for informational purposes only and do not constitute medical advice.'}
        </p>
      </div>
    </div>
  );
};
