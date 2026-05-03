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

type CollectionOperation = {
  action: 'select' | 'insert' | 'update' | 'delete' | 'upsert';
  select?: string | null;
  filters?: CollectionFilter[];
  order?: { column: string; ascending: boolean } | null;
  range?: { from: number; to: number } | null;
  limit?: number | null;
  single?: boolean;
  maybeSingle?: boolean;
  payload?: any;
};

type QueryResponse<T = any> = {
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
  [key: string]: any;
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

const callInternalRpc = async <T>(name: string, args?: Record<string, any>) => {
  const response = await fetch('/api/internal/rpc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, args: args ?? {} }),
  });

  return toCompatResponse<T>(response);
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
    callback: (payload: { new: any }) => void;
  }> = [];
  private readonly presenceHandlers: Array<() => void> = [];
  private readonly unsubscribeCallbacks: Array<() => void> = [];
  private readonly trackedPresence: Record<string, any[]> = {};
  private readonly trackedChangeIds = new Map<string, string[]>();
  private trackedPresenceUserId?: string;
  private presenceSyncIntervalId: number | null = null;
  private presenceHeartbeatIntervalId: number | null = null;
  private changePollIntervalId: number | null = null;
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

  private replacePresenceState(rows: Array<Record<string, any>>) {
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

    const { data, error } = await callInternalRpc<Array<Record<string, any>>>('get_online_users');

    if (error) {
      return;
    }

    this.replacePresenceState(Array.isArray(data) ? data : []);
    this.emitPresence();
  }

  private ensurePresenceSyncInterval() {
    if (this.presenceSyncIntervalId !== null || this.name !== 'online-users') {
      return;
    }

    this.presenceSyncIntervalId = window.setInterval(() => {
      void this.syncPresenceState();
    }, 15000);
  }

  private ensurePresenceHeartbeat() {
    if (this.presenceHeartbeatIntervalId !== null || this.name !== 'online-users' || !this.trackedPresenceUserId) {
      return;
    }

    this.presenceHeartbeatIntervalId = window.setInterval(() => {
      if (!this.trackedPresenceUserId) {
        return;
      }

      void callInternalRpc('track_presence', {
        user_id: this.trackedPresenceUserId,
        online_at: new Date().toISOString(),
      });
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

    this.changeBootstrapPromise = this.bootstrapChangeHandlers().finally(() => {
      this.changeBootstrapPromise = null;

      if (this.changePollIntervalId === null) {
        this.changePollIntervalId = window.setInterval(() => {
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
    eventType: 'postgres_changes' | 'presence',
    config: Record<string, any>,
    callback: (payload?: any) => void
  ) {
    if (eventType === 'postgres_changes') {
      this.changeHandlers.push({
        config: {
          event: config.event,
          table: config.table,
          filter: config.filter,
        },
        callback: callback as (payload: { new: any }) => void,
      });
    }

    if (eventType === 'presence') {
      this.presenceHandlers.push(() => callback());
    }

    return this;
  }

  subscribe(callback?: (status: string) => void) {
    // Change events are synthesized via short polling against internal collection routes.
    // Presence polling (for online-users) continues to work via the RPC endpoint.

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

  async track(payload: Record<string, any>) {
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
        const { error } = await callInternalRpc('track_presence', normalizedPayload);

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

    if (this.name === 'online-users' && this.trackedPresenceUserId) {
      void callInternalRpc('clear_presence', { user_id: this.trackedPresenceUserId });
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

class CompatQueryBuilder<T = any> implements PromiseLike<QueryResponse<T>> {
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

  insert(payload: any) {
    this.operation.action = 'insert';
    this.operation.payload = payload;
    return this;
  }

  upsert(payload: any) {
    this.operation.action = 'upsert';
    this.operation.payload = payload;
    return this;
  }

  update(payload: any) {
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
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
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
      if (typeof window !== 'undefined' && (window as any).Clerk) {
        await (window as any).Clerk.signOut();
      }
      return { error: null };
    },
  },
  from<T = any>(collection: string) {
    return new CompatQueryBuilder<T>(collection);
  },
  async rpc<T = any>(name: string, args?: Record<string, any>) {
    return callInternalRpc<T>(name, args);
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
  if (typeof window !== 'undefined' && (window as any).Clerk) {
    await (window as any).Clerk.signOut();
  }
  window.location.href = '/login';
};
