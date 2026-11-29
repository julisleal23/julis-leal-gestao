"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Heart,
  FileText,
  FileSignature,
  DollarSign,
  Calendar,
  Camera,
  PackageCheck,
  Briefcase,
  FolderOpen,
  BarChart3,
  Settings,
  Menu,
  X,
  LogOut,
  MessageCircle,
} from "lucide-react";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Leads", href: "/leads", icon: Users },
  { name: "Clientes", href: "/clientes", icon: UserCheck },
  { name: "Casamentos", href: "/casamentos", icon: Heart },
  { name: "Propostas", href: "/propostas", icon: FileText },
  { name: "Contratos", href: "/contratos", icon: FileSignature },
  { name: "Financeiro", href: "/financeiro", icon: DollarSign },
  { name: "Agenda", href: "/agenda", icon: Calendar },
  { name: "Produção", href: "/producao", icon: Camera },
  { name: "Equipe", href: "/equipe", icon: Briefcase },
  { name: "Arquivos", href: "/arquivos", icon: FolderOpen },
  { name: "Entregas", href: "/entregas", icon: PackageCheck },
  { name: "WhatsApp", href: "/whatsapp", icon: MessageCircle },
  { name: "Relatórios", href: "/relatorios", icon: BarChart3 },
];

const bottomNavigation = [
  { name: "Configurações", href: "/configuracoes", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  const navContent = (
    <>
      <div className="flex h-16 items-center gap-3 px-6 border-b border-neutral-800">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white font-bold text-sm">
          JL
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-semibold text-white">
            Julis Leal
          </span>
          <span className="text-[11px] text-neutral-400">Gestão</span>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        {navigation.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-brand-600/20 text-brand-400"
                  : "text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
              )}
            >
              <item.icon
                className={cn(
                  "h-[18px] w-[18px] shrink-0",
                  active ? "text-brand-400" : "text-neutral-500 group-hover:text-neutral-300"
                )}
              />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-neutral-800 px-3 py-3 space-y-0.5">
        {bottomNavigation.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-brand-600/20 text-brand-400"
                  : "text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
              )}
            >
              <item.icon className="h-[18px] w-[18px] shrink-0 text-neutral-500 group-hover:text-neutral-300" />
              {item.name}
            </Link>
          );
        })}
        <button
          onClick={async () => {
            const supabase = createClient();
            await supabase.auth.signOut();
            window.location.href = "/login";
          }}
          className="group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200 transition-colors"
        >
          <LogOut className="h-[18px] w-[18px] shrink-0 text-neutral-500 group-hover:text-neutral-300" />
          Sair
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile toggle */}
      <button
        onClick={() => setMobileOpen(!mobileOpen)}
        className="fixed left-4 top-4 z-50 rounded-lg bg-neutral-900 p-2 text-neutral-400 shadow-lg lg:hidden"
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-neutral-900 transition-transform lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {navContent}
      </aside>
    </>
  );
}
