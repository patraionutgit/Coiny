import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { parseTime } from '@/domain/time';
import { t } from '@/i18n';

const CHANNEL = 'daily-reminder';

// Show the reminder even if Coiny is open when it fires.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Asks for the notification permission (Android 13+). Returns whether it was granted. */
export async function allowNotifications(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/**
 * Replaces the daily "Memento" with one at `time` ("21:00"), or removes it when null.
 * Safe to call on every app start.
 */
let queue: Promise<void> = Promise.resolve();

export function scheduleDailyReminder(time: string | null): Promise<void> {
  // One change at a time, so two quick calls cannot leave two reminders scheduled.
  queue = queue.catch(() => undefined).then(() => replaceReminder(time));
  return queue;
}

async function replaceReminder(time: string | null): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const parsed = time ? parseTime(time) : null;
  if (!parsed) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: t('reminder.channel'),
      // eslint-disable-next-line import/namespace -- re-exported enum the lint resolver cannot follow
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  await Notifications.scheduleNotificationAsync({
    content: { title: t('reminder.title'), body: t('reminder.body') },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: parsed.hour,
      minute: parsed.minute,
      channelId: CHANNEL,
    },
  });
}
