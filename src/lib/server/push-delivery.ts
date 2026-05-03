import webPush, { type PushSubscription as WebPushSubscription } from 'web-push';

type StoredPushSubscription = {
  endpoint: string;
  p256dh: string | null;
  auth: string | null;
};

type PushPayload = {
  title: string;
  body?: string;
  url?: string;
};

type PushDeliveryResult = {
  delivered: number;
  invalidEndpoints: string[];
  skipped: number;
};

type PushConfigurationStatus = {
  publicKey: string | null;
  deliveryConfigured: boolean;
  subject: string;
  missingKeys: string[];
};

const DEFAULT_APP_URL = 'http://localhost:3000';

let vapidConfigurationKey: string | null = null;
let missingConfigurationWarningKey: string | null = null;

export const getPushConfigurationStatus = (): PushConfigurationStatus => {
  const publicKey =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ??
    process.env.NEXT_PUBLIC_VAPID_KEY ??
    process.env.VAPID_PUBLIC_KEY ??
    null;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject =
    process.env.VAPID_SUBJECT ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.APP_URL ??
    DEFAULT_APP_URL;
  const missingKeys: string[] = [];

  if (!publicKey) {
    missingKeys.push('VAPID_PUBLIC_KEY');
  }

  if (!privateKey) {
    missingKeys.push('VAPID_PRIVATE_KEY');
  }

  return {
    publicKey,
    deliveryConfigured: Boolean(publicKey && privateKey),
    subject,
    missingKeys,
  };
};

const getVapidConfig = () => {
  const { publicKey, deliveryConfigured, subject } = getPushConfigurationStatus();
  const privateKey = process.env.VAPID_PRIVATE_KEY;

  if (!deliveryConfigured || !publicKey || !privateKey) {
    return null;
  }

  return { publicKey, privateKey, subject };
};

const ensureVapidConfiguration = () => {
  const config = getVapidConfig();

  if (!config) {
    const status = getPushConfigurationStatus();
    const warningKey = status.missingKeys.join(',');

    if (process.env.NODE_ENV !== 'test' && missingConfigurationWarningKey !== warningKey) {
      console.warn(
        `Web push delivery disabled: missing ${status.missingKeys.join(', ')}. ` +
          'Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY before enabling push notifications in production.'
      );
      missingConfigurationWarningKey = warningKey;
    }

    return null;
  }

  const nextConfigurationKey = `${config.subject}:${config.publicKey}:${config.privateKey}`;

  if (vapidConfigurationKey !== nextConfigurationKey) {
    webPush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
    vapidConfigurationKey = nextConfigurationKey;
  }

  return config;
};

const isExpiredSubscriptionError = (error: unknown) => {
  return (
    typeof error === 'object' &&
    error !== null &&
    'statusCode' in error &&
    (((error as { statusCode?: unknown }).statusCode === 404) ||
      ((error as { statusCode?: unknown }).statusCode === 410))
  );
};

export const sendPushNotificationToSubscriptions = async (
  subscriptions: StoredPushSubscription[],
  payload: PushPayload
): Promise<PushDeliveryResult> => {
  if (subscriptions.length === 0) {
    return {
      delivered: 0,
      invalidEndpoints: [],
      skipped: 0,
    };
  }

  const config = ensureVapidConfiguration();

  if (!config) {
    return {
      delivered: 0,
      invalidEndpoints: [],
      skipped: subscriptions.length,
    };
  }

  const invalidEndpoints: string[] = [];
  let delivered = 0;
  let skipped = 0;

  for (const subscription of subscriptions) {
    if (!subscription.p256dh || !subscription.auth) {
      skipped += 1;
      continue;
    }

    const pushSubscription: WebPushSubscription = {
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subscription.p256dh,
        auth: subscription.auth,
      },
    };

    try {
      await webPush.sendNotification(
        pushSubscription,
        JSON.stringify({
          title: payload.title,
          body: payload.body ?? payload.title,
          url: payload.url ?? '/notifications',
        })
      );
      delivered += 1;
    } catch (error) {
      if (isExpiredSubscriptionError(error)) {
        invalidEndpoints.push(subscription.endpoint);
        continue;
      }

      console.error('Failed to deliver web push notification:', error);
    }
  }

  return {
    delivered,
    invalidEndpoints,
    skipped,
  };
};