import { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Home, Plus, Settings } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { ExerciseEntry, FoodEntry, MainTab } from './types';
import { useAppState } from './store/useAppState';
import { t } from './i18n/translations';
import { computeStreak, getTodayKey } from './utils/calculations';
import {
  deleteUserAccountAndData,
  fetchUserAppState,
  supabase,
  upsertUserAppState,
} from './services/supabase';
import { AuthScreen } from './components/AuthScreen';
import { WelcomeScreen } from './components/WelcomeScreen';
import { OnboardingWizard } from './components/OnboardingWizard';
import { HomeView } from './components/HomeView';
import { ProgressView } from './components/ProgressView';
import { SettingsView } from './components/SettingsView';
import { FloatingActionMenu, QuickActionType } from './components/FloatingActionMenu';
import { ActionModals, ActiveModalType } from './components/ActionModals';
import { scheduleDailyMealReminder } from './services/notifications';

export function App() {
  const {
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
  } = useAppState();

  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayKey());
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [editingMeal, setEditingMeal] = useState<FoodEntry | null>(null);
  const [editingExercise, setEditingExercise] = useState<ExerciseEntry | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [recoveryMsg, setRecoveryMsg] = useState('');
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const defaultNameRef = useRef<string>('');
  const [authStep, setAuthStep] = useState<'welcome' | 'onboarding' | 'login' | 'signup'>('welcome');
  const [authReady, setAuthReady] = useState<boolean>(!supabase);
  const [cloudSynced, setCloudSynced] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncTimerRef = useRef<number | null>(null);
  const skipNextSyncRef = useRef<boolean>(false);
  const loadedUserIdRef = useRef<string | null>(null);
  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  const tr = t(state.settings.language);
  const { streakCount } = useMemo(() => computeStreak(state.entries), [state.entries]);

  const hydrateFromCloud = async (uid: string) => {
    if (loadedUserIdRef.current === uid) return;
    loadedUserIdRef.current = uid;
    setCloudSynced(false);
    setSyncError(null);

    const { state: remote, error: fetchErr } = await fetchUserAppState(uid);
    if (fetchErr) {
      setSyncError(fetchErr);
      setCloudSynced(true);
      return;
    }

    if (remote) {
      skipNextSyncRef.current = true;
      importState(remote);
      setCloudSynced(true);
    } else {
      const current = latestStateRef.current;
      if (current.profile.onboardingCompleted || current.entries.length > 0) {
        const res = await upsertUserAppState(uid, current);
        if (!res.ok && res.error) setSyncError(res.error);
      }
      setCloudSynced(true);
    }
  };

  // Listen to Supabase Auth state and load cloud data on sign in
  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    supabase.auth.getSession().then(async ({ data }) => {
      const session = data.session;
      if (session?.user) {
        setUserId(session.user.id);
        setUserEmail(session.user.email || null);
        defaultNameRef.current = String(
          session.user.user_metadata?.full_name ||
            session.user.user_metadata?.name ||
            session.user.email?.split('@')[0] ||
            ''
        )
          .trim()
          .slice(0, 40);
        await hydrateFromCloud(session.user.id);
      }
      setAuthReady(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryOpen(true);
        setRecoveryMsg('');
        setNewPassword('');
      }
      if (session?.user) {
        setUserId(session.user.id);
        setUserEmail(session.user.email || null);
        defaultNameRef.current = String(
          session.user.user_metadata?.full_name ||
            session.user.user_metadata?.name ||
            session.user.email?.split('@')[0] ||
            ''
        )
          .trim()
          .slice(0, 40);
        await hydrateFromCloud(session.user.id);
      } else {
        loadedUserIdRef.current = null;
        setCloudSynced(false);
        setUserId(null);
        setUserEmail(null);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  // Handle Google OAuth Deep Link redirect back into native Android app
  useEffect(() => {
    if (!supabase || !Capacitor.isNativePlatform()) return;
    const sb = supabase;
    const listenerPromise = CapApp.addListener('appUrlOpen', async ({ url }) => {
      if (!url.startsWith('com.kilover.app://auth')) return;
      await Browser.close().catch(() => {});
      try {
        const parsed = new URL(url);
        const code = parsed.searchParams.get('code');
        if (code) {
          await sb.auth.exchangeCodeForSession(code);
          return;
        }
        const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
        const access_token = hashParams.get('access_token');
        const refresh_token = hashParams.get('refresh_token');
        if (access_token && refresh_token) {
          await sb.auth.setSession({ access_token, refresh_token });
        }
      } catch (err) {
        console.error('Native OAuth callback error:', err);
      }
    });
    return () => {
      void listenerPromise.then((h) => h.remove());
    };
  }, []);

  // Auto-fill profile name from Google/email if empty after cloud hydration
  useEffect(() => {
    if (!cloudSynced || !userId) return;
    if (!state.profile.name.trim() && defaultNameRef.current) {
      updateProfile({ name: defaultNameRef.current }, false);
    }
  }, [cloudSynced, userId, state.profile.name, updateProfile]);

  // Schedule daily meal reminder on native Android/iOS once onboarding is complete
  useEffect(() => {
    if (!userId || !state.profile.onboardingCompleted) return;
    void scheduleDailyMealReminder(
      state.settings.language,
      state.settings.reminderEnabled !== false,
      state.settings.reminderHour ?? 21
    );
  }, [
    userId,
    state.profile.onboardingCompleted,
    state.settings.language,
    state.settings.reminderEnabled,
    state.settings.reminderHour,
  ]);

  // Debounced sync to Supabase whenever state changes AFTER initial cloud hydration
  useEffect(() => {
    if (!supabase || !userId || !cloudSynced) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(async () => {
      const res = await upsertUserAppState(userId, state);
      if (res.ok) setSyncError(null);
      else if (res.error) setSyncError(res.error);
    }, 600);
    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [state, userId, cloudSynced]);

  if (!authReady) {
    return (
      <div className="min-h-screen w-full bg-neutral-100 dark:bg-neutral-950 flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-neutral-900 dark:border-white border-t-transparent animate-spin" />
      </div>
    );
  }

  if (supabase && !userId) {
    if (authStep === 'welcome') {
      return (
        <WelcomeScreen
          language={state.settings.language}
          onChangeLanguage={(lang) => updateSettings({ language: lang })}
          onStart={() =>
            setAuthStep(state.profile.onboardingCompleted ? 'signup' : 'onboarding')
          }
          onSignIn={() => setAuthStep('login')}
        />
      );
    }

    if (authStep === 'onboarding') {
      return (
        <OnboardingWizard
          initialProfile={state.profile}
          unitSystem={state.settings.unitSystem}
          language={state.settings.language}
          onBackToWelcome={() => setAuthStep('welcome')}
          onComplete={(finalProfile) => {
            completeOnboarding(finalProfile);
            setAuthStep('signup');
          }}
        />
      );
    }

    return (
      <AuthScreen
        language={state.settings.language}
        initialMode={authStep}
        loginOnly={authStep === 'login'}
        postOnboarding={state.profile.onboardingCompleted && authStep === 'signup'}
        onBack={() => setAuthStep('welcome')}
      />
    );
  }

  if (!state.profile.onboardingCompleted) {
    return (
      <OnboardingWizard
        initialProfile={state.profile}
        unitSystem={state.settings.unitSystem}
        language={state.settings.language}
        onComplete={(finalProfile) => completeOnboarding(finalProfile)}
      />
    );
  }

  const handleSelectQuickAction = (action: QuickActionType) => {
    setMenuOpen(false);
    setActiveModal(action);
  };

  const isNative = Capacitor.isNativePlatform();
  return (
    <div
      className={
        isNative
          ? 'min-h-screen w-full bg-[#FAFAFB] dark:bg-[#0D0F12]'
          : 'min-h-screen w-full bg-neutral-100 dark:bg-neutral-950 flex items-center justify-center sm:p-4'
      }
    >
      <div
        className={
          isNative
            ? 'w-full h-screen bg-[#FAFAFB] dark:bg-[#0D0F12] text-neutral-900 dark:text-neutral-50 flex flex-col overflow-hidden relative'
            : 'w-full max-w-[430px] h-screen sm:h-[844px] sm:max-h-[92vh] sm:rounded-[40px] bg-[#FAFAFB] dark:bg-[#0D0F12] text-neutral-900 dark:text-neutral-50 shadow-2xl sm:border border-neutral-200 dark:border-neutral-800 flex flex-col overflow-hidden relative'
        }
      >
        {/* Fixed iOS/Android status-bar spacer so scrolled content never slides under clock/battery */}
        <div
          className="shrink-0 w-full bg-[#FAFAFB] dark:bg-[#0D0F12]"
          style={{ height: 'env(safe-area-inset-top, 0px)' }}
        />
        {/* Main Scrollable Content */}
        <main className="flex-1 overflow-y-auto no-scrollbar">
          {activeTab === 'home' && (
            <HomeView
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              goals={state.goals}
              entries={state.entries}
              waterMl={state.waterByDate[selectedDate] || 0}
              streakCount={streakCount}
              savedFoods={state.savedFoods}
              language={state.settings.language}
              onAddWater={(delta) => addWater(selectedDate, delta)}
              onRemoveEntry={removeEntry}
              onEditMeal={(meal) => {
                setEditingMeal(meal);
                setActiveModal('editMeal');
              }}
              onEditExercise={(ex) => {
                setEditingExercise(ex);
                setActiveModal('editExercise');
              }}
              onUpdateMealType={(meal, mealType) => updateEntry({ ...meal, mealType })}
              onToggleSaveFood={toggleSaveFood}
              onOpenPhotoAnalysis={() => setActiveModal('photo')}
            />
          )}

          {activeTab === 'progress' && (
            <ProgressView
              profile={state.profile}
              entries={state.entries}
              weightHistory={state.weightHistory}
              unitSystem={state.settings.unitSystem}
              language={state.settings.language}
              onOpenAddWeight={() => setActiveModal('addWeight')}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              state={state}
              userEmail={userEmail}
              syncError={syncError}
              onSignOut={async () => {
                if (supabase) await supabase.auth.signOut();
                setAuthStep('welcome');
              }}
              onDeleteAccount={
                userId
                  ? async () => {
                      await deleteUserAccountAndData(userId);
                      resetAllData();
                      setAuthStep('welcome');
                    }
                  : undefined
              }
              onUpdateProfile={updateProfile}
              onUpdateGoals={updateGoals}
              onRecalcGoals={recalculateGoalsFromProfile}
              onUpdateSettings={updateSettings}
              onRemoveWeightEntry={removeWeightEntry}
              onResetAll={resetAllData}
              onOpenModal={(m) => setActiveModal(m)}
            />
          )}
        </main>

        {/* Floating Action Menu Overlay */}
        <FloatingActionMenu
          open={menuOpen}
          language={state.settings.language}
          onClose={() => setMenuOpen(false)}
          onSelect={handleSelectQuickAction}
        />

        {/* Bottom Navigation Bar + Floating + Button */}
        <nav className="absolute bottom-0 inset-x-0 z-40 bg-white/90 dark:bg-[#14171D]/90 backdrop-blur-md border-t border-neutral-200/80 dark:border-neutral-800 px-3 pt-2 safe-bottom flex items-center">
          <div className="flex-1 grid grid-cols-3 pr-16">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setActiveTab('home');
              }}
              className={`flex flex-col items-center gap-1 py-1 transition ${
                activeTab === 'home'
                  ? 'text-neutral-900 dark:text-white'
                  : 'text-neutral-400 hover:text-neutral-600'
              }`}
            >
              <Home className={`w-6 h-6 ${activeTab === 'home' ? 'stroke-[2.5]' : ''}`} />
              <span className="text-xs font-bold">{tr.home}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setActiveTab('progress');
              }}
              className={`flex flex-col items-center gap-1 py-1 transition ${
                activeTab === 'progress'
                  ? 'text-neutral-900 dark:text-white'
                  : 'text-neutral-400 hover:text-neutral-600'
              }`}
            >
              <BarChart3 className={`w-6 h-6 ${activeTab === 'progress' ? 'stroke-[2.5]' : ''}`} />
              <span className="text-xs font-bold">{tr.progress}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setActiveTab('settings');
              }}
              className={`flex flex-col items-center gap-1 py-1 transition ${
                activeTab === 'settings'
                  ? 'text-neutral-900 dark:text-white'
                  : 'text-neutral-400 hover:text-neutral-600'
              }`}
            >
              <Settings className={`w-6 h-6 ${activeTab === 'settings' ? 'stroke-[2.5]' : ''}`} />
              <span className="text-xs font-bold">{tr.settings}</span>
            </button>
          </div>

          {/* Floating Black Circular + Button */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="absolute right-4 -top-5 w-14 h-14 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-xl flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
            aria-label="Hızlı Ekle"
          >
            <Plus
              className={`w-8 h-8 transition-transform duration-200 ${
                menuOpen ? 'rotate-45' : ''
              }`}
            />
          </button>
        </nav>

        {/* Modals & Drawers */}
        <ActionModals
          modal={activeModal}
          state={state}
          selectedDate={selectedDate}
          editingMeal={editingMeal}
          editingExercise={editingExercise}
          onClose={() => {
            setActiveModal(null);
            setEditingMeal(null);
            setEditingExercise(null);
          }}
          onSwitchModal={setActiveModal}
          onAddEntry={addEntry}
          onUpdateEntry={updateEntry}
          onRemoveEntry={removeEntry}
          onAddWeight={addWeightEntry}
          onRemoveWeight={removeWeightEntry}
          onRemoveSavedFood={removeSavedFood}
          onAppendChat={appendChatMessages}
          onClearChat={clearChatMessages}
          onUpdateProfile={updateProfile}
          onUpdateGoals={updateGoals}
          onRecalcGoals={recalculateGoalsFromProfile}
        />

        {recoveryOpen && (
          <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-5">
            <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#161920] border border-neutral-200 dark:border-neutral-800 p-6 space-y-4 shadow-2xl">
              <h2 className="text-lg font-extrabold">
                {state.settings.language === 'tr' ? 'Yeni Şifre Belirle' : 'Set New Password'}
              </h2>
              <p className="text-xs text-neutral-500">
                {state.settings.language === 'tr'
                  ? 'Hesabın için en az 6 karakterli yeni bir şifre yaz.'
                  : 'Enter a new password (at least 6 characters).'}
              </p>
              <input
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={state.settings.language === 'tr' ? 'Yeni şifre (en az 6 karakter)' : 'New password (min 6 chars)'}
                className="w-full px-3.5 py-3 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm focus:outline-none"
              />
              {recoveryMsg && (
                <div className="text-xs font-semibold text-rose-500">{recoveryMsg}</div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRecoveryOpen(false)}
                  className="flex-1 py-3 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold"
                >
                  {state.settings.language === 'tr' ? 'İptal' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={recoveryLoading || newPassword.length < 6}
                  onClick={async () => {
                    if (!supabase) return;
                    setRecoveryLoading(true);
                    setRecoveryMsg('');
                    try {
                      const { error } = await supabase.auth.updateUser({ password: newPassword });
                      if (error) throw error;
                      setRecoveryOpen(false);
                      setNewPassword('');
                    } catch (err) {
                      setRecoveryMsg(err instanceof Error ? err.message : 'Hata');
                    } finally {
                      setRecoveryLoading(false);
                    }
                  }}
                  className="flex-1 py-3 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-bold disabled:opacity-40"
                >
                  {state.settings.language === 'tr' ? 'Kaydet' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
