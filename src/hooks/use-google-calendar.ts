"use client";

import { useState, useCallback, useEffect } from "react";

interface GoogleCalendarStatus {
  connected: boolean;
  email: string | null;
  loading: boolean;
}

interface SyncResult {
  pushed: number;
  pulled: number;
  updated: number;
  deleted: number;
  message: string;
  retry?: boolean;
  error?: string;
  errors?: string[];
}

export function useGoogleCalendar() {
  const [status, setStatus] = useState<GoogleCalendarStatus>({
    connected: false,
    email: null,
    loading: true,
  });

  const checkStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/google-calendar/status");
      const data = await res.json();
      setStatus({ connected: data.connected, email: data.email || null, loading: false });
    } catch {
      setStatus({ connected: false, email: null, loading: false });
    }
  }, []);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const [connectError, setConnectError] = useState<string | null>(null);

  const connect = useCallback(async () => {
    setConnectError(null);
    try {
      const res = await fetch("/api/google-calendar/auth");
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        setConnectError(data.error || "Erro ao iniciar conexão");
      }
    } catch {
      setConnectError("Erro de conexão com o servidor");
    }
  }, []);

  const sync = useCallback(async (full?: boolean): Promise<SyncResult | null> => {
    try {
      const url = full ? "/api/google-calendar/sync?full=1" : "/api/google-calendar/sync";
      const res = await fetch(url, { method: "POST" });
      const data = await res.json();
      if (data.retry) {
        const res2 = await fetch("/api/google-calendar/sync", { method: "POST" });
        return await res2.json();
      }
      return data;
    } catch {
      return null;
    }
  }, []);

  const createEvent = useCallback(async (event: {
    title: string;
    description?: string;
    category: string;
    start_date: string;
    end_date?: string;
    start_time?: string;
    end_time?: string;
    all_day?: boolean;
    location?: string;
    local_id?: string;
  }) => {
    try {
      const res = await fetch("/api/google-calendar/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(event),
      });
      return await res.json();
    } catch {
      return null;
    }
  }, []);

  const updateEvent = useCallback(async (event: {
    google_event_id: string;
    local_id?: string;
    title: string;
    description?: string;
    category: string;
    start_date: string;
    end_date?: string;
    start_time?: string;
    end_time?: string;
    all_day?: boolean;
    location?: string;
  }) => {
    try {
      const res = await fetch("/api/google-calendar/events", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(event),
      });
      return await res.json();
    } catch {
      return null;
    }
  }, []);

  const deleteEvent = useCallback(async (googleEventId: string, localId?: string) => {
    try {
      const params = new URLSearchParams();
      if (googleEventId) params.set("eventId", googleEventId);
      if (localId) params.set("localId", localId);
      await fetch(`/api/google-calendar/events?${params}`, { method: "DELETE" });
    } catch {
      // silent fail
    }
  }, []);

  return {
    status,
    connect,
    connectError,
    sync,
    createEvent,
    updateEvent,
    deleteEvent,
    checkStatus,
  };
}
