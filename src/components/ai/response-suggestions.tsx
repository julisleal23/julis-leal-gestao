"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Copy, Check, Sparkles, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ResponseSuggestionsProps {
  context: {
    name: string;
    status?: string;
    eventType?: string;
    eventDate?: string;
    venue?: string;
    estimatedValue?: number;
    notes?: string;
    origin?: string;
  };
}

export function ResponseSuggestions({ context }: ResponseSuggestionsProps) {
  const [message, setMessage] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editedText, setEditedText] = useState("");

  async function handleGenerate() {
    if (!message.trim()) return;
    setLoading(true);
    setError(null);
    setSuggestions([]);
    setEditingIndex(null);

    try {
      const res = await fetch("/api/ai/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim(), context }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Erro ao gerar sugestões");
        return;
      }

      setSuggestions(data.suggestions || []);
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  function handleCopy(text: string, index: number) {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  }

  function handleEdit(index: number) {
    setEditingIndex(index);
    setEditedText(suggestions[index]);
  }

  function handleSaveEdit(index: number) {
    setSuggestions((prev) =>
      prev.map((s, i) => (i === index ? editedText : s))
    );
    setEditingIndex(null);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium text-neutral-700">
        <Sparkles className="h-4 w-4 text-brand-500" />
        Assistente de resposta
      </div>

      <Textarea
        id="client_message"
        name="client_message"
        label=""
        placeholder="Cole aqui a mensagem do cliente..."
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />

      <Button
        type="button"
        size="sm"
        onClick={handleGenerate}
        disabled={loading || !message.trim()}
      >
        {loading ? (
          <>
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            Gerando...
          </>
        ) : (
          <>
            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
            Gerar sugestões
          </>
        )}
      </Button>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-neutral-500">
            Escolha, edite e copie:
          </p>
          {suggestions.map((suggestion, i) => (
            <div
              key={i}
              className="group rounded-lg border border-neutral-200 bg-white p-3 transition-colors hover:border-brand-300"
            >
              {editingIndex === i ? (
                <div className="space-y-2">
                  <textarea
                    value={editedText}
                    onChange={(e) => setEditedText(e.target.value)}
                    className="w-full rounded-lg border border-neutral-300 p-2 text-sm focus:border-brand-400 focus:outline-none"
                    rows={3}
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleSaveEdit(i)}
                    >
                      Salvar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingIndex(null)}
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <p className="flex-1 text-sm text-neutral-800 whitespace-pre-wrap">
                    {suggestion}
                  </p>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => handleEdit(i)}
                      className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
                      title="Editar"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(suggestion, i)}
                      className={cn(
                        "rounded p-1 transition-colors",
                        copiedIndex === i
                          ? "text-emerald-500"
                          : "text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
                      )}
                      title="Copiar"
                    >
                      {copiedIndex === i ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
