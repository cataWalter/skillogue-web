'use client';

import { fetchClientResult } from '@/lib/client/http-client';

/** Returns distinct countries that have at least one location record. */
export const getCountries = async (): Promise<string[]> => {
    const { data } = await fetchClientResult<Array<{ country: string }>>('/api/locations?distinct=countries', {
        cache: 'default',
    });
    return (data as Array<{ country: string }> | null)?.map((c) => c.country) ?? [];
};

/** Returns distinct regions for a given country. */
export const getRegions = async (country: string): Promise<string[]> => {
    const params = new URLSearchParams({ distinct: 'regions', country });
    const { data } = await fetchClientResult<Array<{ region: string }>>(`/api/locations?${params.toString()}`, {
        cache: 'default',
    });
    return (data as Array<{ region: string }> | null)?.map((r) => r.region).filter(Boolean) ?? [];
};

/** Returns distinct cities for a given country and optional region. */
export const getCities = async (country: string, region?: string | null): Promise<string[]> => {
    const params = new URLSearchParams({ distinct: 'cities', country });
    if (region) {
        params.set('region', region);
    }
    const { data } = await fetchClientResult<Array<{ city: string }>>(`/api/locations?${params.toString()}`, {
        cache: 'default',
    });
    return (data as Array<{ city: string }> | null)?.map((c) => c.city) ?? [];
};
