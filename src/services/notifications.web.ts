import type { PushStatus } from '../types/notifications';

// Aperçu web : pas de notifications (voir notifications.ts).
export async function getPushStatus(): Promise<PushStatus> {
  return 'unsupported';
}

export async function requestPush(): Promise<PushStatus> {
  return 'unsupported';
}

export async function getPushToken(): Promise<string | null> {
  return null;
}

export function useTappedNotification(): Record<string, unknown> | null {
  return null;
}

export function clearTappedNotification(): void {}
