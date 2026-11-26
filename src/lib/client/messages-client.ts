'use client';

import { fetchClientResult, jsonRequest, type ClientResult } from '@/lib/client/http-client';

export const getConversations = async <T>(): Promise<ClientResult<T>> => {
  return fetchClientResult<T>('/api/messages/conversations');
};

export const getRecentConversations = async <T>(limit = 5): Promise<ClientResult<T>> => {
  const params = new URLSearchParams({ recent: '1' });
  if (Number.isFinite(limit) && limit > 0) {
    params.set('limit', String(limit));
  }
  return fetchClientResult<T>(`/api/messages/conversations?${params.toString()}`);
};

export const markConversationMessagesRead = async (
  senderId: string,
  receiverId?: string | null
): Promise<ClientResult<{ success: boolean }>> => {
  return fetchClientResult<{ success: boolean }>(
    '/api/messages/read',
    jsonRequest('POST', {
      senderId,
      receiverId: receiverId ?? null,
    })
  );
};