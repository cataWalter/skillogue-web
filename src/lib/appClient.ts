'use client';

import { useEffect, useState } from 'react';

type CompatError = {
  message: string;
  code?: string;
};

type SessionUser = {
  id: string;
  email: string;
  name?: string;
  image?: string;
};

type SessionPayload = {
  session: {
    user: SessionUser;
    expires?: string;
  } | null;
};

type CollectionFilter =
  | { type: 'eq'; column: string; value: unknown }
  | { type: 'in'; column: string; value: unknown[] }
  | { type: 'or'; expression: string };

type ClerkWindow = Window & { Clerk?: { signOut: () => Promise<unknown> } };

type CollectionOperation = {
  action: 'select' | 'insert' | 'update' | 'delete' | 'upsert';
  select?: string | null;
  filters?: CollectionFilter[];
  order?: { column: string; ascending: boolean } | null;
  range?: { from: number; to: number } | null;
  limit?: number | null;
  single?: boolean;
  maybeSingle?: boolean;
  payload?: unknown;
};

type QueryResponse<T = unknown> = {
  data: T;
  error: CompatError | null;
};

type ChangeHandlerConfig = {
  event?: string;
  table?: string;
  filter?: string;
};

type ChangePayloadRow = {
  id?: string | number;
  created_at?: string;
  [key: string]: unknown;
};

const CHANGE_POLL_INTERVAL_MS = 5000;
const CHANGE_POLL_LIMIT = 25;
const MAX_TRACKED_CHANGE_IDS = 100;

const parseResponse = async (response: Response) => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

const buildError = (message: string, code?: string): CompatError => ({ message, code });

const hasSessionPayload = (value: unknown): value is SessionPayload => {
  return Boolean(value && typeof value === 'object' && 'session' in value);
};

const toCompatResponse = async <T>(response: Response): Promise<QueryResponse<T>> => {
  const payload = (await parseResponse(response)) as QueryResponse<T> | { message?: string; error?: string; code?: string } | null;

  if (!response.ok) {
    return {
      data: null as T,
      error: buildError(
        payload && typeof payload === 'object'
          ? (payload as { message?: string; error?: string }).message || (payload as { error?: string }).error || `Request failed with status ${response.status}`
          : `Request failed with status ${response.status}`,
        payload && typeof payload === 'object' && 'code' in payload ? String((payload as { code?: unknown }).code) : undefined
      ),
    };
  }

  return (payload as QueryResponse<T>) ?? { data: null as T, error: null };
};

const toJsonResponse = async <T>(response: Response): Promise<QueryResponse<T>> => {
  const payload = (await parseResponse(response)) as
    | T
    | { message?: string; error?: string; code?: string }
    | null;

  if (!response.ok) {
    return {
      data: null as T,
      error: buildError(
        payload && typeof payload === 'object'
          ? (payload as { message?: string; error?: string }).message ||
              (payload as { error?: string }).error ||
              `Request failed with status ${response.status}`
          : `Request failed with status ${response.status}`,
        payload && typeof payload === 'object' && 'code' in payload
          ? String((payload as { code?: unknown }).code)
          : undefined
      ),
    };
  }

  return { data: payload as T, error: null };
};

const callJsonEndpoint = async <T>(input: string, init?: RequestInit) => {
  const response = await fetch(input, {
    cache: 'no-store',
    ...init,
  });

  return toJsonResponse<T>(response);
};

const jsonBody = (method: 'POST' | 'DELETE', body?: Record<string, unknown>): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body ?? {}),
});

const callPresenceEndpoint = async <T>(init?: RequestInit) => {
  return callJsonEndpoint<T>('/api/presence', init);
};

const fetchSession = async () => {
  const response = await fetch('/api/auth/session', { cache: 'no-store' });
  const payload = (await parseResponse(response)) as SessionPayload | { message?: string } | null;

  if (!response.ok) {
    return {
      session: null,
      error: buildError(
        payload && typeof payload === 'object' && 'message' in payload && typeof payload.message === 'string'
          ? payload.message
          : 'Failed to fetch session.'
      ),
    };
  }

  return {
    session: hasSessionPayload(payload) ? payload.session : null,
    error: null,
  };
};

const parseEqChangeFilter = (filter?: string): CollectionFilter | null => {
  if (typeof filter !== 'string' || filter.length === 0) {
    return null;
  }

  const match = filter.match(/^([^=]+)=eq\.(.+)$/);

  if (!match) {
    return null;
  }

  const [, column, value] = match;

  return { type: 'eq', column, value };
};

const getChangeRowId = (row: ChangePayloadRow) => {
  if (typeof row.id === 'string' || typeof row.id === 'number') {
    return String(row.id);
  }

  return null;
};

const fetchChangeRows = async (table: string, filter?: string) => {
  const filters: CollectionFilter[] = [];
  const parsedFilter = parseEqChangeFilter(filter);

  if (parsedFilter) {
    filters.push(parsedFilter);
  }

  const response = await fetch(`/api/internal/collection/${encodeURIComponent(table)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'select',
      filters,
      order: { column: 'created_at', ascending: false },
      limit: CHANGE_POLL_LIMIT,
    }),
  });

  const result = await toCompatResponse<ChangePayloadRow[]>(response);

  if (result.error) {
    return [];
  }

  return Array.isArray(result.data) ? result.data : [];
};

class CompatChannel {
  private readonly name: string;
  private readonly changeHandlers: Array<{
    config: ChangeHandlerConfig;
    callback: (payload: { new: ChangePayloadRow }) => void;
  }> = [];
  private readonly presenceHandlers: Array<() => void> = [];
  private readonly unsubscribeCallbacks: Array<() => void> = [];
  private readonly trackedPresence: Record<string, Array<Record<string, unknown>>> = {};
  private readonly trackedChangeIds = new Map<string, string[]>();
  private trackedPresenceUserId?: string;
  private presenceSyncIntervalId: number | null = null;
  private presenceHeartbeatIntervalId: number | null = null;
  private changePollIntervalId: number | null = null;
  private visibilityListener: (() => void) | null = null;
  private changeBootstrapPromise: Promise<void> | null = null;
  private changePollingPromise: Promise<void> | null = null;

  constructor(name: string) {
    this.name = name;
  }

  private emitPresence() {
    for (const handler of this.presenceHandlers) {
      handler();
    }
  }

  private replacePresenceState(rows: Array<Record<string, unknown>>) {
    for (const key of Object.keys(this.trackedPresence)) {
      delete this.trackedPresence[key];
    }

    for (const row of rows) {
      if (!row?.user_id) {
        continue;
      }

      this.trackedPresence[String(row.user_id)] = [row];
    }
  }

  private async syncPresenceState() {
    if (this.name !== 'online-users') {
      this.emitPresence();
      return;
    }

    const { data, error } = await callPresenceEndpoint<Array<Record<string, unknown>>>();

    if (error) {
      return;
    }

    this.replacePresenceState(Array.isArray(data) ? data : []);
    this.emitPresence();
  }

  private ensureVisibilityListener() {
    if (typeof document === 'undefined' || this.visibilityListener !== null) {
      return;
    }

    this.visibilityListener = () => {
      if (document.hidden) return;
      if (this.changeHandlers.length > 0) {
        void this.pollChangeHandlers();
      }
      if (this.name === 'online-users' && this.presenceHandlers.length > 0) {
        void this.syncPresenceState();
      }
    };

    document.addEventListener('visibilitychange', this.visibilityListener);
  }

  private ensurePresenceSyncInterval() {
    if (this.presenceSyncIntervalId !== null || this.name !== 'online-users') {
      return;
    }

    this.ensureVisibilityListener();
    this.presenceSyncIntervalId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void this.syncPresenceState();
    }, 15000);
  }

  private ensurePresenceHeartbeat() {
    if (this.presenceHeartbeatIntervalId !== null || this.name !== 'online-users' || !this.trackedPresenceUserId) {
      return;
    }

    this.ensureVisibilityListener();
    this.presenceHeartbeatIntervalId = window.setInterval(() => {
      if (!this.trackedPresenceUserId) {
        return;
      }
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }

      void callPresenceEndpoint(
        jsonBody('POST', {
          onlineAt: new Date().toISOString(),
        })
      );
    }, 30000);
  }

  private getChangeKey(config: ChangeHandlerConfig) {
    return [config.table ?? '', config.filter ?? '', config.event ?? ''].join(':');
  }

  private rememberTrackedChangeIds(key: string, rows: ChangePayloadRow[]) {
    const nextIds = rows
      .map((row) => getChangeRowId(row))
      .filter((value): value is string => value !== null);
    const currentIds = this.trackedChangeIds.get(key) ?? [];
    const mergedIds = Array.from(new Set([...nextIds, ...currentIds])).slice(
      0,
      MAX_TRACKED_CHANGE_IDS
    );

    this.trackedChangeIds.set(key, mergedIds);
  }

  private async bootstrapChangeHandlers() {
    for (const handler of this.changeHandlers) {
      if (handler.config.event !== 'INSERT' || !handler.config.table) {
        continue;
      }

      const key = this.getChangeKey(handler.config);

      if (this.trackedChangeIds.has(key)) {
        continue;
      }

      const rows = await fetchChangeRows(handler.config.table, handler.config.filter);
      this.rememberTrackedChangeIds(key, rows);
    }
  }

  private ensureChangePolling() {
    if (typeof window === 'undefined' || this.changeHandlers.length === 0) {
      return;
    }

    if (this.changeBootstrapPromise || this.changePollIntervalId !== null) {
      return;
    }

    this.ensureVisibilityListener();
    this.changeBootstrapPromise = this.bootstrapChangeHandlers().finally(() => {
      this.changeBootstrapPromise = null;

      if (this.changePollIntervalId === null) {
        this.changePollIntervalId = window.setInterval(() => {
          if (typeof document !== 'undefined' && document.hidden) return;
          void this.pollChangeHandlers();
        }, CHANGE_POLL_INTERVAL_MS);
      }
    });
  }

  private async pollChangeHandlers() {
    if (this.changeBootstrapPromise) {
      await this.changeBootstrapPromise;
    }

    if (this.changePollingPromise) {
      await this.changePollingPromise;
      return;
    }

    this.changePollingPromise = (async () => {
      for (const handler of this.changeHandlers) {
        if (handler.config.event !== 'INSERT' || !handler.config.table) {
          continue;
        }

        const key = this.getChangeKey(handler.config);
        const seenIds = this.trackedChangeIds.get(key) ?? [];
        const rows = await fetchChangeRows(handler.config.table, handler.config.filter);
        const unseenRows = rows
          .filter((row) => {
            const rowId = getChangeRowId(row);
            return rowId !== null && !seenIds.includes(rowId);
          })
          .reverse();

        this.rememberTrackedChangeIds(key, rows);

        for (const row of unseenRows) {
          handler.callback({ new: row });
        }
      }
    })();

    try {
      await this.changePollingPromise;
    } finally {
      this.changePollingPromise = null;
    }
  }

  on(
    eventType: 'postgres_changes',
    config: ChangeHandlerConfig & Record<string, unknown>,
    callback: (payload: { new: ChangePayloadRow }) => void
  ): this;
  on(
    eventType: 'presence',
    config: ChangeHandlerConfig & Record<string, unknown>,
    callback: () => void
  ): this;
  on(
    eventType: 'postgres_changes' | 'presence',
    config: ChangeHandlerConfig & Record<string, unknown>,
    callback: ((payload: { new: ChangePayloadRow }) => void) | (() => void)
  ) {
    if (eventType === 'postgres_changes') {
      this.changeHandlers.push({
        config: {
          event: config.event,
          table: config.table,
          filter: config.filter,
        },
        callback,
      });
    }

    if (eventType === 'presence') {
      const presenceCallback = callback as () => void;
      this.presenceHandlers.push(() => presenceCallback());
    }

    return this;
  }

  subscribe(callback?: (status: string) => void) {
    // Change events are synthesized via short polling against internal collection routes.
    // Presence polling (for online-users) continues to work via the presence API.

    queueMicrotask(() => callback?.('SUBSCRIBED'));

    if (this.changeHandlers.length) {
      this.ensureChangePolling();
    }

    if (this.presenceHandlers.length) {
      if (this.name === 'online-users') {
        this.ensurePresenceSyncInterval();
        queueMicrotask(() => {
          void this.syncPresenceState();
        });
      } else {
        queueMicrotask(() => {
          this.emitPresence();
        });
      }
    }

    return this;
  }

  async track(payload: Record<string, unknown>) {
    if (payload?.user_id) {
      const userId = String(payload.user_id);
      const onlineAt = typeof payload.online_at === 'string' ? payload.online_at : new Date().toISOString();
      const normalizedPayload = {
        ...payload,
        user_id: userId,
        online_at: onlineAt,
      };

      this.trackedPresenceUserId = userId;
      this.trackedPresence[userId] = [normalizedPayload];

      if (this.name === 'online-users') {
        const { error } = await callPresenceEndpoint(
          jsonBody('POST', {
            onlineAt: normalizedPayload.online_at,
          })
        );

        if (!error) {
          this.ensurePresenceHeartbeat();
          await this.syncPresenceState();
          return;
        }
      }
    }

    this.emitPresence();
  }

  presenceState() {
    return this.trackedPresence;
  }

  unsubscribe() {
    if (this.changePollIntervalId !== null) {
      window.clearInterval(this.changePollIntervalId);
      this.changePollIntervalId = null;
    }

    if (this.presenceSyncIntervalId !== null) {
      window.clearInterval(this.presenceSyncIntervalId);
      this.presenceSyncIntervalId = null;
    }

    if (this.presenceHeartbeatIntervalId !== null) {
      window.clearInterval(this.presenceHeartbeatIntervalId);
      this.presenceHeartbeatIntervalId = null;
    }

    if (this.visibilityListener !== null && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityListener);
      this.visibilityListener = null;
    }

    if (this.name === 'online-users' && this.trackedPresenceUserId) {
      void callPresenceEndpoint(jsonBody('DELETE'));
      delete this.trackedPresence[this.trackedPresenceUserId];
      this.trackedPresenceUserId = undefined;
    }

    for (const callback of this.unsubscribeCallbacks) {
      callback();
    }
    this.unsubscribeCallbacks.length = 0;
    this.trackedChangeIds.clear();
  }
}

class CompatQueryBuilder<T = unknown> implements PromiseLike<QueryResponse<T>> {
  private readonly collection: string;
  private readonly operation: CollectionOperation;

  constructor(collection: string) {
    this.collection = collection;
    this.operation = {
      action: 'select',
      filters: [],
      order: null,
      range: null,
      limit: null,
      select: null,
      single: false,
      maybeSingle: false,
      payload: undefined,
    };
  }

  select(columns = '*') {
    this.operation.select = columns;
    return this;
  }

  insert(payload: unknown) {
    this.operation.action = 'insert';
    this.operation.payload = payload;
    return this;
  }

  upsert(payload: unknown) {
    this.operation.action = 'upsert';
    this.operation.payload = payload;
    return this;
  }

  update(payload: unknown) {
    this.operation.action = 'update';
    this.operation.payload = payload;
    return this;
  }

  delete() {
    this.operation.action = 'delete';
    return this;
  }

  eq(column: string, value: unknown) {
    this.operation.filters?.push({ type: 'eq', column, value });
    return this;
  }

  in(column: string, value: unknown[]) {
    this.operation.filters?.push({ type: 'in', column, value });
    return this;
  }

  or(expression: string) {
    this.operation.filters?.push({ type: 'or', expression });
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.operation.order = {
      column,
      ascending: options?.ascending !== false,
    };
    return this;
  }

  range(from: number, to: number) {
    this.operation.range = { from, to };
    return this;
  }

  limit(limit: number) {
    this.operation.limit = limit;
    return this;
  }

  single() {
    this.operation.single = true;
    return this;
  }

  maybeSingle() {
    this.operation.maybeSingle = true;
    return this;
  }

  private async execute() {
    const response = await fetch(`/api/internal/collection/${encodeURIComponent(this.collection)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(this.operation),
    });

    return toCompatResponse<T>(response);
  }

  then<TResult1 = QueryResponse<T>, TResult2 = never>(
    onfulfilled?: ((value: QueryResponse<T>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

export const getClient = () => appClient;

export const useAppClient = () => appClient;

export const useUserSession = () => {
  const [session, setSession] = useState<SessionPayload['session']>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    fetchSession()
      .then((result) => {
        if (!active) {
          return;
        }

        setSession(result.session);
        setLoading(false);
      })
      .catch(() => {
        if (!active) {
          return;
        }

        setSession(null);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return { session, loading };
};

export const appClient = {
  useAppClient,
  useUserSession,
  auth: {
    async getSession() {
      const { session, error } = await fetchSession();
      return {
        data: { session },
        error,
      };
    },
    async getUser() {
      const { session, error } = await fetchSession();
      return {
        data: { user: session?.user ?? null },
        error,
      };
    },
    async signOut() {
      if (typeof window !== 'undefined' && (window as ClerkWindow).Clerk) {
        await (window as ClerkWindow).Clerk?.signOut();
      }
      return { error: null };
    },
  },
  from<T = unknown>(collection: string) {
    return new CompatQueryBuilder<T>(collection);
  },
  notifications: {
    async publish(payload: {
      receiverId: string;
      type: string;
      title: string;
      body?: string;
      url?: string;
    }) {
      const response = await fetch('/api/internal/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const responsePayload = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          responsePayload?.message || responsePayload?.error || 'Failed to publish notification.'
        );
      }

      return responsePayload;
    },
  },
  channel(name: string) {
    return new CompatChannel(name);
  },
  removeChannel(channel: CompatChannel) {
    channel.unsubscribe();
  },
} as const;

export const handleSignOut = async () => {
  if (typeof window !== 'undefined' && (window as ClerkWindow).Clerk) {
    await (window as ClerkWindow).Clerk?.signOut();
  }
  window.location.href = '/login';
};
