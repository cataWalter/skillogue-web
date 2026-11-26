import { NextRequest, NextResponse } from 'next/server';
import { AppDataService } from '@/lib/server/app-data-service';
import { getCurrentUserFromRequest } from '@/lib/server/current-user';

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getCurrentUserFromRequest(request);

    if (!currentUser) {
      return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
    }

    const targetId = request.nextUrl.searchParams.get('targetId')?.trim() ?? '';

    if (!targetId) {
      return NextResponse.json({ error: 'Target user is required.' }, { status: 400 });
    }

    const service = new AppDataService(currentUser.id);
    const [blockedResult, blockedByResult, savedResult] = await Promise.all([
      service.isBlocked(targetId),
      service.isBlockedBy(targetId),
      service.isSaved(targetId),
    ]);

    return NextResponse.json({
      isBlocked: !!blockedResult.data,
      isBlockedBy: !!blockedByResult.data,
      isSaved: !!savedResult.data,
    });
  } catch (error) {
    console.error('Error fetching social status:', error);
    return NextResponse.json({ error: 'Failed to fetch social status.' }, { status: 500 });
  }
}