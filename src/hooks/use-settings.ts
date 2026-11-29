"use client";

import { useState, useCallback, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

export interface CompanyProfile {
  name: string;
  legal_name: string;
  cnpj: string;
  email: string;
  phone: string;
  whatsapp: string;
  instagram: string;
  website: string;
  address: string;
  city: string;
  state: string;
  cep: string;
  logo_url: string;
}

export interface NotificationSettings {
  email_new_lead: boolean;
  email_payment_received: boolean;
  email_contract_signed: boolean;
  email_delivery_due: boolean;
  whatsapp_reminders: boolean;
  reminder_days_before: number;
}

export interface AppearanceSettings {
  primary_color: string;
  sidebar_style: "dark" | "light";
  compact_mode: boolean;
}

const DEFAULT_COMPANY: CompanyProfile = {
  name: "Julis Leal Fotografia",
  legal_name: "",
  cnpj: "",
  email: "",
  phone: "",
  whatsapp: "",
  instagram: "@julislealfotografia",
  website: "",
  address: "",
  city: "",
  state: "",
  cep: "",
  logo_url: "",
};

const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  email_new_lead: true,
  email_payment_received: true,
  email_contract_signed: true,
  email_delivery_due: true,
  whatsapp_reminders: false,
  reminder_days_before: 3,
};

const DEFAULT_APPEARANCE: AppearanceSettings = {
  primary_color: "#2554b8",
  sidebar_style: "dark",
  compact_mode: false,
};

export function useSettings() {
  const [company, setCompany] = useState<CompanyProfile>(DEFAULT_COMPANY);
  const [notifications, setNotifications] = useState<NotificationSettings>(DEFAULT_NOTIFICATIONS);
  const [appearance, setAppearance] = useState<AppearanceSettings>(DEFAULT_APPEARANCE);
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("settings")
      .select("key, value")
      .in("key", ["company_profile", "notification_settings", "appearance_settings"]);

    if (!error && data) {
      for (const row of data) {
        try {
          const val = JSON.parse(row.value);
          if (row.key === "company_profile") setCompany({ ...DEFAULT_COMPANY, ...val });
          if (row.key === "notification_settings") setNotifications({ ...DEFAULT_NOTIFICATIONS, ...val });
          if (row.key === "appearance_settings") setAppearance({ ...DEFAULT_APPEARANCE, ...val });
        } catch { /* skip invalid JSON */ }
      }
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const saveSetting = useCallback(async (key: string, value: unknown) => {
    const json = JSON.stringify(value);
    const { error } = await supabase
      .from("settings")
      .upsert({ key, value: json, updated_at: new Date().toISOString() }, { onConflict: "key" });
    return !error;
  }, [supabase]);

  const updateCompany = useCallback(async (data: Partial<CompanyProfile>) => {
    const updated = { ...company, ...data };
    setCompany(updated);
    await saveSetting("company_profile", updated);
  }, [company, saveSetting]);

  const updateNotifications = useCallback(async (data: Partial<NotificationSettings>) => {
    const updated = { ...notifications, ...data };
    setNotifications(updated);
    await saveSetting("notification_settings", updated);
  }, [notifications, saveSetting]);

  const updateAppearance = useCallback(async (data: Partial<AppearanceSettings>) => {
    const updated = { ...appearance, ...data };
    setAppearance(updated);
    await saveSetting("appearance_settings", updated);
  }, [appearance, saveSetting]);

  return {
    company,
    notifications,
    appearance,
    loading,
    updateCompany,
    updateNotifications,
    updateAppearance,
    refetch: fetchSettings,
  };
}
