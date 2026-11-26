import { redirect } from 'next/navigation';
import { getCurrentUserFromCookies } from '@/lib/server/current-user';
import { AppDataService } from '@/lib/server/app-data-service';
import DashboardClient from './DashboardClient';
import { Conversation, ProfileData, SuggestedProfile, UserPassion } from '@/types';

export default async function DashboardPage() {
    const currentUser = await getCurrentUserFromCookies();
    if (!currentUser) {
        redirect('/login?redirect=/dashboard');
    }

    const service = new AppDataService(currentUser.id);
    const [profileData, recentConvosRes, suggestionsRes, passionsRes] = await Promise.all([
        service.getProfile(currentUser.id),
        service.getRecentConversations(currentUser.id),
        service.getSuggestedProfiles(currentUser.id, 5),
        service.executeCollectionOperation('profile_passions', {
            action: 'select',
            filters: [{ type: 'eq', column: 'profile_id', value: currentUser.id }],
        }),
    ]);

    if (!profileData?.first_name) {
        redirect('/onboarding');
    }

    const passions: unknown[] = profileData.passions ?? [];
    const languages: unknown[] = profileData.languages ?? [];

    const profile: ProfileData = {
        id: profileData.id,
        first_name: profileData.first_name,
        about_me: profileData.about_me,
        passions_count: passions.length,
        languages_count: languages.length,
    };

    const initialConversations = (recentConvosRes.data ?? []) as unknown as Conversation[];
    const initialSuggestions = (suggestionsRes.data ?? []) as unknown as SuggestedProfile[];
    const initialPassions = (passionsRes.data ?? []) as unknown as UserPassion[];

    return (
        <DashboardClient
            userId={currentUser.id}
            initialProfile={profile}
            initialConversations={initialConversations}
            initialSuggestions={initialSuggestions}
            initialPassions={initialPassions}
        />
    );
}
