'use client';

// src/components/Avatar.tsx
import React, { useEffect, useState } from 'react';
import { createAvatar } from '@dicebear/core';
import { componentCopy } from '../lib/app-copy';

// Import collections
import {
    adventurer,
    bottts,
    micah,
    miniavs,
    openPeeps,
    personas,
    pixelArt,
    thumbs,
} from '@dicebear/collection';

interface AvatarProps {
    seed: string;
    className?: string;
    alt?: string;
}

const MAX_CACHE_SIZE = 500;
const avatarCache = new Map<string, string>();

const getHash = (str: string): number => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash |= 0;
    }
    return Math.abs(hash);
};

const isPromiseLike = (value: unknown): value is Promise<unknown> =>
    Boolean(value && (typeof value === 'object' || typeof value === 'function') && typeof (value as Promise<unknown>).then === 'function');

const rememberAvatar = (seed: string, uri: string) => {
    if (process.env.NODE_ENV === 'test' || !uri) return;
    if (avatarCache.size >= MAX_CACHE_SIZE) {
        const oldestKey = avatarCache.keys().next().value;
        if (oldestKey !== undefined) {
            avatarCache.delete(oldestKey);
        }
    }
    avatarCache.set(seed, uri);
};

const tryGenerateSyncAvatar = (seed: string): string => {
    if (!seed) return '';
    if (process.env.NODE_ENV !== 'test') {
        const cached = avatarCache.get(seed);
        if (cached) return cached;
    }

    const collectionIndex = getHash(seed) % avatarCollections.length;
    const selectedCollection = avatarCollections[collectionIndex];

    try {
        const avatar = createAvatar(selectedCollection as unknown as Parameters<typeof createAvatar>[0], {
            seed,
            radius: 50,
            backgroundColor: ['b6e3f4', 'c0aede', 'd1d4f9', 'ffd5dc', 'ffdfbf'],
        });

        if (!avatar) {
            return '';
        }

        if (isPromiseLike(avatar)) {
            void avatar.catch(() => undefined);
            return '';
        }

        if (typeof avatar.toDataUri !== 'function') {
            return '';
        }

        const dataUri = avatar.toDataUri();
        if (typeof dataUri === 'string' && dataUri.length > 0) {
            rememberAvatar(seed, dataUri);
            return dataUri;
        }
    } catch {
        return '';
    }

    return '';
};

const Avatar: React.FC<AvatarProps> = ({ seed, className, alt }) => {
    const [avatarSvg, setAvatarSvg] = useState<string>(() => tryGenerateSyncAvatar(seed));

    useEffect(() => {
        if (!seed) {
            setAvatarSvg('');
            return;
        }

        const syncUri = tryGenerateSyncAvatar(seed);
        if (syncUri) {
            setAvatarSvg(syncUri);
            return;
        }

        let cancelled = false;
        const generateAvatar = async () => {
            const collectionIndex = getHash(seed) % avatarCollections.length;
            const selectedCollection = avatarCollections[collectionIndex];

            try {
                const avatar = await createAvatar(selectedCollection as unknown as Parameters<typeof createAvatar>[0], {
                    seed,
                    radius: 50,
                    backgroundColor: ['b6e3f4', 'c0aede', 'd1d4f9', 'ffd5dc', 'ffdfbf'],
                });

                const dataUri = await avatar.toDataUri();
                if (!cancelled && typeof dataUri === 'string') {
                    rememberAvatar(seed, dataUri);
                    setAvatarSvg(dataUri);
                }
            } catch (error) {
                console.error('Failed to generate avatar:', error);
            }
        };

        void generateAvatar();
        return () => {
            cancelled = true;
        };
    }, [seed]);

    if (!avatarSvg) {
        return (
            <div
                className={className || 'w-12 h-12 rounded-full bg-surface-secondary animate-pulse'}
                aria-label={componentCopy.avatar.loadingAriaLabel}
            />
        );
    }

    return (
        <div className={`relative overflow-hidden rounded-full ${className || 'w-12 h-12'}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- inline DiceBear SVG data URI */}
            <img
                src={avatarSvg}
                alt={alt || componentCopy.avatar.defaultAlt}
                decoding="async"
                className="h-full w-full rounded-full object-cover"
            />
        </div>
    );
};

const avatarCollections = [
    adventurer,
    bottts,
    micah,
    miniavs,
    openPeeps,
    personas,
    pixelArt,
    thumbs,
] as const;

export default React.memo(Avatar);
