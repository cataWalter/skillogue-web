'use client';

import { fetchClientResult, jsonRequest } from '@/lib/client/http-client';

type MutationResult = { error: { message: string; code?: string } | null };

export type BlockedUserRecord = {
    blocked_id: string;
    profile: {
        id: string;
        first_name: string;
        last_name: string;
        avatar_url: string | null;
    } | null;
};

const SOCIAL_STATUS_CACHE_TTL_MS = 1000;
type SocialStatusResult = Awaited<ReturnType<typeof fetchSocialStatus>>;

const socialStatusInflight = new Map<string, Promise<SocialStatusResult>>();
const socialStatusCache = new Map<string, { value: SocialStatusResult; expiresAt: number }>();

const fetchSocialStatus = async (targetId: string) => {
    return fetchClientResult<{ isBlocked: boolean; isBlockedBy: boolean; isSaved: boolean }>(
        `/api/social/status?targetId=${encodeURIComponent(targetId)}`
    );
};

const getSocialStatus = async (targetId: string) => {
    const cached = socialStatusCache.get(targetId);
    if (cached && cached.expiresAt > Date.now()) {
        return cached.value;
    }

    const inflight = socialStatusInflight.get(targetId);
    if (inflight) {
        return inflight;
    }

    const requestPromise = fetchSocialStatus(targetId).then((result) => {
        socialStatusInflight.delete(targetId);
        if (!result.error) {
            socialStatusCache.set(targetId, {
                value: result,
                expiresAt: Date.now() + SOCIAL_STATUS_CACHE_TTL_MS,
            });
        }
        return result;
    }, (err) => {
        socialStatusInflight.delete(targetId);
        throw err;
    });

    socialStatusInflight.set(targetId, requestPromise);
    return requestPromise;
};

/** Returns true if the current user has blocked the given target. */
export const isBlocked = async (targetId: string): Promise<boolean> => {
    const { data, error } = await getSocialStatus(targetId);
    return error ? false : !!data.isBlocked;
};

/** Returns true if the current user has been blocked by the given target. */
export const isBlockedBy = async (targetId: string): Promise<boolean> => {
    const { data, error } = await getSocialStatus(targetId);
    return error ? false : !!data.isBlockedBy;
};

/** Returns true if the current user has saved the given profile. */
export const isSaved = async (targetId: string): Promise<boolean> => {
    const { data, error } = await getSocialStatus(targetId);
    return error ? false : !!data.isSaved;
};

export const listBlockedUsers = async (): Promise<{ data: BlockedUserRecord[] | null; error: MutationResult['error'] }> => {
    const { data, error } = await fetchClientResult<BlockedUserRecord[]>('/api/social/blocked-users');
    return { data: error ? null : data, error };
};

const performSocialAction = async (action: 'block' | 'unblock' | 'save' | 'unsave', targetId: string): Promise<MutationResult> => {
    socialStatusCache.delete(targetId);
    socialStatusInflight.delete(targetId);
    const { error } = await fetchClientResult<{ success: boolean }>(
        '/api/social/actions',
        jsonRequest('POST', { action, targetId })
    );
    return { error };
};

/** Blocks the given user. */
export const blockUser = async (targetId: string): Promise<MutationResult> => {
    return performSocialAction('block', targetId);
};

/** Unblocks the given user. */
export const unblockUser = async (targetId: string): Promise<MutationResult> => {
    return performSocialAction('unblock', targetId);
};

/** Saves (favorites) the given profile. */
export const saveProfile = async (targetId: string): Promise<MutationResult> => {
    return performSocialAction('save', targetId);
};

/** Removes the given profile from saved. */
export const unsaveProfile = async (targetId: string): Promise<MutationResult> => {
    return performSocialAction('unsave', targetId);
};
