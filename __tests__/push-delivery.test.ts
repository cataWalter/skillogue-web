const mockSetVapidDetails = jest.fn();
const mockSendNotification = jest.fn();

jest.mock('web-push', () => ({
  __esModule: true,
  default: {
    setVapidDetails: (...args: unknown[]) => mockSetVapidDetails(...args),
    sendNotification: (...args: unknown[]) => mockSendNotification(...args),
  },
}));

describe('push delivery helper', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    delete process.env.NEXT_PUBLIC_VAPID_KEY;
    delete process.env.VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
    delete process.env.VAPID_SUBJECT;
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('reports missing VAPID configuration and skips delivery when not configured', async () => {
    const { getPushConfigurationStatus, sendPushNotificationToSubscriptions } = await import(
      '../src/lib/server/push-delivery'
    );

    const status = getPushConfigurationStatus();
    const result = await sendPushNotificationToSubscriptions(
      [{ endpoint: 'https://push.example.dev/subscription', p256dh: 'key', auth: 'secret' }],
      { title: 'Hello' }
    );

    expect(status.deliveryConfigured).toBe(false);
    expect(status.missingKeys).toEqual(['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY']);
    expect(result).toEqual({ delivered: 0, invalidEndpoints: [], skipped: 1 });
    expect(mockSetVapidDetails).not.toHaveBeenCalled();
    expect(mockSendNotification).not.toHaveBeenCalled();
  });

  it('delivers pushes and returns invalid endpoints for expired subscriptions', async () => {
    process.env.VAPID_PUBLIC_KEY = 'public-key';
    process.env.VAPID_PRIVATE_KEY = 'private-key';
    process.env.VAPID_SUBJECT = 'mailto:test@example.com';

    mockSendNotification
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce({ statusCode: 410 });

    const { sendPushNotificationToSubscriptions } = await import('../src/lib/server/push-delivery');
    const result = await sendPushNotificationToSubscriptions(
      [
        { endpoint: 'https://push.example.dev/1', p256dh: 'key-1', auth: 'auth-1' },
        { endpoint: 'https://push.example.dev/2', p256dh: 'key-2', auth: 'auth-2' },
      ],
      { title: 'New message', body: 'Hi there', url: '/messages' }
    );

    expect(mockSetVapidDetails).toHaveBeenCalledWith(
      'mailto:test@example.com',
      'public-key',
      'private-key'
    );
    expect(mockSendNotification).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      delivered: 1,
      invalidEndpoints: ['https://push.example.dev/2'],
      skipped: 0,
    });
  });
});