import { NextRequest, NextResponse } from 'next/server';
import { AppDataService } from '@/lib/server/app-data-service';

export async function GET(request: NextRequest) {
  const service = new AppDataService();
  const cacheHeaders = {
    'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
  };

  const distinct = request.nextUrl.searchParams.get('distinct');

  if (distinct === 'countries') {
    const result = await service.getDistinctCountries();
    return NextResponse.json(result.data, { headers: cacheHeaders });
  }

  if (distinct === 'regions') {
    const result = await service.getDistinctRegions(
      request.nextUrl.searchParams.get('country') ?? undefined
    );
    return NextResponse.json(result.data, { headers: cacheHeaders });
  }

  if (distinct === 'cities') {
    const result = await service.getDistinctCities(
      request.nextUrl.searchParams.get('country') ?? undefined,
      request.nextUrl.searchParams.get('region') ?? undefined
    );
    return NextResponse.json(result.data, { headers: cacheHeaders });
  }

  const locations = await service.listLocations();

  return NextResponse.json(locations, { headers: cacheHeaders });
}
