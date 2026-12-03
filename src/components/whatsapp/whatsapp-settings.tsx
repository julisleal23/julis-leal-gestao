"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Loader2, RefreshCw, Send, Wifi, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatCurrency } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { DEFAULT_PRICING, PRICING_SETTINGS_KEY, type WhatsAppPricing } from "@/lib/whatsapp/pricing";
import { WhatsAppTemplatesSettings } from "./whatsapp-templates-settings";
import { AiProfileSettings } from "./ai-profile-settings";

interface StatusResponse {
  ready: boolean;
  vars: Record<string, boolean>;
  phone: {
    display_phone_number?: string;
    verified_name?: string;
    quality_rating?: string;
    platform_type?: string;
    code_verification_status?: string;
  } | null;
  phone_error: string | null;
  webhook_url: string;
  stats: {
    last_webhook_at: string | null;
    failed_webhooks: number;
    queued_messages: number;
    failed_messages_this_month: number;
    month: { by_category: Record<string, { count: number; cost: number }>; total_brl: number };
    pricing: WhatsAppPricing;
  } | null;
}

const VAR_HELP: Record<string, string> = {
  WHATSAPP_ACCESS_TOKEN: "Token permanente do usuário do sistema",
  WHATSAPP_PHONE_NUMBER_ID: "Identificação do número de telefone",
  WHATSAPP_BUSINESS_ACCOUNT_ID: "Identificação da conta do WhatsApp Business",
  WHATSAPP_VERIFY_TOKEN: "Senha que você inventa para o webhook",
  META_APP_SECRET: "Chave secreta do app (assina o webhook)",
  ANTHROPIC_API_KEY: "Chave da IA que sugere respostas",
  SUPABASE_SERVICE_ROLE_KEY: "Já usada pela Agenda (banco de dados)",
};

const CATEGORY_LABELS: Record<string, string> = {
  service: "Respostas (serviço)",
  utility: "Utilidade (lembretes)",
  marketing: "Marketing",
  authentication: "Autenticação",
};

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium text-brand-600 hover:underline">
      {children} <ExternalLink className="h-3 w-3" />
    </a>
  );
}

export function WhatsAppSettings() {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [testPhone, setTestPhone] = useState("");
  const [testing, setTesting] = useState<"connection" | "message" | "subscribe" | "queue" | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pricing, setPricing] = useState<WhatsAppPricing>(DEFAULT_PRICING);
  const [pricingSaved, setPricingSaved] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/whatsapp/status");
      if (!res.ok) throw new Error("status indisponível");
      const data = (await res.json()) as StatusResponse;
      setStatus(data);
      if (data.stats?.pricing) setPricing(data.stats.pricing);
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function runAction(kind: "connection" | "message" | "subscribe" | "queue") {
    setTesting(kind);
    setTestResult(null);
    try {
      const url = kind === "subscribe" ? "/api/whatsapp/subscribe" : kind === "queue" ? "/api/whatsapp/cron" : "/api/whatsapp/test";
      const body = kind === "connection" || kind === "message" ? JSON.stringify({ mode: kind, to: testPhone }) : undefined;
      const res = await fetch(url, { method: "POST", headers: body ? { "Content-Type": "application/json" } : undefined, body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro");
      const text =
        kind === "connection"
          ? `Conectado ao número ${data.phone?.display_phone_number || ""} (${data.phone?.verified_name || "sem nome verificado"}).`
          : kind === "message"
            ? data.used_template
              ? `Template de teste enviado (janela fechada). Custo estimado ${formatCurrency(data.estimated_cost_brl || 0)}.`
              : "Mensagem de teste enviada. Confira no celular."
            : kind === "subscribe"
              ? `App inscrito nos webhooks da conta. Apps inscritos: ${(data.apps || []).map((a: { name?: string }) => a.name).filter(Boolean).join(", ") || "—"}.`
              : `Fila reprocessada: ${data.retry?.webhooks ?? 0} webhook(s) e ${data.retry?.messages ?? 0} mensagem(ns).`;
      setTestResult({ ok: true, text });
      load();
    } catch (err) {
      setTestResult({ ok: false, text: err instanceof Error ? err.message : "Erro" });
    } finally {
      setTesting(null);
    }
  }

  async function savePricing() {
    const supabase = createClient();
    await supabase.from("settings").upsert(
      { key: PRICING_SETTINGS_KEY, value: JSON.stringify(pricing), updated_at: new Date().toISOString() },
      { onConflict: "key" }
    );
    setPricingSaved(true);
    setTimeout(() => setPricingSaved(false), 2000);
  }

  function copyWebhook() {
    if (!status) return;
    navigator.clipboard.writeText(status.webhook_url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div id="whatsapp" className="space-y-4 rounded-lg border border-neutral-200 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-neutral-900">WhatsApp Business (API oficial da Meta)</p>
          <p className="text-xs text-neutral-500">Caixa de entrada, sugestões da IA e lembretes por template de utilidade</p>
        </div>
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin text-neutral-400" />
        ) : (
          <span className={cn(
            "rounded-full px-3 py-1 text-xs font-medium",
            status?.ready ? "border border-green-200 bg-green-50 text-green-700" : "bg-neutral-100 text-neutral-600"
          )}>
            {status?.ready ? "Conectado" : "Não conectado"}
          </span>
        )}
      </div>

      {status && (
        <>
          {/* Variáveis */}
          <div className="grid gap-1.5 sm:grid-cols-2">
            {Object.entries(status.vars).map(([key, ok]) => (
              <div key={key} className="flex items-start gap-2 rounded-md bg-neutral-50 px-2.5 py-1.5">
                {ok ? <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-600" /> : <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />}
                <div className="min-w-0">
                  <p className="truncate font-mono text-[11px] text-neutral-800">{key}</p>
                  <p className="text-[11px] text-neutral-500">{VAR_HELP[key]}</p>
                </div>
              </div>
            ))}
          </div>

          {status.phone && (
            <div className="rounded-md bg-green-50 px-3 py-2 text-xs text-green-800">
              Número {status.phone.display_phone_number} · {status.phone.verified_name}
              {status.phone.quality_rating && ` · qualidade ${status.phone.quality_rating}`}
              {status.phone.platform_type && ` · ${status.phone.platform_type}`}
            </div>
          )}
          {status.phone_error && (
            <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">Meta respondeu: {status.phone_error}</div>
          )}

          {/* Webhook */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-neutral-700">URL do webhook (cole no painel do app na Meta)</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-md bg-neutral-100 px-2.5 py-1.5 text-[11px] text-neutral-800">{status.webhook_url}</code>
              <Button size="sm" variant="outline" onClick={copyWebhook}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            </div>
            {status.stats && (
              <p className="text-[11px] text-neutral-500">
                Último aviso recebido da Meta:{" "}
                {status.stats.last_webhook_at ? new Date(status.stats.last_webhook_at).toLocaleString("pt-BR") : "nenhum ainda"}
                {status.stats.failed_webhooks > 0 && ` · ${status.stats.failed_webhooks} com erro aguardando nova tentativa`}
                {status.stats.queued_messages > 0 && ` · ${status.stats.queued_messages} mensagem(ns) na fila`}
              </p>
            )}
          </div>

          {/* Testes */}
          <div className="space-y-2 rounded-md border border-neutral-200 p-3">
            <p className="text-xs font-medium text-neutral-700">Testes</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={!!testing} onClick={() => runAction("connection")}>
                {testing === "connection" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wifi className="h-3.5 w-3.5" />}
                Testar conexão
              </Button>
              <Button size="sm" variant="outline" disabled={!!testing} onClick={() => runAction("subscribe")}>
                {testing === "subscribe" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                Inscrever app nos webhooks
              </Button>
              <Button size="sm" variant="outline" disabled={!!testing} onClick={() => runAction("queue")}>
                {testing === "queue" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                Reprocessar fila
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="Outro número seu, com DDD"
                className="min-w-0 flex-1 rounded-lg border border-neutral-300 px-3 py-1.5 text-sm focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              <Button size="sm" disabled={!!testing || testPhone.replace(/\D/g, "").length < 10} onClick={() => runAction("message")}>
                {testing === "message" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Enviar mensagem de teste
              </Button>
            </div>
            <p className="text-[11px] text-neutral-500">
              Se esse número escreveu para a empresa nas últimas 24h, o teste é texto grátis. Se não, vai o template padrão da Meta (hello_world, em inglês), com custo de cerca de R$ 0,04.
            </p>
            {testResult && (
              <p className={cn("rounded-md px-3 py-2 text-xs", testResult.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700")}>
                {testResult.text}
              </p>
            )}
          </div>
        </>
      )}

      {/* Passo a passo */}
      <details className="rounded-md border border-neutral-200 p-3" open={!status?.ready}>
        <summary className="cursor-pointer text-sm font-medium text-neutral-900">Passo a passo na Meta (português simples)</summary>
        <ol className="mt-3 list-decimal space-y-2.5 pl-5 text-xs leading-relaxed text-neutral-700">
          <li>
            <b>Atualize o WhatsApp Business do celular</b> (versão 2.24.17 ou mais nova). O número precisa estar no app WhatsApp <b>Business</b>, não no WhatsApp pessoal.
          </li>
          <li>
            <b>Portfólio empresarial na Meta:</b> entre em <ExtLink href="https://business.facebook.com">business.facebook.com</ExtLink> com sua conta e confira se existe o portfólio da Julis Leal Fotografia. Faça a verificação da empresa (CNPJ) em Configurações do negócio &gt; Central de segurança: ela libera limites maiores e evita bloqueios.
          </li>
          <li>
            <b>Conectar o número sem perder o app (coexistência):</b> a Meta só libera esse modo pela tela de &ldquo;Inscrição incorporada&rdquo; de um parceiro oficial (Tech Provider ou BSP). No parceiro escolhido, escolha <i>conectar o app WhatsApp Business existente</i>, leia o QR code com o celular e aceite compartilhar o histórico (até 6 meses). Os aparelhos conectados (WhatsApp Web, computador) são desconectados; o celular principal continua funcionando. Depois de conectar, abra o app no celular pelo menos a cada 14 dias.
            {" "}Documentação: <ExtLink href="https://developers.facebook.com/docs/whatsapp/embedded-signup/custom-flows/onboarding-business-app-users">coexistência na Meta</ExtLink>.
          </li>
          <li>
            <b>Criar o app do sistema:</b> em <ExtLink href="https://developers.facebook.com/apps">developers.facebook.com/apps</ExtLink> clique em Criar app, tipo <i>Empresa</i>, ligado ao seu portfólio. Adicione o produto <i>WhatsApp</i>.
          </li>
          <li>
            <b>Token permanente:</b> em Configurações do negócio &gt; Usuários &gt; <i>Usuários do sistema</i>, crie um usuário Administrador, dê acesso total ao app e à conta do WhatsApp, e gere um token sem validade com as permissões <code>whatsapp_business_messaging</code> e <code>whatsapp_business_management</code>. Esse é o <code>WHATSAPP_ACCESS_TOKEN</code>.
          </li>
          <li>
            <b>Identificações:</b> no app, em WhatsApp &gt; Configuração da API, copie a <i>Identificação do número de telefone</i> (<code>WHATSAPP_PHONE_NUMBER_ID</code>) e a <i>Identificação da conta do WhatsApp Business</i> (<code>WHATSAPP_BUSINESS_ACCOUNT_ID</code>).
          </li>
          <li>
            <b>Chave secreta:</b> no app, em Configurações do app &gt; Básico, clique em Mostrar na <i>Chave secreta do app</i> (<code>META_APP_SECRET</code>).
          </li>
          <li>
            <b>Senha do webhook:</b> invente uma frase longa sem espaços (ex.: <code>julis-casamentos-2027-xyz</code>). Ela é o <code>WHATSAPP_VERIFY_TOKEN</code>.
          </li>
          <li>
            <b>Netlify:</b> em <ExtLink href="https://app.netlify.com">app.netlify.com</ExtLink> &gt; site julis-leal-gestao &gt; Site configuration &gt; Environment variables, adicione as 6 variáveis (as 5 acima e a <code>ANTHROPIC_API_KEY</code>) e faça um novo deploy.
          </li>
          <li>
            <b>Webhook:</b> no app, em WhatsApp &gt; Configuração, cole a URL do webhook acima e a mesma senha do passo 8, clique em Verificar e salvar, e assine os campos <code>messages</code>, <code>smb_message_echoes</code>, <code>history</code>, <code>smb_app_state_sync</code>, <code>message_template_status_update</code> e <code>template_category_update</code>. Depois clique aqui em <i>Inscrever app nos webhooks</i>.
          </li>
          <li>
            <b>Testar:</b> clique em <i>Testar conexão</i>; mande uma mensagem do seu celular pessoal para o número da empresa e veja se aparece em WhatsApp no menu; responda pelo sistema.
          </li>
          <li>
            <b>Templates de lembrete:</b> abaixo, revise os textos e clique em <i>Aprovar texto e enviar para a Meta</i>. Quando a Meta aprovar, ligue a automação só dos que quiser. Tabela oficial de preços: <ExtLink href="https://developers.facebook.com/docs/whatsapp/pricing">preços da Meta</ExtLink>.
          </li>
        </ol>
      </details>

      {/* Custos */}
      <details className="rounded-md border border-neutral-200 p-3">
        <summary className="cursor-pointer text-sm font-medium text-neutral-900">
          Custos do mês {status?.stats ? `· ${formatCurrency(status.stats.month.total_brl)} estimado` : ""}
        </summary>
        <div className="mt-3 space-y-3">
          {status?.stats && (
            <div className="grid gap-2 sm:grid-cols-2">
              {Object.entries(status.stats.month.by_category).map(([cat, v]) => (
                <div key={cat} className="rounded-md bg-neutral-50 px-3 py-2 text-xs">
                  <p className="text-neutral-500">{CATEGORY_LABELS[cat] || cat}</p>
                  <p className="font-medium text-neutral-900">{v.count} msg · {formatCurrency(v.cost)}</p>
                </div>
              ))}
              {Object.keys(status.stats.month.by_category).length === 0 && (
                <p className="text-xs text-neutral-500">Nenhuma mensagem enviada pelo sistema neste mês.</p>
              )}
            </div>
          )}
          <p className="text-[11px] text-neutral-500">
            Valores em R$ por mensagem entregue (tabela da Meta para números do Brasil). Respostas dentro de 24h da última mensagem da cliente são grátis até {pricing.free_service_per_month} por mês; mensagens enviadas pelo app no celular são sempre grátis. Quando a Meta informa a categoria real no aviso de entrega, o sistema usa a categoria dela.
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {(["utility", "service", "marketing", "authentication"] as const).map((k) => (
              <label key={k} className="space-y-1 text-[11px] text-neutral-600">
                <span>{CATEGORY_LABELS[k]}</span>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  value={pricing[k]}
                  onChange={(e) => setPricing({ ...pricing, [k]: Number(e.target.value) })}
                  className="w-full rounded-md border border-neutral-300 px-2 py-1 text-sm"
                />
              </label>
            ))}
            <label className="space-y-1 text-[11px] text-neutral-600">
              <span>Respostas grátis por mês</span>
              <input
                type="number"
                min="0"
                value={pricing.free_service_per_month}
                onChange={(e) => setPricing({ ...pricing, free_service_per_month: Number(e.target.value) })}
                className="w-full rounded-md border border-neutral-300 px-2 py-1 text-sm"
              />
            </label>
          </div>
          <Button size="sm" variant="outline" onClick={savePricing}>
            {pricingSaved ? <Check className="h-3.5 w-3.5" /> : null} Salvar tabela de preços
          </Button>
        </div>
      </details>

      <AiProfileSettings />
      <WhatsAppTemplatesSettings />
    </div>
  );
}
