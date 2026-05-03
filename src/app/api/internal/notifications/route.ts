import { NextRequest, NextResponse } from 'next/server';
import { AppDataService } from '@/lib/server/app-data-service';
import { getCurrentUserFromRequest } from '@/lib/server/current-user';

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUserFromRequest(request);

    if (!currentUser) {
      return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
    }

    const payload = (await request.json()) as {
      receiverId?: string;
      type?: string;
      title?: string;
      body?: string;
      url?: string;
    };

    const receiverId = typeof payload.receiverId === 'string' ? payload.receiverId.trim() : '';
    const title = typeof payload.title === 'string' ? payload.title.trim() : '';

    if (!receiverId) {
      return NextResponse.json({ error: 'Notification receiver is required.' }, { status: 400 });
    }

    if (!title) {
      return NextResponse.json({ error: 'Notification title is required.' }, { status: 400 });
    }

    const service = new AppDataService(currentUser.id);
    const result = await service.publishNotification({
      receiverId,
      actorId: currentUser.id,
      type: typeof payload.type === 'string' ? payload.type : 'new_message',
      title,
      body: typeof payload.body === 'string' ? payload.body : undefined,
      url: typeof payload.url === 'string' ? payload.url : undefined,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error.message }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}