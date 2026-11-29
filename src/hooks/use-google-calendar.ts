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

  const connect = useCallback(() => {
    window.location.href = "/api/google-calendar/auth";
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
    fetchEvents,
    createEvent,
    deleteEvent,
    checkStatus,
  };
}
