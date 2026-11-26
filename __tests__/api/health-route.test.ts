/** @jest-environment node */
import { NextRequest } from 'next/server';
import { GET } from '../../src/app/api/health/route';

const mockRun = jest.fn();

jest.mock('../../src/lib/db', () => ({
  getDb: () => ({ run: mockRun }),
}));

describe('/api/health', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      TURSO_DATABASE_URL: 'libsql://example.turso.io',
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_example',
      CLERK_SECRET_KEY: 'sk_test_example',
      NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'pub_key',
      VAPID_PRIVATE_KEY: 'priv_key',
      VAPID_SUBJECT: 'mailto:test@example.com',
    };
    mockRun.mockResolvedValue({ rows: [] });
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('returns 200 when database, auth, and push are configured and reachable', async () => {
    const request = new NextRequest('http://localhost:3000/api/health');
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.services.database.ok).toBe(true);
    expect(body.services.auth.ok).toBe(true);
    expect(body.services.push.ok).toBe(true);
  });

  it('returns 503 when database check fails', async () => {
    mockRun.mockRejectedValueOnce(new Error('DB unreachable'));

    const request = new NextRequest('http://localhost:3000/api/health');
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.ok).toBe(false);
    expect(body.services.database.ok).toBe(false);
    expect(body.services.database.error).toBe('DB unreachable');
  });

  it('verifies live Clerk API when deep=1', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 200 });
    global.fetch = fetchMock as unknown as typeof fetch;

    const request = new NextRequest('http://localhost:3000/api/health?deep=1');
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.clerk.com/v1/users/count',
      expect.objectContaining({
        headers: { Authorization: 'Bearer sk_test_example' },
      })
    );
    expect(body.services.auth.ok).toBe(true);
  });
});
