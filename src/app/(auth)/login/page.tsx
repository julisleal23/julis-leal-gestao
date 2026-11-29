"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => { setYear(new Date().getFullYear()); }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // TODO: integrate with Supabase Auth
      // For now, redirect to dashboard for development
      window.location.href = "/";
    } catch {
      setError("Erro ao fazer login. Verifique suas credenciais.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white text-xl font-bold shadow-lg">
            JL
          </div>
          <h1 className="mt-5 text-xl font-bold text-neutral-900">
            Julis Leal Gestão
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Acesse sua conta para continuar
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <Input
            id="email"
            label="E-mail"
            type="email"
            placeholder="seu@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />

          <Input
            id="password"
            label="Senha"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full"
            size="lg"
          >
            {loading ? "Entrando..." : "Entrar"}
          </Button>

          <div className="text-center">
            <button
              type="button"
              className="text-sm text-brand-600 hover:text-brand-700 font-medium"
              onClick={() => alert("A recuperação de senha será habilitada após conectar o Supabase Auth.")}
            >
              Esqueceu a senha?
            </button>
          </div>
        </form>

        <div className="mt-8 text-center">
          <p className="text-xs text-neutral-400">
            Julis Leal Fotografia {year ? `© ${year}` : ""}
          </p>
          <p className="mt-1 text-[10px] text-neutral-300">
            Sistema de gestão empresarial
          </p>
        </div>
      </div>
    </div>
  );
}
