import type { NextRequest } from 'next/server';

export {};

const mockGetCurrentUserFromRequest = jest.fn();
const mockPublishNotification = jest.fn();

jest.mock('../../src/lib/server/current-user', () => ({
  getCurrentUserFromRequest: (...args: unknown[]) => mockGetCurrentUserFromRequest(...args),
}));

jest.mock('../../src/lib/server/app-data-service', () => ({
  AppDataService: jest.fn().mockImplementation(() => ({
    publishNotification: (...args: unknown[]) => mockPublishNotification(...args),
  })),
}));

jest.mock('next/server', () => ({
  NextRequest: class NextRequest {},
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      json: async () => body,
    }),
  },
}));

describe('/api/internal/notifications route', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let routeHandlers: any;

  const createRequest = (body?: unknown) => ({
    json: jest.fn().mockResolvedValue(body),
  });

  beforeAll(async () => {
    routeHandlers = await import('../../src/app/api/internal/notifications/route');
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetCurrentUserFromRequest.mockResolvedValue({ id: 'user-1', email: 'user@example.com' });
    mockPublishNotification.mockResolvedValue({
      data: { id: 'notification-1' },
      error: null,
    });
  });

  it('returns 401 when the request is not authenticated', async () => {
    mockGetCurrentUserFromRequest.mockResolvedValueOnce(null);

    const response = await routeHandlers.POST(createRequest({}) as unknown as NextRequest);

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: 'Not authenticated.' });
  });

  it('validates required receiver and title fields', async () => {
    const missingReceiver = await routeHandlers.POST(
      createRequest({ title: 'Hello' }) as unknown as NextRequest
    );

    expect(missingReceiver.status).toBe(400);
    await expect(missingReceiver.json()).resolves.toEqual({
      error: 'Notification receiver is required.',
    });

    const missingTitle = await routeHandlers.POST(
      createRequest({ receiverId: 'user-2', title: '   ' }) as unknown as NextRequest
    );

    expect(missingTitle.status).toBe(400);
    await expect(missingTitle.json()).resolves.toEqual({
      error: 'Notification title is required.',
    });
  });

  it('publishes trimmed notifications for the authenticated user', async () => {
    const response = await routeHandlers.POST(
      createRequest({
        receiverId: ' user-2 ',
        type: 'admin_notice',
        title: '  Maintenance update  ',
        body: '  We are deploying tonight.  ',
        url: ' /status ',
      }) as unknown as NextRequest
    );

    expect(mockPublishNotification).toHaveBeenCalledWith({
      receiverId: 'user-2',
      actorId: 'user-1',
      type: 'admin_notice',
      title: 'Maintenance update',
      body: '  We are deploying tonight.  ',
      url: ' /status ',
    });
    expect(response.status).toBe(200);
  });

  it('returns service validation failures as 400 responses', async () => {
    mockPublishNotification.mockResolvedValueOnce({
      data: null,
      error: { message: 'Notification type is not allowed.' },
    });

    const response = await routeHandlers.POST(
      createRequest({ receiverId: 'user-2', title: 'Blocked' }) as unknown as NextRequest
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: 'Notification type is not allowed.',
    });
  });
});