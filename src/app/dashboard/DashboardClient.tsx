'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageSquare, ArrowRight, Users, Sparkles, MapPin } from 'lucide-react';
import { appClient } from '../../lib/appClient';
import Avatar from '../../components/Avatar';
import ProfileCompletion from '../../components/ProfileCompletion';
import PassionSpotlight from '../../components/PassionSpotlight';
import { ProfileData, Conversation, SuggestedProfile, UserPassion } from '../../types';
import { getSuggestedProfiles } from '@/lib/client/discovery-client';
import { getRecentConversations } from '@/lib/client/messages-client';
import { getDisplayMessagePreview, getDisplayName } from '@/lib/profile-display';
import { commonLabels, dashboardCopy } from '@/lib/app-copy';
import { formatShortDate } from '@/lib/format-date';
import toast from 'react-hot-toast';

interface DashboardClientProps {
    userId: string;
    initialProfile: ProfileData;
    initialConversations?: Conversation[];
    initialSuggestions?: SuggestedProfile[];
    initialPassions?: UserPassion[];
}

export default function DashboardClient({
    userId,
    initialProfile,
    initialConversations,
    initialSuggestions,
    initialPassions,
}: DashboardClientProps) {
    const hasInitialPanels =
        initialConversations !== undefined &&
        initialSuggestions !== undefined &&
        initialPassions !== undefined;

    const [conversations, setConversations] = useState<Conversation[]>(initialConversations ?? []);
    const [suggestions, setSuggestions] = useState<SuggestedProfile[]>(initialSuggestions ?? []);
    const [userPassions, setUserPassions] = useState<UserPassion[]>(initialPassions ?? []);
    const [panelsLoading, setPanelsLoading] = useState<boolean>(!hasInitialPanels);

    useEffect(() => {
        if (hasInitialPanels) {
            return;
        }

        let isActive = true;

        const fetchPanelsData = async () => {
            try {
                const [convosRes, suggestionsRes, passionsRes] = await Promise.all([
                    getRecentConversations<Conversation[]>(5),
                    getSuggestedProfiles<SuggestedProfile[]>(5),
                    appClient.from<UserPassion[]>('profile_passions').select('passion_id, passions(name)').eq('profile_id', userId),
                ]);

                if (!isActive) {
                    return;
                }

                if (convosRes.error) console.error('Error fetching conversations:', convosRes.error);
                else setConversations(convosRes.data || []);

                if (suggestionsRes.error) console.error('Error fetching suggestions:', suggestionsRes.error);
                else setSuggestions(suggestionsRes.data || []);

                if (passionsRes.error) console.error('Error fetching passions:', passionsRes.error);
                else setUserPassions(passionsRes.data || []);
            } catch (error) {
                console.error('Error fetching dashboard panels:', error);
                if (isActive) {
                    toast.error(dashboardCopy.fetchError);
                }
            } finally {
                if (isActive) {
                    setPanelsLoading(false);
                }
            }
        };

        void fetchPanelsData();

        return () => {
            isActive = false;
        };
    }, [userId, hasInitialPanels]);

    const welcomeName = getDisplayName(initialProfile.first_name);
    const introCopy = initialProfile.about_me || dashboardCopy.heroIntroFallback;
    const profilePassionsCount = initialProfile.passions_count ?? 0;

    return (
        <div className="editorial-shell py-8 sm:py-12 lg:py-16">
            <section className="glass-panel relative overflow-hidden rounded-[2rem] px-6 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-12">
                <div className="absolute inset-0 bg-gradient-to-br from-brand/15 via-transparent to-connection/10" />
                <div className="absolute -right-16 top-6 h-36 w-36 rounded-full bg-discovery/20 blur-3xl" aria-hidden="true" />
                <div className="relative grid gap-8 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.85fr)] xl:items-end">
                    <div>
                        <div className="editorial-kicker mb-5 border-brand/20 bg-brand/10 text-brand-soft">
                            <span>{dashboardCopy.heroKicker}</span>
                        </div>
                        <h1 className="text-3xl font-extrabold text-foreground sm:text-4xl md:text-5xl">
                            {dashboardCopy.welcomeBackPrefix} <span className="bg-gradient-to-r from-brand-start to-discovery-end bg-clip-text text-transparent">{welcomeName}</span>!
                        </h1>
                        <p className="mt-4 max-w-2xl text-base leading-7 text-muted sm:text-lg">
                            {introCopy}
                        </p>
                        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                            <Link
                                href="/search"
                                className="group inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-brand-start to-brand-end px-6 py-3 font-semibold text-white transition-all duration-300 hover:-translate-y-0.5 hover:from-brand-start-hover hover:to-brand-end-hover hover:shadow-glass-glow"
                            >
                                {dashboardCopy.discoverTitle}
                                <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                            </Link>
                            <Link
                                href="/messages"
                                className="inline-flex items-center justify-center rounded-full border border-line/40 bg-surface/70 px-6 py-3 font-semibold text-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-line/60 hover:bg-surface-secondary/70"
                            >
                                {commonLabels.messages}
                            </Link>
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-1">
                        <div className="glass-surface rounded-[1.5rem] p-5">
                            <div className="mb-3 inline-flex rounded-full bg-brand/15 p-2">
                                <MessageSquare size={16} className="text-brand" />
                            </div>
                            {panelsLoading ? (
                                <div className="h-10 w-14 rounded-lg bg-line/30 animate-pulse" />
                            ) : (
                                <p className="text-4xl font-bold text-foreground">{conversations.length}</p>
                            )}
                            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.22em] text-faint">{dashboardCopy.conversationsStatLabel}</p>
                            <p className="mt-0.5 text-xs text-muted">{dashboardCopy.conversationsSubLabel}</p>
                        </div>
                        <div className="glass-surface rounded-[1.5rem] p-5">
                            <div className="mb-3 inline-flex rounded-full bg-connection/15 p-2">
                                <Users size={16} className="text-connection" />
                            </div>
                            {panelsLoading ? (
                                <div className="h-10 w-14 rounded-lg bg-line/30 animate-pulse" />
                            ) : (
                                <p className="text-4xl font-bold text-foreground">{suggestions.length}</p>
                            )}
                            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.22em] text-faint">{dashboardCopy.suggestionsStatLabel}</p>
                            <p className="mt-0.5 text-xs text-muted">{dashboardCopy.suggestionsSubLabel}</p>
                        </div>
                        <div className="glass-surface rounded-[1.5rem] p-5">
                            <div className="mb-3 inline-flex rounded-full bg-discovery/15 p-2">
                                <Sparkles size={16} className="text-discovery" />
                            </div>
                            <p className="text-4xl font-bold text-foreground">{profilePassionsCount}</p>
                            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.22em] text-faint">{dashboardCopy.passionsStatLabel}</p>
                            <p className="mt-0.5 text-xs text-muted">{dashboardCopy.passionsSubLabel}</p>
                        </div>
                    </div>
                </div>
            </section>

            <div className="mt-8 grid grid-cols-1 gap-6 sm:mt-12 lg:grid-cols-3 sm:gap-8">
                {/* Main Content Area */}
                <div className="lg:col-span-2 space-y-8">
                    {/* Profile Completion Widget */}
                    <ProfileCompletion profile={initialProfile} />

                    {/* Recent Conversations */}
                    <div className="glass-panel rounded-[1.75rem] p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-xl font-bold text-foreground">{dashboardCopy.recentConversationsTitle}</h3>
                            {conversations.length > 0 && (
                                <Link href="/messages" className="text-xs font-semibold text-brand hover:text-brand-soft transition">
                                    View all
                                </Link>
                            )}
                        </div>
                        {panelsLoading ? (
                            <div className="space-y-4">
                                {Array.from({ length: 3 }, (_, index) => (
                                    <div key={index} className="glass-surface rounded-xl p-4 animate-pulse">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-full bg-line/30" />
                                            <div className="flex-1 space-y-2">
                                                <div className="h-4 bg-line/30 rounded w-1/3" />
                                                <div className="h-3 bg-line/30 rounded w-2/3" />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : conversations.length > 0 ? (
                            <div className="space-y-4">
                                {conversations.map((convo) => (
                                    <Link key={convo.conversation_id} href={`/messages?conversation=${convo.conversation_id}`} className="glass-surface block rounded-xl p-4 transition-all duration-300 hover:-translate-y-0.5 hover:bg-surface-secondary/90">
                                        <div className="flex items-center gap-4">
                                            <Avatar seed={convo.user_id} className="w-12 h-12 shrink-0" />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-foreground font-semibold truncate">{getDisplayName(convo.first_name, convo.last_name)}</p>
                                                <p className="text-muted text-sm truncate">{getDisplayMessagePreview(convo.last_message)}</p>
                                            </div>
                                            <div className="flex flex-col items-end gap-1.5 shrink-0">
                                                <span className="text-xs text-faint whitespace-nowrap">
                                                    {convo.last_message_time ? (formatShortDate(convo.last_message_time) ?? '') : ''}
                                                </span>
                                                {(convo.unread ?? 0) > 0 && (
                                                    <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">
                                                        {convo.unread}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8">
                                <div className="glass-surface inline-flex rounded-full p-4 mb-4">
                                    <MessageSquare className="w-8 h-8 text-faint" />
                                </div>
                                <p className="text-muted mb-4">{dashboardCopy.noConversationsTitle}</p>
                                <Link
                                    href="/search"
                                    className="inline-flex items-center gap-2 text-brand hover:text-brand-soft font-medium transition"
                                >
                                    {dashboardCopy.startExploring}
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                    </svg>
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Suggested Profiles */}
                    <div className="glass-panel rounded-[1.75rem] p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-xl font-bold text-foreground">{dashboardCopy.suggestedForYouTitle}</h3>
                            <Link href="/search" className="text-xs font-semibold text-brand hover:text-brand-soft transition">
                                Explore more
                            </Link>
                        </div>
                        {panelsLoading ? (
                            <div className="space-y-4">
                                {Array.from({ length: 3 }, (_, index) => (
                                    <div key={index} className="glass-surface rounded-xl p-4 animate-pulse">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-line/30" />
                                            <div className="space-y-2">
                                                <div className="h-4 bg-line/30 rounded w-20" />
                                                <div className="h-3 bg-line/30 rounded w-24" />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : suggestions.length > 0 ? (
                            <div className="space-y-3">
                                {suggestions.map((suggestion) => (
                                    <div key={suggestion.id} className="glass-surface flex items-center justify-between gap-3 rounded-xl p-4 transition-all duration-300 hover:-translate-y-0.5 hover:bg-surface-secondary/90">
                                        <Link href={`/user/${suggestion.id}`} className="flex items-center gap-3 min-w-0 flex-1">
                                            <Avatar seed={suggestion.id} className="w-11 h-11 shrink-0" />
                                            <div className="min-w-0">
                                                <p className="text-foreground font-medium text-sm truncate">{getDisplayName(suggestion.first_name, suggestion.last_name)}</p>
                                                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                                    <span className="text-connection text-xs font-medium">{dashboardCopy.sharedPassions(suggestion.shared_passions_count)}</span>
                                                    {suggestion.location && (
                                                        <span className="inline-flex items-center gap-1 text-xs text-faint truncate">
                                                            <MapPin size={11} aria-hidden="true" />
                                                            {suggestion.location}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </Link>
                                        <Link
                                            href={`/messages?conversation=${suggestion.id}`}
                                            aria-label={`Message ${getDisplayName(suggestion.first_name, suggestion.last_name)}`}
                                            className="shrink-0 rounded-lg border border-line/30 bg-surface/70 px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-brand/40 hover:text-brand"
                                        >
                                            {commonLabels.message}
                                        </Link>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-muted text-sm">{dashboardCopy.suggestionsEmpty}</p>
                        )}
                    </div>
                </div>

                {/* Sidebar */}
                <div className="space-y-8">
                    <div className="glass-panel rounded-[1.75rem] p-4 sm:p-6">
                        <PassionSpotlight userPassions={userPassions} userId={initialProfile.id} loading={panelsLoading} />
                    </div>
                </div>
            </div>
        </div>
    );
}
