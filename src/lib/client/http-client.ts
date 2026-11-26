'use client';

export type ClientError = {
  message: string;
  code?: string;
};

export type ClientResult<T> = {
  data: T;
  error: ClientError | null;
};

const parseResponse = async (response: Response) => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

export const toClientResult = async <T>(response: Response): Promise<ClientResult<T>> => {
  const payload = (await parseResponse(response)) as
    | T
    | { error?: string; message?: string; code?: string }
    | null;

  if (!response.ok) {
    return {
      data: null as T,
      error: {
        message:
          (payload && typeof payload === 'object' && 'message' in payload && typeof payload.message === 'string'
            ? payload.message
            : null) ||
          (payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
            ? payload.error
            : null) ||
          `Request failed with status ${response.status}`,
        code:
          payload && typeof payload === 'object' && 'code' in payload && typeof payload.code === 'string'
            ? payload.code
            : undefined,
      },
    };
  }

  return { data: payload as T, error: null };
};

export const fetchClientResult = async <T>(input: string, init?: RequestInit) => {
  const response = await fetch(input, {
    cache: 'no-store',
    ...init,
  });

  return toClientResult<T>(response);
};

export const jsonRequest = (
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  body?: Record<string, unknown>
): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body ?? {}),
});