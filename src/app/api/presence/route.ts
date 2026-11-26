import { NextRequest, NextResponse } from 'next/server';
import { AppDataService } from '@/lib/server/app-data-service';
import { getCurrentUserFromRequest } from '@/lib/server/current-user';

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getCurrentUserFromRequest(request);

    if (!currentUser) {
      return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
    }

    const service = new AppDataService(currentUser.id);
    const result = await service.getOnlineUsers();

    return NextResponse.json(result.data ?? []);
  } catch (error) {
    console.error('Error fetching online users:', error);
    return NextResponse.json({ error: 'Failed to fetch online users.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUserFromRequest(request);

    if (!currentUser) {
      return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
    }

    const payload = await request.json();
    const service = new AppDataService(currentUser.id);
    const result = await service.trackPresence(payload?.onlineAt);

    return NextResponse.json(result.data);
  } catch (error) {
    console.error('Error tracking presence:', error);
    return NextResponse.json({ error: 'Failed to track presence.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const currentUser = await getCurrentUserFromRequest(request);

    if (!currentUser) {
      return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
    }

    const service = new AppDataService(currentUser.id);
  await service.clearPresence();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error clearing presence:', error);
    return NextResponse.json({ error: 'Failed to clear presence.' }, { status: 500 });
  }
}