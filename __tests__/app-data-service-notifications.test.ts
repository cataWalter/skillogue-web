let mockDbResponses: unknown[] = [];
const scheduleResponse = (...values: unknown[]) => {
  mockDbResponses.push(...values);
};

type MockChain = object;

const makeChain = (): MockChain => {
  const chain: MockChain = new Proxy(
    {},
    {
      get: (_target, prop: string) => {
        if (prop === 'then') {
          const value = mockDbResponses.shift() ?? [];
          return (resolve: (v: unknown) => unknown) => Promise.resolve(value).then(resolve);
        }

        if (prop === 'catch' || prop === 'finally') {
          return () => chain;
        }

        return () => chain;
      },
    }
  );

  return chain;
};

const mockDb = {
  select: () => makeChain(),
  insert: () => makeChain(),
  update: () => makeChain(),
  delete: () => makeChain(),
};

jest.mock('../src/lib/db', () => ({
  getDb: () => mockDb,
}));

jest.mock('../src/lib/db/schema', () => ({
  profiles: { id: 'profiles.id', first_name: 'profiles.first_name', last_name: 'profiles.last_name' },
  locations: { id: 'locations.id' },
  passions: { id: 'passions.id', name: 'passions.name' },
  languages: { id: 'languages.id', name: 'languages.name' },
  profilePassions: { profile_id: 'profilePassions.profile_id', passion_id: 'profilePassions.passion_id' },
  profileLanguages: { profile_id: 'profileLanguages.profile_id', language_id: 'profileLanguages.language_id' },
  favorites: { id: 'favorites.id', user_id: 'favorites.user_id', favorite_id: 'favorites.favorite_id' },
  blockedUsers: { blocker_id: 'blockedUsers.blocker_id', blocked_id: 'blockedUsers.blocked_id' },
  messages: {
    id: 'messages.id',
    sender_id: 'messages.sender_id',
    receiver_id: 'messages.receiver_id',
    content: 'messages.content',
    created_at: 'messages.created_at',
  },
  userPresence: { id: 'userPresence.id', user_id: 'userPresence.user_id', online_at: 'userPresence.online_at' },
  savedSearches: { id: 'savedSearches.id', user_id: 'savedSearches.user_id', created_at: 'savedSearches.created_at' },
  notifications: {
    id: 'notifications.id',
    receiver_id: 'notifications.receiver_id',
    actor_id: 'notifications.actor_id',
    type: 'notifications.type',
    title: 'notifications.title',
    body: 'notifications.body',
    url: 'notifications.url',
    read: 'notifications.read',
    created_at: 'notifications.created_at',
  },
  reports: { id: 'reports.id', reporter_id: 'reports.reporter_id', reported_id: 'reports.reported_id' },
  verificationRequests: { id: 'verificationRequests.id', user_id: 'verificationRequests.user_id' },
  pushSubscriptions: {
    id: 'pushSubscriptions.id',
    user_id: 'pushSubscriptions.user_id',
    endpoint: 'pushSubscriptions.endpoint',
    p256dh: 'pushSubscriptions.p256dh',
    auth: 'pushSubscriptions.auth',
  },
  adminSettings: { id: 'adminSettings.id' },
  contactRequests: { id: 'contactRequests.id' },
}));

jest.mock('../src/lib/static-master-data', () => ({
  __esModule: true,
  default: { languages: [], passions: [], locations: [] },
}));

jest.mock('../src/lib/admin-dashboard', () => ({
  DEFAULT_ADMIN_SYSTEM_CONTROLS: {
    maintenanceBannerText: '',
    moderationHold: false,
    followUpUserIds: [],
    updatedAt: null,
  },
}));

jest.mock('../src/lib/profile-age', () => ({
  calculateProfileAge: jest.fn(() => 30),
  normalizeBirthDate: jest.fn((value: unknown) => value),
}));

jest.mock('../src/lib/server/push-delivery', () => ({
  sendPushNotificationToSubscriptions: jest.fn().mockResolvedValue({
    delivered: 0,
    invalidEndpoints: [],
    skipped: 0,
  }),
}));

import { AppDataService } from '../src/lib/server/app-data-service';

describe('AppDataService notifications', () => {
  beforeEach(() => {
    mockDbResponses = [];
    jest.clearAllMocks();
  });

  it('dedupes recent profile visit notifications into one refreshed unread record', async () => {
    const existingNotification = {
      id: 'notif-1',
      receiver_id: 'user-2',
      actor_id: 'user-1',
      type: 'profile_visit',
      title: 'Profile Visit',
      body: 'Someone viewed your profile.',
      url: '/user/user-1',
      read: true,
      created_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    };

    scheduleResponse([existingNotification]);

    const insertSpy = jest.spyOn(mockDb, 'insert');
    const updateSpy = jest.spyOn(mockDb, 'update');
    const service = new AppDataService('user-1');

    const result = await service.publishNotification({
      receiverId: 'user-2',
      actorId: 'user-1',
      type: 'profile_visit',
      title: 'Profile Visit',
      body: 'Someone viewed your profile.',
      url: '/user/user-1',
    });

    expect(result.error).toBeNull();
    expect(result.data).toEqual(
      expect.objectContaining({
        id: 'notif-1',
        receiver_id: 'user-2',
        actor_id: 'user-1',
        type: 'profile_visit',
        read: false,
      })
    );
    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(insertSpy).not.toHaveBeenCalled();
  });

  it('creates a new message notification outside dedupe rules', async () => {
    scheduleResponse([{ endpoint: 'https://push.example.dev/subscription', p256dh: 'key', auth: 'secret' }]);

    const insertSpy = jest.spyOn(mockDb, 'insert');
    const service = new AppDataService('user-1');

    const result = await service.publishNotification({
      receiverId: 'user-2',
      actorId: 'user-1',
      type: 'new_message',
      title: 'New Message',
      body: 'Hello there',
      url: '/messages?conversation=user-1',
    });

    expect(result.error).toBeNull();
    expect(result.data).toEqual(
      expect.objectContaining({
        receiver_id: 'user-2',
        actor_id: 'user-1',
        type: 'new_message',
        title: 'New Message',
      })
    );
    expect(insertSpy).toHaveBeenCalled();
  });
});