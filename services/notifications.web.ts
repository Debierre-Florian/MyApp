import type { Perissable } from './fraicheur';

export const NOTIFICATIONS_DISPONIBLES = false;
export async function getNotificationsEnabled(): Promise<boolean> {
  return false;
}
export async function setNotificationsEnabled(_enabled: boolean): Promise<void> {}
export async function cancelReminders(): Promise<void> {}
export async function syncReminders(_ingredients: Perissable[]): Promise<void> {}
