'use client';

import { appClient } from '@/lib/appClient';
import { fetchClientResult } from '@/lib/client/http-client';

export type ReferenceItem = { id: string; name: string };

type ProfilePayload = { passions?: string[]; languages?: string[] };
const profileInflight = new Map<string, ReturnType<typeof fetchClientResult<ProfilePayload>>>();

const fetchProfileSummary = (profileId: string) => {
    const existing = profileInflight.get(profileId);
    if (existing) return existing;

    const promise = fetchClientResult<ProfilePayload>(`/api/profile/${encodeURIComponent(profileId)}`).finally(() => {
        profileInflight.delete(profileId);
    });
    profileInflight.set(profileId, promise);
    return promise;
};

/** Returns the passion names for a given profile. */
export const getProfilePassions = async (profileId: string): Promise<string[]> => {
    const { data, error } = await fetchProfileSummary(profileId);
    if (error) return [];
    return data?.passions ?? [];
};

/** Returns the language names for a given profile. */
export const getProfileLanguages = async (profileId: string): Promise<string[]> => {
    const { data, error } = await fetchProfileSummary(profileId);
    if (error) return [];
    return data?.languages ?? [];
};

/** Returns all passions available in the platform. */
export const getAllPassions = async (): Promise<ReferenceItem[]> => {
    const { data } = await appClient.from('passions').select('id, name');
    return (data as ReferenceItem[] | null) ?? [];
};

/** Returns all languages available in the platform. */
export const getAllLanguages = async (): Promise<ReferenceItem[]> => {
    const { data } = await appClient.from('languages').select('id, name');
    return (data as ReferenceItem[] | null) ?? [];
};
