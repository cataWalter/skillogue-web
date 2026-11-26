import { NextRequest, NextResponse } from 'next/server';
import { AppDataService } from '@/lib/server/app-data-service';
import { getCurrentUserFromRequest } from '@/lib/server/current-user';

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUserFromRequest(request);
    const payload = await request.json();
    const service = new AppDataService(currentUser?.id ?? null);
    const result = await service.searchProfiles({
      ...(payload ?? {}),
      p_current_user_id: payload?.p_current_user_id ?? currentUser?.id ?? null,
    });

    return NextResponse.json(result.data ?? []);
  } catch (error) {
    console.error('Error searching profiles:', error);
    return NextResponse.json({ error: 'Failed to search profiles.' }, { status: 500 });
  }
}