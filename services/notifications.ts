import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { daysUntilExpiry, getUrgent, type Perissable } from './fraicheur';

const NOTIFICATIONS_ENABLED_KEY = '@frigo_notifications_enabled';
const PREFIXE_ID = 'frigo-rappel-';
const ANCIENS_IDS = ['frigo-daily-expiring', 'frigo-daily-promos'];
const HEURE = 18;
const JOURS_PREVUS = 7;

/** Les rappels programmés n'existent pas dans un navigateur (voir notifications.web.ts). */
export const NOTIFICATIONS_DISPONIBLES = true;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function requestPermission(): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  if (status === 'granted') return true;
  return (await Notifications.requestPermissionsAsync()).status === 'granted';
}

export async function getNotificationsEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(NOTIFICATIONS_ENABLED_KEY).catch(() => null)) !== 'false';
}

export async function setNotificationsEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(NOTIFICATIONS_ENABLED_KEY, String(enabled));
}

export interface Rappel {
  date: Date;
  body: string;
}

/** Un rappel par jour sur la semaine, avec le bon contenu même si l'app n'est pas rouverte. */
export function preparerRappels(ingredients: Perissable[], now = new Date()): Rappel[] {
  const rappels: Rappel[] = [];
  for (let j = 0; j < JOURS_PREVUS; j++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + j, HEURE);
    if (date <= now) continue;
    // Un produit expiré depuis plus de 2 jours n'est plus rappelé.
    const urgents = getUrgent(ingredients, date).filter(
      (i) => !i.expiresAt || daysUntilExpiry(i.expiresAt, date) >= -2
    );
    if (!urgents.length) continue;
    const noms = urgents.slice(0, 3).map((i) => i.name).join(', ');
    const reste = urgents.length - 3;
    rappels.push({
      date,
      body: `À utiliser vite : ${noms}${reste > 0 ? ` et ${reste} autre${reste > 1 ? 's' : ''}` : ''}.`,
    });
  }
  return rappels;
}

export async function cancelReminders(): Promise<void> {
  const ids = Array.from({ length: JOURS_PREVUS }, (_, j) => PREFIXE_ID + j).concat(ANCIENS_IDS);
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
}

let file: Promise<void> = Promise.resolve();

/** Remplace les rappels programmés par ceux qui correspondent au frigo actuel. */
export function syncReminders(ingredients: Perissable[]): Promise<void> {
  file = file
    .then(async () => {
      await cancelReminders();
      const rappels = preparerRappels(ingredients);
      // La permission n'est demandée que lorsqu'il y a vraiment quelque chose à rappeler.
      if (!rappels.length || !(await getNotificationsEnabled()) || !(await requestPermission())) return;
      await Promise.all(
        rappels.map(({ date, body }, i) =>
          Notifications.scheduleNotificationAsync({
            identifier: PREFIXE_ID + i,
            content: { title: 'FrigoAI 🥦', body },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
          })
        )
      );
    })
    .catch((e) => console.warn('Rappels non programmés', e));
  return file;
}
