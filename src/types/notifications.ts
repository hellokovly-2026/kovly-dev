// Trois réglages, valables pour tous les Moments. Doit rester synchronisé
// avec Channel dans functions/src/notifications/plan.ts.
export const NOTIFICATION_CHANNELS = ['personal', 'group', 'reminders'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export type NotificationSettings = Record<NotificationChannel, boolean>;

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = { personal: true, group: true, reminders: true };

// unsupported : web, ou appareil sans notifications.
export type PushStatus = 'granted' | 'undetermined' | 'denied' | 'unsupported';
