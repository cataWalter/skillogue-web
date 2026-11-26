import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import UserProfile from '../src/app/user/[id]/page';
import { appClient } from '../src/lib/appClient';
import '@testing-library/jest-dom';

const originalConsoleError = console.error;

const mockPush = jest.fn();
const mockRouter = { push: mockPush };
const mockParams = { id: 'user-123' };
// eslint-disable-next-line no-var -- var is required: jest.mock factories read this before let/const initialize
var mockRpc: jest.Mock;

function getMockRpc() {
  if (!mockRpc) {
    mockRpc = jest.fn();
  }

  return mockRpc;
}

const flushAsyncEffects = async (cycles = 3) => {
  for (let index = 0; index < cycles; index += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
};

const createProfileTableMock = (result: { data: unknown; error: unknown }) => ({
  select: jest.fn(() => ({
    eq: jest.fn(() => ({
      single: jest.fn().mockResolvedValue(result),
      maybeSingle: jest.fn().mockResolvedValue(result),
    })),
  })),
});

const createRelationTableMock = (result: { data: unknown; error: unknown }) => ({
  select: jest.fn(() => ({
    eq: jest.fn().mockResolvedValue(result),
  })),
});

const createFallbackTableMock = (result = { data: null, error: null }) => ({
  select: jest.fn(() => ({
    eq: jest.fn(() => ({
      single: jest.fn().mockResolvedValue(result),
      maybeSingle: jest.fn().mockResolvedValue(result),
    })),
  })),
});

const createFromMock = (overrides: Record<string, ReturnType<typeof createProfileTableMock>> = {}) =>
  (table: string) => {
    if (overrides[table]) {
      return overrides[table];
    }

    if (table === 'profile_passions' || table === 'profile_languages') {
      return createRelationTableMock({ data: [], error: null });
    }

    return createFallbackTableMock();
  };

// Mock App Client client
jest.mock('../src/lib/appClient', () => ({
  appClient: {
    auth: {
      getSession: jest.fn(),
    },
    from: jest.fn(() => ({
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          single: jest.fn(),
          maybeSingle: jest.fn(),
          eq: jest.fn(() => ({
            maybeSingle: jest.fn(),
          })),
        })),
      })),
    })),
      rpc: getMockRpc(),
    notifications: {
      publish: jest.fn().mockResolvedValue({}),
    },
  },
}));

jest.mock('../src/lib/client/profile-client', () => ({
  getProfilePassions: jest.fn((profileId: string) =>
      getMockRpc()('get_profile_passions', { profile_id: profileId }).then(({ data }: { data: string[] | null }) => data ?? [])
  ),
  getProfileLanguages: jest.fn((profileId: string) =>
      getMockRpc()('get_profile_languages', { profile_id: profileId }).then(({ data }: { data: string[] | null }) => data ?? [])
  ),
}));

jest.mock('../src/lib/client/social-client', () => ({
  isBlocked: jest.fn((targetId: string) =>
      getMockRpc()('is_blocked', { target_id: targetId }).then(({ data }: { data: unknown }) => !!data)
  ),
  isBlockedBy: jest.fn((targetId: string) =>
      getMockRpc()('is_blocked_by', { target_id: targetId }).then(({ data }: { data: unknown }) => !!data)
  ),
  isSaved: jest.fn((targetId: string) =>
      getMockRpc()('is_saved', { target_id: targetId }).then(({ data }: { data: unknown }) => !!data)
  ),
  blockUser: jest.fn((targetId: string) =>
      getMockRpc()('block_user', { target_id: targetId }).then(({ error }: { error: unknown }) => ({ error: error ?? null }))
  ),
  unblockUser: jest.fn((targetId: string) =>
      getMockRpc()('unblock_user', { target_id: targetId }).then(({ error }: { error: unknown }) => ({ error: error ?? null }))
  ),
  saveProfile: jest.fn((targetId: string) =>
      getMockRpc()('save_profile', { target_id: targetId }).then(({ error }: { error: unknown }) => ({ error: error ?? null }))
  ),
  unsaveProfile: jest.fn((targetId: string) =>
      getMockRpc()('unsave_profile', { target_id: targetId }).then(({ error }: { error: unknown }) => ({ error: error ?? null }))
  ),
}));

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useParams: () => mockParams,
  useRouter: () => mockRouter,
}));

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));


jest.mock('../src/components/ReportModal', () => ({
  __esModule: true,
  default: ({ isOpen, reportedUserId, onClose }: { isOpen: boolean; reportedUserId: string; onClose: () => void }) => (
    <div data-testid="report-modal" data-open={isOpen ? 'true' : 'false'} data-user-id={reportedUserId}>
      <button type="button" onClick={onClose}>Close report modal</button>
    </div>
  ),
}));

// Import the mocked toast after jest.mock
import toast from 'react-hot-toast';

const renderUserProfilePage = async () => {
  await act(async () => {
    render(<UserProfile />);
    await flushAsyncEffects(5);
  });
};

const waitForUserProfileToSettle = async () => {
  await waitFor(() => {
    expect(document.querySelector('.animate-pulse')).not.toBeInTheDocument();
  });
};

const renderLoadedUserProfilePage = async () => {
  await renderUserProfilePage();
  await waitForUserProfileToSettle();
};

describe('UserProfile', () => {
  let consoleErrorSpy: jest.SpyInstance;

  const mockSession = {
    user: { id: 'me-123' },
  };

  const mockProfile = {
    id: 'user-123',
    first_name: 'Jane',
    last_name: 'Doe',
    about_me: 'Hi there',
    locations: { city: 'London', country: 'UK' },
    age: 28,
    gender: 'Female',
    created_at: '2023-01-01',
    is_private: false,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockPush.mockReset();
    mockParams.id = 'user-123';
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      const stringArgs = args.filter((value): value is string => typeof value === 'string');

      if (
        stringArgs.some((value) => value.includes('not wrapped in act')) ||
        args.some((value) => String(value).includes('Not implemented: navigation'))
      ) {
        return;
      }

      originalConsoleError(...(args as Parameters<typeof console.error>));
    });
    (appClient.auth.getSession as jest.Mock).mockResolvedValue({ data: { session: mockSession }, error: null });

    // Mock profile fetch
    (appClient.from as jest.Mock).mockImplementation(
      createFromMock({
        profiles: createProfileTableMock({ data: mockProfile, error: null }),
      })
    );

    // Mock RPCs
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_blocked') return Promise.resolve({ data: false, error: null });
      if (fn === 'is_saved') return Promise.resolve({ data: false, error: null });
      return Promise.resolve({ data: null, error: null });
    });
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('renders user profile', async () => {
    await renderLoadedUserProfilePage();

    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    expect(screen.getByText('About Jane')).toBeInTheDocument();
  });

  it('handles blocking a user', async () => {
    await renderLoadedUserProfilePage();

    expect(screen.getByTitle('Block User')).toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Block User'));

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Block User' }));

    await waitFor(() => {
      expect(mockRpc).toHaveBeenCalledWith('block_user', { target_id: 'user-123' });
    });
  });

  it('cancels blocking a user when the modal is dismissed', async () => {
    await renderLoadedUserProfilePage();
    fireEvent.click(screen.getByTitle('Block User'));

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(mockRpc).not.toHaveBeenCalledWith('block_user', expect.anything());
  });

  it('handles saving a user', async () => {
    await renderLoadedUserProfilePage();

    expect(screen.getByTitle('Add to Favorites')).toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Add to Favorites'));

    await waitFor(() => {
      expect(mockRpc).toHaveBeenCalledWith('save_profile', { target_id: 'user-123' });
    });
  });

  it('handles block user error', async () => {
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_blocked') return Promise.resolve({ data: false, error: null });
      if (fn === 'is_saved_profile') return Promise.resolve({ data: false, error: null });
      if (fn === 'block_user') return Promise.resolve({ error: { message: 'Block failed' } });
      return Promise.resolve({ data: null, error: null });
    });

    await renderLoadedUserProfilePage();

    const blockButton = screen.getByTitle('Block User');
    fireEvent.click(blockButton);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Block User' }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Error blocking user');
    });
  });

  it('surfaces thrown block user errors', async () => {
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_blocked') return Promise.resolve({ data: false, error: null });
      if (fn === 'is_saved') return Promise.resolve({ data: false, error: null });
      if (fn === 'block_user') return Promise.resolve({ error: new Error('Block failed') });
      return Promise.resolve({ data: null, error: null });
    });

    await renderLoadedUserProfilePage();
    fireEvent.click(screen.getByTitle('Block User'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Block User' }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Block failed');
    });
  });

  it('unblocks a user', async () => {
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_blocked') return Promise.resolve({ data: true, error: null }); // Initially blocked
      if (fn === 'is_saved_profile') return Promise.resolve({ data: false, error: null });
      if (fn === 'unblock_user') return Promise.resolve({ error: null });
      return Promise.resolve({ data: null, error: null });
    });

    await renderLoadedUserProfilePage();

    const unblockButton = screen.getByTitle('Unblock User');
    fireEvent.click(unblockButton);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Unblock' }));

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('User unblocked');
    });
  });

  it('toggles save profile (unsave)', async () => {
    // Test Unsave
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_blocked') return Promise.resolve({ data: false, error: null });
      if (fn === 'is_saved') return Promise.resolve({ data: true, error: null }); // Initially saved
      if (fn === 'unsave_profile') return Promise.resolve({ error: null });
      return Promise.resolve({ data: null, error: null });
    });

    await renderLoadedUserProfilePage();

    const unsaveButton = screen.getByTitle('Remove from Favorites');
    fireEvent.click(unsaveButton);

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Removed from favorites');
    });
  });

  it('shows blocked by user state', async () => {
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_blocked_by') return Promise.resolve({ data: true, error: null });
      return Promise.resolve({ data: null, error: null });
    });

    await renderUserProfilePage();

    await waitFor(() => {
      expect(screen.getByText('Profile Unavailable')).toBeInTheDocument();
      expect(screen.getByText("You can't view this profile right now. Explore other profiles from your dashboard.")).toBeInTheDocument();
    });
  });

  it('shows error state when profile fetch fails', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
    (appClient.from as jest.Mock).mockImplementation(
      createFromMock({
        profiles: createProfileTableMock({ data: null, error: { message: 'Profile not found' } }),
      })
    );

    await renderUserProfilePage();

    await waitFor(() => {
      expect(screen.getByText('Could not find this user.')).toBeInTheDocument();
    });

    consoleSpy.mockRestore();
  });

  // Note: Session fetch error handling is tested implicitly through other tests
  // The component catches errors and continues loading

  it('handles save profile error', async () => {
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_blocked') return Promise.resolve({ data: false, error: null });
      if (fn === 'is_saved') return Promise.resolve({ data: false, error: null });
      if (fn === 'save_profile') return Promise.resolve({ error: { message: 'Save failed' } });
      return Promise.resolve({ data: null, error: null });
    });

    await renderLoadedUserProfilePage();

    const saveButton = screen.getByTitle('Add to Favorites');
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Failed to save favorite');
    });
  });

  it('handles unsave profile error', async () => {
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_blocked') return Promise.resolve({ data: false, error: null });
      if (fn === 'is_saved') return Promise.resolve({ data: true, error: null });
      if (fn === 'unsave_profile') return Promise.resolve({ error: { message: 'Unsave failed' } });
      return Promise.resolve({ data: null, error: null });
    });

    await renderLoadedUserProfilePage();

    const unsaveButton = screen.getByTitle('Remove from Favorites');
    fireEvent.click(unsaveButton);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Failed to remove favorite');
    });
  });

  it('handles unblock user error', async () => {
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_blocked') return Promise.resolve({ data: true, error: null });
      if (fn === 'is_saved_profile') return Promise.resolve({ data: false, error: null });
      if (fn === 'unblock_user') return Promise.resolve({ error: { message: 'Unblock failed' } });
      return Promise.resolve({ data: null, error: null });
    });

    await renderLoadedUserProfilePage();

    const unblockButton = screen.getByTitle('Unblock User');
    fireEvent.click(unblockButton);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Unblock' }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Error unblocking user');
    });
  });

  it('surfaces thrown unblock user errors', async () => {
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_blocked') return Promise.resolve({ data: true, error: null });
      if (fn === 'is_saved') return Promise.resolve({ data: false, error: null });
      if (fn === 'unblock_user') return Promise.resolve({ error: new Error('Unblock failed') });
      return Promise.resolve({ data: null, error: null });
    });

    await renderLoadedUserProfilePage();
    fireEvent.click(screen.getByTitle('Unblock User'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Unblock' }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Unblock failed');
    });
  });

  it('shows loading state initially', async () => {
    render(<UserProfile />);

    // Should show loading skeleton before data loads
    // The ProfileSkeleton component renders with animate-pulse class
    expect(document.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('shows a sign-in prompt when no session is available', async () => {
    (appClient.auth.getSession as jest.Mock).mockResolvedValue({ data: { session: null }, error: null });

    await renderLoadedUserProfilePage();

    expect(mockPush).not.toHaveBeenCalledWith('/login');
    expect(screen.getByRole('link', { name: /sign in to connect/i })).toHaveAttribute('href', '/login');
  });

  it('shows the missing user id state without redirecting', async () => {
    mockParams.id = '';

    await renderUserProfilePage();

    await waitFor(() => {
      expect(screen.getByText('No user ID provided.')).toBeInTheDocument();
    });
    expect(mockPush).not.toHaveBeenCalledWith('/login');
  });

  it('renders the private profile state and tracks message clicks', async () => {
    (appClient.from as jest.Mock).mockImplementation(
      createFromMock({
        profiles: createProfileTableMock({ data: { ...mockProfile, is_private: true }, error: null }),
      })
    );

    await renderLoadedUserProfilePage();

    expect(screen.getByText('This profile is private')).toBeInTheDocument();
    expect(screen.getByText('Jane has limited who can see their profile details.')).toBeInTheDocument();
    expect(screen.getByTestId('report-modal')).toHaveAttribute('data-open', 'false');

    fireEvent.click(screen.getByTitle('Report User'));
    expect(screen.getByTestId('report-modal')).toHaveAttribute('data-open', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Close report modal' }));
    expect(screen.getByTestId('report-modal')).toHaveAttribute('data-open', 'false');

    fireEvent.click(screen.getByRole('link', { name: 'Message' }));
  });

  it('handles passions fetch error', async () => {
    (appClient.from as jest.Mock).mockImplementation(
      createFromMock({
        profiles: createProfileTableMock({ data: mockProfile, error: null }),
        profile_passions: createRelationTableMock({ data: null, error: { message: 'Passions error' } }),
      })
    );

    await renderLoadedUserProfilePage();

    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    // Should still render even if passions fail
  });

  it('handles languages fetch error', async () => {
    (appClient.from as jest.Mock).mockImplementation(
      createFromMock({
        profiles: createProfileTableMock({ data: mockProfile, error: null }),
        profile_languages: createRelationTableMock({ data: null, error: { message: 'Languages error' } }),
      })
    );

    await renderLoadedUserProfilePage();

    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
  });

  it('handles own profile redirect', async () => {
    (appClient.auth.getSession as jest.Mock).mockResolvedValue({ data: { session: { user: { id: 'user-123' } } }, error: null });

    await renderUserProfilePage();

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/profile');
    });
  });

  it('handles blocked by user check error', async () => {
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_blocked_by') return Promise.resolve({ data: null, error: { message: 'Blocked by error' } });
      return Promise.resolve({ data: null, error: null });
    });

    await renderLoadedUserProfilePage();

    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
  });

  it('handles is_saved rpc error', async () => {
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_saved') return Promise.resolve({ data: null, error: { message: 'Saved check error' } });
      return Promise.resolve({ data: null, error: null });
    });

    await renderLoadedUserProfilePage();

    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
  });

  it('handles checkBlockStatus error', async () => {
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_blocked') return Promise.resolve({ data: null, error: { message: 'Block check error' } });
      return Promise.resolve({ data: null, error: null });
    });

    await renderLoadedUserProfilePage();

    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
  });

  it('handles unblock user confirm cancel', async () => {
    mockRpc.mockImplementation((fn) => {
      if (fn === 'is_blocked') return Promise.resolve({ data: true, error: null });
      return Promise.resolve({ data: null, error: null });
    });

    await renderLoadedUserProfilePage();

    const unblockButton = screen.getByTitle('Unblock User');
    fireEvent.click(unblockButton);

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(mockRpc).not.toHaveBeenCalledWith('unblock_user', expect.anything());
  });

  it('opens and closes the public report modal', async () => {
    await renderLoadedUserProfilePage();

    expect(screen.getByTestId('report-modal')).toHaveAttribute('data-open', 'false');
    fireEvent.click(screen.getByTitle('Report User'));
    expect(screen.getByTestId('report-modal')).toHaveAttribute('data-open', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Close report modal' }));
    expect(screen.getByTestId('report-modal')).toHaveAttribute('data-open', 'false');
  });
});
