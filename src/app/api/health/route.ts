import { NextRequest, NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { getPushConfigurationStatus } from '@/lib/server/push-delivery';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ServiceStatus = {
  ok: boolean;
  configured: boolean;
  latencyMs?: number;
  error?: string;
};

const checkDatabase = async (): Promise<ServiceStatus> => {
  const configured = Boolean(process.env.TURSO_DATABASE_URL?.trim());
  if (!configured) {
    return { ok: false, configured: false, error: 'Database URL not configured' };
  }

  const startedAt = Date.now();
  try {
    const db = getDb();
    await db.run(sql`SELECT 1`);
    return { ok: true, configured: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return {
      ok: false,
      configured: true,
      latencyMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : 'Database connection failed',
    };
  }
};

const checkClerk = async (deep: boolean): Promise<ServiceStatus> => {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() ?? '';
  const secretKey = process.env.CLERK_SECRET_KEY?.trim() ?? '';
  const configured = Boolean(publishableKey && secretKey);

  if (!configured) {
    return { ok: false, configured: false, error: 'Clerk credentials not configured' };
  }

  if (!deep) {
    return { ok: true, configured: true };
  }

  const startedAt = Date.now();
  try {
    const response = await fetch('https://api.clerk.com/v1/users/count', {
      headers: { Authorization: `Bearer ${secretKey}` },
      cache: 'no-store',
    });

    if (!response.ok) {
      return {
        ok: false,
        configured: true,
        latencyMs: Date.now() - startedAt,
        error: `Clerk API responded with status ${response.status}`,
      };
    }

    return { ok: true, configured: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return {
      ok: false,
      configured: true,
      latencyMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : 'Clerk API unreachable',
    };
  }
};

export async function GET(request: NextRequest) {
  const deep = request.nextUrl.searchParams.get('deep') === '1';

  const [database, auth] = await Promise.all([
    checkDatabase(),
    checkClerk(deep),
  ]);

  const pushStatus = getPushConfigurationStatus();
  const push: ServiceStatus = {
    ok: pushStatus.deliveryConfigured,
    configured: pushStatus.deliveryConfigured,
    ...(pushStatus.missingKeys.length > 0
      ? { error: `Missing ${pushStatus.missingKeys.join(', ')}` }
      : {}),
  };

  const ok = database.ok && auth.ok;

  return NextResponse.json(
    {
      ok,
      services: {
        database,
        auth,
        push,
      },
      timestamp: new Date().toISOString(),
    },
    {
      status: ok ? 200 : 503,
      headers: { 'Cache-Control': 'no-store' },
    }
  );
}
