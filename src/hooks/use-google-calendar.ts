"use client";

import { useState, useCallback, useEffect } from "react";

interface GoogleCalendarStatus {
  connected: boolean;
  email: string | null;
  loading: boolean;
}

interface GoogleCalendarEvent {
  id: string;
  title: string;
  description: string | null;
  start_date: string;
  end_date: string | null;
  all_day: boolean;
  category: string;
  google_event_id: string;
  synced: boolean;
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

  const sync = useCallback(async (): Promise<SyncResult | null> => {
    try {
      const res = await fetch("/api/google-calendar/sync", { method: "POST" });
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

  const fetchEvents = useCallback(async (timeMin: string, timeMax: string): Promise<GoogleCalendarEvent[]> => {
    try {
      const res = await fetch(
        `/api/google-calendar/events?timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}`
      );
      const data = await res.json();
      return data.events || [];
    } catch {
      return [];
    }
  }, []);

  const createEvent = useCallback(async (event: {
    title: string;
    description?: string;
    category: string;
    start_date: string;
    end_date?: string;
    all_day?: boolean;
    start_time?: string;
    end_time?: string;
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
    all_day?: boolean;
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

  const deleteEvent = useCallback(async (googleEventId: string) => {
    try {
      await fetch(`/api/google-calendar/events?eventId=${encodeURIComponent(googleEventId)}`, {
        method: "DELETE",
      });
    } catch {
      // silent fail
    }
  }, []);

  return {
    status,
    connect,
    connectError,
    sync,
    fetchEvents,
    createEvent,
    updateEvent,
    deleteEvent,
    checkStatus,
  };
}
