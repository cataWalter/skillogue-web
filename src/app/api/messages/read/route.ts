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
    const senderId = typeof payload?.senderId === 'string' ? payload.senderId.trim() : '';
    const receiverId =
      typeof payload?.receiverId === 'string' && payload.receiverId.trim().length > 0
        ? payload.receiverId.trim()
        : currentUser.id;

    if (!senderId) {
      return NextResponse.json({ error: 'Sender ID is required.' }, { status: 400 });
    }

    const service = new AppDataService(currentUser.id);
  await service.markMessagesAsRead(senderId, receiverId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error marking messages as read:', error);
    return NextResponse.json({ error: 'Failed to mark messages as read.' }, { status: 500 });
  }
}