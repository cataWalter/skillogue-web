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
    const recent = request.nextUrl.searchParams.get('recent') === '1';

    if (recent) {
      const rawLimit = Number(request.nextUrl.searchParams.get('limit') ?? 5);
      const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 5;
      const result = await service.getRecentConversations(currentUser.id);

      return NextResponse.json((result.data ?? []).slice(0, limit));
    }

    const result = await service.getConversations(currentUser.id);

    return NextResponse.json(result.data ?? []);
  } catch (error) {
    console.error('Error fetching conversations:', error);
    return NextResponse.json({ error: 'Failed to fetch conversations.' }, { status: 500 });
  }
}