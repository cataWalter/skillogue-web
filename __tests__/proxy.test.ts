import { proxy as _proxy } from '../src/proxy';

type MockResponse = { kind: string; status: number; url?: string };
const proxy = _proxy as unknown as (req: unknown) => Promise<MockResponse>;

const mockAuth = jest.fn();

jest.mock('@clerk/nextjs/server', () => ({
  clerkMiddleware: (fn: (auth: unknown, req: unknown) => unknown) =>
    (req: unknown) => fn(() => mockAuth(), req),
}));

jest.mock('../src/lib/e2e-auth', () => ({
  getE2EAdminSession: jest.fn(() => null),
  getE2EUserSession: jest.fn(() => null),
}));

jest.mock('next/server', () => ({
  NextResponse: {
    redirect: (url: URL) => ({ kind: 'redirect', status: 307, url: url.toString() }),
    next: () => ({ kind: 'next', status: 200 }),
  },
}));

describe('proxy', () => {
  const createRequest = (path: string, options?: { host?: string }) => {
    const host = options?.host ?? 'skillogue.test';
    const baseUrl = 'https://' + host + path;
    return {
      nextUrl: new URL(baseUrl),
      url: baseUrl,
      headers: { get: jest.fn() },
    } as never;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: null });
  });

  it('redirects unauthenticated users away from protected routes', async () => {
    mockAuth.mockResolvedValue({ userId: null });
    const response = await proxy(createRequest('/messages?conversation=friend-1'));
    expect(response!.kind).toBe('redirect');
    const destination = new URL(response!.url!);
    expect(destination.pathname).toBe('/login');
    expect(destination.searchParams.get('redirect')).toBe('/messages?conversation=friend-1');
  });

  it('redirects authenticated users away from auth routes', async () => {
    mockAuth.mockResolvedValue({ userId: 'user-123' });
    const response = await proxy(createRequest('/login'));
    expect(response!.kind).toBe('redirect');
    expect(response!.url).toContain('/dashboard');
  });

  it('honors a safe return path for authenticated visitors to login', async () => {
    mockAuth.mockResolvedValue({ userId: 'user-123' });
    const response = await proxy(createRequest('/login?redirect=%2Fmessages%3Fconversation%3Dfriend-1'));
    expect(response!.url).toBe('https://skillogue.test/messages?conversation=friend-1');
  });

  it('ignores external and auth-page return paths', async () => {
    mockAuth.mockResolvedValue({ userId: 'user-123' });
    for (const redirect of ['//example.com', '/login']) {
      const response = await proxy(createRequest(`/login?redirect=${encodeURIComponent(redirect)}`));
      expect(response!.url).toBe('https://skillogue.test/dashboard');
    }
  });

  it('does not treat similarly named public paths as protected routes', async () => {
    const response = await proxy(createRequest('/searching'));
    expect(response!.kind).toBe('next');
  });

  it('redirects authenticated users away from the home route', async () => {
    mockAuth.mockResolvedValue({ userId: 'user-123' });
    const response = await proxy(createRequest('/'));
    expect(response!.kind).toBe('redirect');
    expect(response!.url).toContain('/dashboard');
  });

  it('allows unauthenticated access to public routes', async () => {
    mockAuth.mockResolvedValue({ userId: null });
    const response = await proxy(createRequest('/faq'));
    expect(response!.kind).toBe('next');
  });

  it('allows authenticated access to protected routes', async () => {
    mockAuth.mockResolvedValue({ userId: 'user-123' });
    const response = await proxy(createRequest('/dashboard'));
    expect(response!.kind).toBe('next');
  });
});
