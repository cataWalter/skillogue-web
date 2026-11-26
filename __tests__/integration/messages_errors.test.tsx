import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import MessagesPage from '../../src/app/messages/page';
import { appClient } from '../../src/lib/appClient';
import '@testing-library/jest-dom';
import toast from 'react-hot-toast';

// eslint-disable-next-line no-var -- var is required: jest.mock factories read this before let/const initialize
var mockRpc: jest.Mock;

function getMockRpc() {
    if (!mockRpc) {
        mockRpc = jest.fn();
    }

    return mockRpc;
}

// Mock useAuth so ReportModal does not require AuthProvider
jest.mock('../../src/hooks/useAuth', () => ({
    useAuth: () => ({
        user: null,
        session: null,
        loading: false,
        signIn: jest.fn(),
        signUp: jest.fn(),
        signOut: jest.fn(),
        resetPassword: jest.fn(),
        changePassword: jest.fn(),
        refresh: jest.fn(),
    }),
}));

// Mock App Client client
jest.mock('../../src/lib/appClient', () => ({
    appClient: {
        auth: {
            getUser: jest.fn(),
            getSession: jest.fn(),
        },
        from: jest.fn(),
        rpc: getMockRpc(),
        channel: jest.fn(() => ({
            on: jest.fn().mockReturnThis(),
            subscribe: jest.fn().mockReturnThis(),
            track: jest.fn(),
            presenceState: jest.fn().mockReturnValue({}),
            unsubscribe: jest.fn(),
        })),
        removeChannel: jest.fn(),
    },
}));

jest.mock('../../src/lib/client/messages-client', () => ({
    getConversations: jest.fn(() => getMockRpc()('get_conversations', {})),
    markConversationMessagesRead: jest.fn((senderId: string, receiverId?: string | null) =>
        getMockRpc()('mark_messages_as_read', {
            sender_id_param: senderId,
            receiver_id_param: receiverId ?? null,
        })
    ),
}));

jest.mock('../../src/lib/client/social-client', () => ({
    isBlocked: jest.fn((targetId: string) =>
        getMockRpc()('is_blocked', { target_id: targetId }).then(({ data }: { data: unknown }) => !!data)
    ),
    isBlockedBy: jest.fn((targetId: string) =>
        getMockRpc()('is_blocked_by', { target_id: targetId }).then(({ data }: { data: unknown }) => !!data)
    ),
    blockUser: jest.fn((targetId: string) =>
        getMockRpc()('block_user', { target_id: targetId }).then(({ error }: { error: unknown }) => ({ error: error ?? null }))
    ),
}));

jest.mock('react-hot-toast', () => ({
    __esModule: true,
    default: {
        success: jest.fn(),
        error: jest.fn(),
    },
}));

// Mock next/navigation
jest.mock('next/navigation', () => ({
    useSearchParams: () => ({ get: jest.fn() }),
    useRouter: () => ({ push: jest.fn() }),
}));

describe('Messages Page Error Handling', () => {
    const mockUser = { id: 'user-123' };
    const mockSession = { user: mockUser };
    const mockConversations = [
        {
            user_id: 'user-2',
            full_name: 'Alice Wonderland',
            first_name: 'Alice',
            last_name: 'Wonderland',
            last_message: 'Hello',
            last_message_time: new Date().toISOString(),
            unread_count: 0
        }
    ];

    beforeEach(() => {
        jest.clearAllMocks();
        (appClient.auth.getUser as jest.Mock).mockResolvedValue({ data: { user: mockUser }, error: null });
        (appClient.auth.getSession as jest.Mock).mockResolvedValue({ data: { session: mockSession }, error: null });

        // Default mocks
        mockRpc.mockImplementation((fn) => {
            if (fn === 'get_conversations') return Promise.resolve({ data: mockConversations, error: null });
            if (fn === 'is_blocked') return Promise.resolve({ data: false, error: null });
            if (fn === 'is_blocked_by') return Promise.resolve({ data: false, error: null });
            return Promise.resolve({ data: [], error: null });
        });

        (appClient.from as jest.Mock).mockImplementation(() => {
            return {
                select: jest.fn(() => ({
                    or: jest.fn(() => ({
                        order: jest.fn(() => ({
                            range: jest.fn().mockResolvedValue({ data: [], error: null })
                        }))
                    })),
                    eq: jest.fn().mockReturnThis(),
                    single: jest.fn().mockResolvedValue({ data: null, error: null })
                })),
                insert: jest.fn().mockResolvedValue({ error: null }),
                update: jest.fn().mockResolvedValue({ error: null }),
            };
        });
    });

    it('handles message load error', async () => {
        const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => { });

        // Mock conversations success but messages failure
        (appClient.from as jest.Mock).mockImplementation((table) => {
            if (table === 'messages') {
                return {
                    select: jest.fn(() => ({
                        or: jest.fn(() => ({
                            order: jest.fn(() => ({
                                range: jest.fn().mockResolvedValue({ data: null, error: { message: 'Load failed' } })
                            }))
                        }))
                    }))
                };
            }
            return { select: jest.fn() };
        });

        await act(async () => {
            render(<MessagesPage />);
        });

        // Click on a conversation to trigger message load
        await waitFor(() => {
            expect(screen.getByText('Alice Wonderland')).toBeInTheDocument();
        });

        await act(async () => {
            fireEvent.click(screen.getByText('Alice Wonderland'));
        });

        await waitFor(() => {
            expect(consoleSpy).toHaveBeenCalledWith('Error loading messages:', expect.objectContaining({ message: 'Load failed' }));
        });

        consoleSpy.mockRestore();
    });

    it('handles send message error', async () => {
        const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => { });

        // Mock message load success
        (appClient.from as jest.Mock).mockImplementation((table) => {
            if (table === 'messages') {
                return {
                    select: jest.fn(() => ({
                        or: jest.fn(() => ({
                            order: jest.fn(() => ({
                                range: jest.fn().mockResolvedValue({ data: [], error: null })
                            }))
                        }))
                    })),
                    insert: jest.fn(() => ({
                        select: jest.fn(() => ({
                            single: jest.fn().mockResolvedValue({ data: null, error: { message: 'Send failed' } })
                        }))
                    }))
                };
            }
            return { select: jest.fn() };
        });

        await act(async () => {
            render(<MessagesPage />);
        });

        // Select chat
        await waitFor(() => {
            fireEvent.click(screen.getByText('Alice Wonderland'));
        });

        // Type and send message
        const input = screen.getByPlaceholderText('Type a message...');
        fireEvent.change(input, { target: { value: 'Hello' } });

        await act(async () => {
            fireEvent.submit(input.closest('form')!);
        });

        await waitFor(() => {
            expect(consoleSpy).toHaveBeenCalledWith('Error sending message:', expect.objectContaining({ message: 'Send failed' }));
            expect(toast.error).toHaveBeenCalledWith("We couldn't send your message. Please try again.");
        });

        consoleSpy.mockRestore();
    });

    it('handles block user error', async () => {
        const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => { });

        mockRpc.mockImplementation((fn) => {
            if (fn === 'get_conversations') return Promise.resolve({ data: mockConversations, error: null });
            if (fn === 'is_blocked') return Promise.resolve({ data: false, error: null });
            if (fn === 'is_blocked_by') return Promise.resolve({ data: false, error: null });
            if (fn === 'block_user') return Promise.resolve({ error: { message: 'Block failed' } });
            return Promise.resolve({ data: [], error: null });
        });

        await act(async () => {
            render(<MessagesPage />);
        });

        // Select chat
        await waitFor(() => {
            fireEvent.click(screen.getByText('Alice Wonderland'));
        });

        // Find block button
        const blockButton = screen.getByTitle('Block User');

        await act(async () => {
            fireEvent.click(blockButton);
        });

        const dialog = await screen.findByRole('dialog');
        await act(async () => {
            fireEvent.click(within(dialog).getByRole('button', { name: 'Block User' }));
        });

        await waitFor(() => {
            expect(consoleSpy).toHaveBeenCalledWith('Error blocking user:', expect.objectContaining({ message: 'Block failed' }));
            expect(toast.error).toHaveBeenCalledWith('Block failed');
        });

        consoleSpy.mockRestore();
    });
});
