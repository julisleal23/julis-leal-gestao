"use client";

import { useState, useCallback } from "react";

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

export function useSettings() {
  const [company, setCompany] = useState<CompanyProfile>({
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
  });

  const [notifications, setNotifications] = useState<NotificationSettings>({
    email_new_lead: true,
    email_payment_received: true,
    email_contract_signed: true,
    email_delivery_due: true,
    whatsapp_reminders: false,
    reminder_days_before: 3,
  });

  const [appearance, setAppearance] = useState<AppearanceSettings>({
    primary_color: "#2554b8",
    sidebar_style: "dark",
    compact_mode: false,
  });

  const updateCompany = useCallback((data: Partial<CompanyProfile>) => {
    setCompany((prev) => ({ ...prev, ...data }));
  }, []);

  const updateNotifications = useCallback((data: Partial<NotificationSettings>) => {
    setNotifications((prev) => ({ ...prev, ...data }));
  }, []);

  const updateAppearance = useCallback((data: Partial<AppearanceSettings>) => {
    setAppearance((prev) => ({ ...prev, ...data }));
  }, []);

  return {
    company,
    notifications,
    appearance,
    updateCompany,
    updateNotifications,
    updateAppearance,
  };
}
