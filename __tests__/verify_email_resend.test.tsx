import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ResendVerificationPage from '../src/app/verify-email/resend/page';
import { authCopy } from '../src/lib/app-copy';

const mockCreate = jest.fn();
const mockPrepareEmailAddressVerification = jest.fn();
let mockSearchParams = new URLSearchParams('email=user@example.com');

jest.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParams,
}));

jest.mock('@clerk/nextjs/legacy', () => ({
  useSignUp: () => ({
    signUp: {
      create: mockCreate,
      prepareEmailAddressVerification: mockPrepareEmailAddressVerification,
    },
    isLoaded: true,
  }),
}));

describe('Resend Verification Page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams = new URLSearchParams('email=user@example.com');
    mockCreate.mockResolvedValue({});
    mockPrepareEmailAddressVerification.mockResolvedValue({});
  });

  it('resends the verification email after the user confirms their password', async () => {
    render(<ResendVerificationPage />);

    expect(screen.getByLabelText(/email/i)).toHaveValue('user@example.com');

    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'Password123#' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send another verification email/i }));

    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledWith({
        emailAddress: 'user@example.com',
        password: 'Password123#',
      });
      expect(mockPrepareEmailAddressVerification).toHaveBeenCalledWith({
        strategy: 'email_code',
      });
    });

    expect(await screen.findByText(authCopy.resendVerification.success)).toBeInTheDocument();
  });

  it('hides the form after a successful resend', async () => {
    render(<ResendVerificationPage />);

    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'Password123#' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send another verification email/i }));

    await screen.findByText(authCopy.resendVerification.success);

    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
  });

  it('starts with an empty email field when the query string does not provide one', () => {
    mockSearchParams = new URLSearchParams('');

    render(<ResendVerificationPage />);

    expect(screen.getByLabelText(/email/i)).toHaveValue('');
  });

  it('updates the email field when the user types a new address', () => {
    mockSearchParams = new URLSearchParams('');

    render(<ResendVerificationPage />);

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'updated@example.com' },
    });

    expect(screen.getByLabelText(/email/i)).toHaveValue('updated@example.com');
  });

  it('requires both email and password before submitting', async () => {
    render(<ResendVerificationPage />);

    fireEvent.click(screen.getByRole('button', { name: /send another verification email/i }));

    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockPrepareEmailAddressVerification).not.toHaveBeenCalled();
    expect(await screen.findByText(authCopy.resendVerification.emailPasswordRequired)).toBeInTheDocument();
  });

  it('shows the Clerk error message when the resend request fails', async () => {
    mockCreate.mockRejectedValueOnce(new Error('Verification email could not be sent.'));

    render(<ResendVerificationPage />);

    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'Password123#' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send another verification email/i }));

    expect(await screen.findByText('Verification email could not be sent.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send another verification email/i })).toBeInTheDocument();
  });

  it('falls back to the default failure message when the request rejects with a non-Error', async () => {
    mockCreate.mockRejectedValueOnce('network down');

    render(<ResendVerificationPage />);

    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'Password123#' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send another verification email/i }));

    expect(await screen.findByText(authCopy.resendVerification.failure)).toBeInTheDocument();
  });

  it('shows the Clerk API error message when one is available', async () => {
    mockCreate.mockRejectedValueOnce({
      errors: [{ longMessage: 'Too many attempts. Please wait before retrying.' }],
    });

    render(<ResendVerificationPage />);

    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'Password123#' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send another verification email/i }));

    expect(await screen.findByText('Too many attempts. Please wait before retrying.')).toBeInTheDocument();
  });
});
