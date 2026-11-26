import { NextRequest, NextResponse } from 'next/server';
import { AppDataService } from '@/lib/server/app-data-service';
import { getCurrentUserFromRequest } from '@/lib/server/current-user';

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getCurrentUserFromRequest(request);

    if (!currentUser) {
      return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
    }

    const rawLimit = Number(request.nextUrl.searchParams.get('limit') ?? 5);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 5;
    const service = new AppDataService(currentUser.id);
    const result = await service.getSuggestedProfiles(currentUser.id, limit);

    return NextResponse.json(result.data ?? []);
  } catch (error) {
    console.error('Error fetching suggested profiles:', error);
    return NextResponse.json({ error: 'Failed to fetch suggested profiles.' }, { status: 500 });
  }
}