import { appClient } from '../src/lib/appClient';

describe('appClient channel polling', () => {
  const mockFetch = global.fetch as jest.Mock;

  const createResponse = (body: unknown, ok = true) => ({
    ok,
    json: jest.fn().mockResolvedValue(body),
  });

  beforeEach(() => {
    jest.useFakeTimers();
    mockFetch.mockReset();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('emits unseen message inserts after bootstrapping existing rows', async () => {
    const callback = jest.fn();

    mockFetch
      .mockResolvedValueOnce(
        createResponse({
          data: [
            {
              id: 'message-1',
              receiver_id: 'user-1',
              created_at: '2026-05-24T12:00:00.000Z',
            },
          ],
          error: null,
        })
      )
      .mockResolvedValueOnce(
        createResponse({
          data: [
            {
              id: 'message-2',
              receiver_id: 'user-1',
              created_at: '2026-05-24T12:00:05.000Z',
            },
            {
              id: 'message-1',
              receiver_id: 'user-1',
              created_at: '2026-05-24T12:00:00.000Z',
            },
          ],
          error: null,
        })
      );

    const channel = appClient
      .channel('chat:user-1')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: 'receiver_id=eq.user-1',
        },
        callback
      )
      .subscribe();

    await Promise.resolve();
    await Promise.resolve();

    expect(callback).not.toHaveBeenCalled();
    expect(mockFetch).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(5000);

    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith(
      expect.objectContaining({
        new: expect.objectContaining({ id: 'message-2', receiver_id: 'user-1' }),
      })
    );

    appClient.removeChannel(channel);
  });
});