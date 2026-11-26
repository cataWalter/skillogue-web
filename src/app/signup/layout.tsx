import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Create Account',
    description: 'Join Skillogue to meet new friends through shared passions. Create an account, then choose your passions and write a bio. No profile photo needed.',
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
