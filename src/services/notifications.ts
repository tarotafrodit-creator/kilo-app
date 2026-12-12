import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Language } from '../types';

const DAILY_MEAL_REMINDER_ID = 2100;

/**
 * Requests notification permission on native Android/iOS and schedules
 * a daily 21:00 local reminder to log meals.
 */
export async function scheduleDailyMealReminder(language: Language): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') {
      perm = await LocalNotifications.requestPermissions();
    }
    if (perm.display !== 'granted') return;

    await LocalNotifications.cancel({
      notifications: [{ id: DAILY_MEAL_REMINDER_ID }],
    }).catch(() => undefined);

    const isTr = language === 'tr';
    await LocalNotifications.schedule({
      notifications: [
        {
          id: DAILY_MEAL_REMINDER_ID,
          title: 'KiloVer',
          body: isTr
            ? 'Öğünlerini girmeyi unutma! Bugünkü kalorini 10 saniyede kaydet.'
            : "Don't forget to log your meals! Track today's calories in 10 seconds.",
          schedule: {
            on: { hour: 21, minute: 0 },
            allowWhileIdle: true,
          },
        },
      ],
    });
  } catch {
    // Non-fatal on unsupported devices
  }
}
