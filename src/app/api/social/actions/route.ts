import { NextRequest, NextResponse } from 'next/server';
import { AppDataService } from '@/lib/server/app-data-service';
import { getCurrentUserFromRequest } from '@/lib/server/current-user';

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUserFromRequest(request);

    if (!currentUser) {
      return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
    }

    const payload = await request.json();
    const action = typeof payload?.action === 'string' ? payload.action : '';
    const targetId = typeof payload?.targetId === 'string' ? payload.targetId.trim() : '';

    if (!targetId) {
      return NextResponse.json({ error: 'Target user is required.' }, { status: 400 });
    }

    const service = new AppDataService(currentUser.id);

    switch (action) {
      case 'block':
        await service.blockUser(targetId);
        return NextResponse.json({ success: true });
      case 'unblock':
        await service.unblockUser(targetId);
        return NextResponse.json({ success: true });
      case 'save':
        await service.saveProfileToFavorites(targetId);
        return NextResponse.json({ success: true });
      case 'unsave':
        await service.unsaveProfile(targetId);
        return NextResponse.json({ success: true });
      default:
        return NextResponse.json({ error: 'Unsupported social action.' }, { status: 400 });
    }
  } catch (error) {
    console.error('Error performing social action:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to perform social action.' },
      { status: 500 }
    );
  }
}