import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import FavoritesClient from '../src/app/favorites/FavoritesClient';
import type { SearchResult } from '../src/app/favorites/FavoritesClient';
import { favoritesCopy } from '../src/lib/app-copy';
import toast from 'react-hot-toast';
import '@testing-library/jest-dom';

// eslint-disable-next-line no-var -- var is required: jest.mock factories read this before let/const initialize
var mockRpc: jest.Mock;

function getMockRpc() {
  if (!mockRpc) {
    mockRpc = jest.fn();
  }

  return mockRpc;
}

jest.mock('../src/lib/appClient', () => ({
  appClient: {
    rpc: getMockRpc(),
  },
}));

jest.mock('../src/lib/client/social-client', () => ({
  unsaveProfile: jest.fn((targetId: string) => getMockRpc()('unsave_profile', { target_id: targetId })),
}));

jest.mock('../src/components/Avatar', () => ({
  __esModule: true,
  default: ({ seed }: { seed: string }) => <div data-testid="avatar">{seed}</div>,
}));

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

const emptyFavorites: SearchResult[] = [];

const mockFavorites = [
  {
    id: '1',
    first_name: 'John',
    last_name: 'Doe',
    about_me: 'Hello world',
    location: 'New York, USA',
    age: 25,
    gender: 'Male',
    profile_languages: ['English'],
    created_at: '2023-01-01',
    profilepassions: ['Coding'],
    is_private: false,
  },
];

describe('FavoritesClient', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders page header', () => {
    render(<FavoritesClient initialFavorites={emptyFavorites} />);
    expect(screen.getByText(favoritesCopy.title)).toBeInTheDocument();
  });

  it('renders empty state when no favorites', () => {
    render(<FavoritesClient initialFavorites={emptyFavorites} />);
    expect(screen.getByText(favoritesCopy.emptyState)).toBeInTheDocument();
    expect(screen.getByText(favoritesCopy.findPeople)).toBeInTheDocument();
  });

  it('renders favorite profiles', () => {
    render(<FavoritesClient initialFavorites={mockFavorites} />);
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Hello world')).toBeInTheDocument();
  });

  it('renders private profile correctly', () => {
    const privateFavorites = [
      { id: '1', first_name: 'John', last_name: 'Doe', is_private: true, created_at: '2023-01-01', profilepassions: [], profile_languages: [] },
    ] as unknown as SearchResult[];
    render(<FavoritesClient initialFavorites={privateFavorites} />);
    expect(screen.getByText(favoritesCopy.privateProfile)).toBeInTheDocument();
  });

  it('removes a favorite when trash icon is clicked', async () => {
    getMockRpc().mockResolvedValueOnce({ data: null, error: null });

    render(<FavoritesClient initialFavorites={mockFavorites} />);
    expect(screen.getByText('John Doe')).toBeInTheDocument();

    fireEvent.click(screen.getByTitle(favoritesCopy.removeTitle));

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: favoritesCopy.removeTitle }));

    await waitFor(() => {
      expect(getMockRpc()).toHaveBeenCalledWith('unsave_profile', { target_id: '1' });
      expect(screen.queryByText('John Doe')).not.toBeInTheDocument();
    });
  });

  it('cancels removal when the modal is dismissed', async () => {
    render(<FavoritesClient initialFavorites={mockFavorites} />);
    fireEvent.click(screen.getByTitle(favoritesCopy.removeTitle));

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(getMockRpc()).not.toHaveBeenCalled();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
  });

  it('handles remove error', async () => {
    getMockRpc().mockResolvedValueOnce({ error: { message: 'Network error' } });

    render(<FavoritesClient initialFavorites={mockFavorites} />);
    fireEvent.click(screen.getByTitle(favoritesCopy.removeTitle));

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: favoritesCopy.removeTitle }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(favoritesCopy.removeError);
      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });
  });

  it('renders profile with all details', () => {
    const detailedFavorites = [
      {
        id: '1',
        first_name: 'Jane',
        last_name: 'Smith',
        about_me: 'Software developer',
        location: 'San Francisco, CA',
        age: 28,
        gender: 'Female',
        profile_languages: ['English', 'Spanish'],
        created_at: '2023-06-15',
        profilepassions: ['Music', 'Travel'],
        is_private: false,
      },
    ];
    render(<FavoritesClient initialFavorites={detailedFavorites} />);
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    expect(screen.getByText('Software developer')).toBeInTheDocument();
    expect(screen.getByText('San Francisco, CA')).toBeInTheDocument();
    expect(screen.getByText('28')).toBeInTheDocument();
  });

  it('handles empty profile data gracefully', () => {
    const emptyProfileFavorites = [
      {
        id: '1',
        first_name: null,
        last_name: null,
        about_me: null,
        location: null,
        age: null,
        gender: null,
        profile_languages: null,
        created_at: '2023-01-01',
        profilepassions: [],
        is_private: false,
      },
    ];
    render(<FavoritesClient initialFavorites={emptyProfileFavorites} />);
    expect(screen.queryByText('John Doe')).not.toBeInTheDocument();
    expect(screen.getByText('Skillogue user')).toBeInTheDocument();
    expect(screen.getByText('This user has not added a bio yet.')).toBeInTheDocument();
  });

  it('filters favorite profiles by search input', () => {
    const multipleFavorites: SearchResult[] = [
      ...mockFavorites,
      {
        id: '2',
        first_name: 'Alice',
        last_name: 'Smith',
        about_me: 'Painter',
        location: 'Paris, France',
        age: 30,
        gender: 'Female',
        profile_languages: ['French'],
        created_at: '2023-02-01',
        profilepassions: ['Painting'],
        is_private: false,
      },
    ];
    render(<FavoritesClient initialFavorites={multipleFavorites} />);

    const filterInput = screen.getByLabelText('Filter saved profiles');
    fireEvent.change(filterInput, { target: { value: 'Painting' } });

    expect(screen.getByText('Alice Smith')).toBeInTheDocument();
    expect(screen.queryByText('John Doe')).not.toBeInTheDocument();

    fireEvent.change(filterInput, { target: { value: 'NoSuchThing' } });
    expect(screen.getByText(/No saved profiles match/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filter' }));
    expect(screen.getByText('John Doe')).toBeInTheDocument();
  });
});
