// Basic setup for testing without Drizzle/Postgres
import '@testing-library/jest-dom';

// Mock Next.js cache APIs for server actions tests
jest.mock('next/cache', () => ({
  revalidatePath: jest.fn(),
  revalidateTag: jest.fn(),
  cacheTag: jest.fn(),
}));

// Mock fetch globally for all tests
const mockFetch = jest.fn();
global.fetch = mockFetch;

// Export for use in tests
module.exports = { mockFetch };
