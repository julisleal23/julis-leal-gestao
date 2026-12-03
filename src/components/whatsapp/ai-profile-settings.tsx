"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, FlaskConical, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { AI_PROFILE_SETTINGS_KEY, parseAiProfile, type AiProfile } from "@/lib/whatsapp/ai-profile";

const fieldClass = "w-full rounded-md border border-neutral-300 px-2.5 py-1.5 text-xs focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20";

export function AiProfileSettings() {
  const supabase = useMemo(() => createClient(), []);
  const [profile, setProfile] = useState<AiProfile | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    supabase.from("settings").select("value").eq("key", AI_PROFILE_SETTINGS_KEY).maybeSingle()
      .then(({ data }) => setProfile(parseAiProfile(data?.value)));
  }, [supabase]);

  async function save(next: AiProfile) {
    setProfile(next);
    await supabase.from("settings").upsert(
      { key: AI_PROFILE_SETTINGS_KEY, value: JSON.stringify(next), updated_at: new Date().toISOString() },
      { onConflict: "key" }
    );
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  if (!profile) return null;

  return (
    <details className="rounded-md border border-neutral-200 p-3">
      <summary className="cursor-pointer text-sm font-medium text-neutral-900">IA de sugestões: tom, tabela e condições</summary>
      <div className="mt-3 space-y-3">
        <p className="text-[11px] leading-relaxed text-neutral-500">
          A IA só sugere: toda resposta passa pela sua aprovação antes de sair. Ela usa a tabela de propostas da aba Pacotes
          (2027/2028), as condições abaixo e estas regras fixas: tom premium e personalizado, primeira mensagem só com saudação,
          nunca citar o nome do local do evento e nunca chamar a proposta de pacote genérico.
        </p>
        <label className="block space-y-1 text-[11px] text-neutral-600">
          <span>Base da marca</span>
          <input value={profile.base_city} onChange={(e) => setProfile({ ...profile, base_city: e.target.value })} className={fieldClass} />
        </label>
        <label className="block space-y-1 text-[11px] text-neutral-600">
          <span>Condições comerciais atuais (sinal, parcelamento, prazos, deslocamento, validade da proposta)</span>
          <textarea
            value={profile.conditions}
            onChange={(e) => setProfile({ ...profile, conditions: e.target.value })}
            rows={4}
            placeholder={"Ex.: Reserva da data com sinal de 30% na assinatura.\nSaldo parcelado até 30 dias antes do casamento.\nDeslocamento incluso até X km de Osasco."}
            className={fieldClass}
          />
          <span className="block text-neutral-400">Enquanto estiver vazio, a IA não fala de condições e diz que envia os detalhes com a proposta.</span>
        </label>
        <label className="block space-y-1 text-[11px] text-neutral-600">
          <span>Ajustes de tom (o que a IA deve fazer ou evitar)</span>
          <textarea
            value={profile.tone_notes}
            onChange={(e) => setProfile({ ...profile, tone_notes: e.target.value })}
            rows={3}
            placeholder="Ex.: Prefiro 'investimento' a 'valor'. Evitar 'super'. Falar 'vocês' quando for o casal."
            className={fieldClass}
          />
        </label>
        <Button size="sm" variant="outline" onClick={() => save(profile)}>
          {saved ? <Check className="h-3.5 w-3.5" /> : null} Salvar perfil da IA
        </Button>

        <div className="space-y-1.5 rounded-md bg-neutral-50 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-neutral-800">Exemplos reais aprovados ({profile.examples.length}/12)</p>
            <Link href="/whatsapp/laboratorio" className="flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:underline">
              <FlaskConical className="h-3.5 w-3.5" /> Abrir laboratório de tom
            </Link>
          </div>
          {profile.examples.length === 0 && (
            <p className="text-[11px] text-neutral-500">Nenhum ainda. No laboratório, marque as suas melhores respostas reais como exemplo.</p>
          )}
          {profile.examples.map((ex, i) => (
            <div key={i} className="flex items-start gap-2 rounded-md bg-white p-2 text-[11px]">
              <div className="min-w-0 flex-1">
                <p className="text-neutral-500">Cliente: {ex.client}</p>
                <p className="text-neutral-800">Julis: {ex.reply}</p>
              </div>
              <button
                onClick={() => save({ ...profile, examples: profile.examples.filter((_, j) => j !== i) })}
                className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-red-600"
                aria-label="Remover exemplo"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </details>
  );
}
