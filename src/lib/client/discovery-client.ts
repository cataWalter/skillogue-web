'use client';

import { fetchClientResult, jsonRequest, type ClientResult } from '@/lib/client/http-client';

export type DiscoverySearchParams = {
  p_query?: string | null;
  p_location?: string | null;
  p_min_age?: number | null;
  p_max_age?: number | null;
  p_language?: string | null;
  p_gender?: string | null;
  p_passion_ids?: number[] | null;
  p_limit?: number | null;
  p_offset?: number | null;
  p_current_user_id?: string | null;
};

export const searchProfiles = async <T>(
  payload: DiscoverySearchParams
): Promise<ClientResult<T>> => {
  return fetchClientResult<T>('/api/discovery/search', jsonRequest('POST', payload));
};

export const getSuggestedProfiles = async <T>(limit = 5): Promise<ClientResult<T>> => {
  const params = new URLSearchParams();
  if (Number.isFinite(limit) && limit > 0) {
    params.set('limit', String(limit));
  }
  const query = params.toString();
  return fetchClientResult<T>(`/api/discovery/suggestions${query ? `?${query}` : ''}`);
};