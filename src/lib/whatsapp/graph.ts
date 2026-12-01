export const GRAPH_VERSION = process.env.WHATSAPP_GRAPH_API_VERSION || "v23.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export function getWhatsAppEnv() {
  return {
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN || "",
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || "",
    businessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || "",
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN || "",
    appSecret: process.env.META_APP_SECRET || "",
  };
}

export function canSend(): boolean {
  const env = getWhatsAppEnv();
  return !!(env.accessToken && env.phoneNumberId);
}

// Temporary Meta failures worth retrying (rate limits, transient server errors).
const RETRYABLE_CODES = new Set([1, 2, 4, 17, 341, 80007, 130429, 131000, 131016, 131056, 133004]);

const FRIENDLY_ERRORS: Record<number, string> = {
  131047: "Janela de 24h fechada: a cliente não escreveu nas últimas 24 horas. Use um template de utilidade.",
  131026: "Mensagem não entregue: o número pode não ter WhatsApp ou não aceitou os termos.",
  131051: "Tipo de mensagem não suportado.",
  132000: "Quantidade de variáveis do template não confere com o aprovado na Meta.",
  132001: "Template não existe na Meta ou ainda não foi aprovado.",
  132015: "Template pausado pela Meta por baixa qualidade.",
  132016: "Template desativado pela Meta.",
  131048: "Limite anti-spam da Meta atingido para este número. Aguarde antes de enviar de novo.",
  130429: "Limite de envio por segundo atingido. Nova tentativa automática.",
  190: "Token de acesso expirado ou inválido (WHATSAPP_ACCESS_TOKEN).",
  10: "Permissão negada: o token não tem acesso a este número.",
  200: "Permissão negada: o token não tem acesso a este número.",
};

export class WhatsAppApiError extends Error {
  status: number;
  code: number | null;
  retryable: boolean;
  details: unknown;

  constructor(message: string, opts: { status: number; code: number | null; retryable: boolean; details?: unknown }) {
    super(message);
    this.name = "WhatsAppApiError";
    this.status = opts.status;
    this.code = opts.code;
    this.retryable = opts.retryable;
    this.details = opts.details;
  }
}

interface GraphErrorBody {
  error?: { message?: string; code?: number; error_subcode?: number; error_data?: { details?: string } };
}

async function graphRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { accessToken } = getWhatsAppEnv();
  if (!accessToken) {
    throw new WhatsAppApiError("WHATSAPP_ACCESS_TOKEN não configurado no Netlify.", {
      status: 503, code: null, retryable: false,
    });
  }

  let res: Response;
  try {
    res = await fetch(`${GRAPH_BASE}/${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        ...(init.headers || {}),
      },
    });
  } catch (err) {
    throw new WhatsAppApiError(`Falha de rede ao falar com a Meta: ${err instanceof Error ? err.message : "erro"}`, {
      status: 0, code: null, retryable: true,
    });
  }

  const data = (await res.json().catch(() => ({}))) as T & GraphErrorBody;
  if (!res.ok || data.error) {
    const code = data.error?.code ?? null;
    const detail = data.error?.error_data?.details;
    const message =
      (code !== null && FRIENDLY_ERRORS[code]) ||
      [data.error?.message, detail].filter(Boolean).join(" — ") ||
      `Erro ${res.status} da API do WhatsApp`;
    const retryable = res.status >= 500 || res.status === 429 || (code !== null && RETRYABLE_CODES.has(code));
    throw new WhatsAppApiError(message, { status: res.status, code, retryable, details: data.error });
  }
  return data;
}

export type OutboundPayload =
  | { type: "text"; text: { body: string; preview_url?: boolean } }
  | { type: "document"; document: { link: string; filename?: string; caption?: string } }
  | {
      type: "template";
      template: {
        name: string;
        language: { code: string };
        components?: { type: "body"; parameters: { type: "text"; text: string }[] }[];
      };
    };

export function textPayload(body: string): OutboundPayload {
  return { type: "text", text: { body, preview_url: true } };
}

export function documentPayload(link: string, filename?: string, caption?: string): OutboundPayload {
  return { type: "document", document: { link, filename, caption } };
}

export function templatePayload(name: string, language: string, params: string[]): OutboundPayload {
  return {
    type: "template",
    template: {
      name,
      language: { code: language },
      ...(params.length > 0 && {
        components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }],
      }),
    },
  };
}

export async function sendWhatsAppMessage(to: string, payload: OutboundPayload): Promise<string | null> {
  const { phoneNumberId } = getWhatsAppEnv();
  if (!phoneNumberId) {
    throw new WhatsAppApiError("WHATSAPP_PHONE_NUMBER_ID não configurado no Netlify.", {
      status: 503, code: null, retryable: false,
    });
  }
  const data = await graphRequest<{ messages?: { id: string }[] }>(`${phoneNumberId}/messages`, {
    method: "POST",
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, ...payload }),
  });
  return data.messages?.[0]?.id || null;
}

export async function markMessageAsRead(wamid: string): Promise<void> {
  const { phoneNumberId } = getWhatsAppEnv();
  await graphRequest(`${phoneNumberId}/messages`, {
    method: "POST",
    body: JSON.stringify({ messaging_product: "whatsapp", status: "read", message_id: wamid }),
  });
}

export interface PhoneNumberInfo {
  id: string;
  display_phone_number?: string;
  verified_name?: string;
  quality_rating?: string;
  code_verification_status?: string;
  platform_type?: string;
  throughput?: { level?: string };
}

export async function getPhoneNumberInfo(): Promise<PhoneNumberInfo> {
  const { phoneNumberId } = getWhatsAppEnv();
  return graphRequest<PhoneNumberInfo>(
    `${phoneNumberId}?fields=display_phone_number,verified_name,quality_rating,code_verification_status,platform_type,throughput`
  );
}

export async function getMediaInfo(mediaId: string): Promise<{ url: string; mime_type?: string }> {
  return graphRequest<{ url: string; mime_type?: string }>(encodeURIComponent(mediaId));
}

const META_MEDIA_HOSTS = [".fbsbx.com", ".facebook.com", ".whatsapp.net", ".fbcdn.net"];

export async function downloadMedia(url: string): Promise<Response> {
  const host = new URL(url).hostname;
  if (!META_MEDIA_HOSTS.some((suffix) => host.endsWith(suffix))) {
    throw new WhatsAppApiError("Endereço de mídia fora dos domínios da Meta", { status: 400, code: null, retryable: false });
  }
  const { accessToken } = getWhatsAppEnv();
  return fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
}

export async function submitTemplateToMeta(template: {
  name: string;
  language: string;
  category: string;
  body: string;
  examples: string[];
}): Promise<{ id: string; status: string; category?: string }> {
  const { businessAccountId } = getWhatsAppEnv();
  if (!businessAccountId) {
    throw new WhatsAppApiError("WHATSAPP_BUSINESS_ACCOUNT_ID não configurado no Netlify.", {
      status: 503, code: null, retryable: false,
    });
  }
  return graphRequest(`${businessAccountId}/message_templates`, {
    method: "POST",
    body: JSON.stringify({
      name: template.name,
      language: template.language,
      category: template.category.toUpperCase(),
      components: [
        {
          type: "BODY",
          text: template.body,
          ...(template.examples.length > 0 && { example: { body_text: [template.examples] } }),
        },
      ],
    }),
  });
}

export async function subscribeAppToWaba(): Promise<boolean> {
  const { businessAccountId } = getWhatsAppEnv();
  if (!businessAccountId) {
    throw new WhatsAppApiError("WHATSAPP_BUSINESS_ACCOUNT_ID não configurado no Netlify.", {
      status: 503, code: null, retryable: false,
    });
  }
  const data = await graphRequest<{ success?: boolean }>(`${businessAccountId}/subscribed_apps`, { method: "POST" });
  return !!data.success;
}

export async function listWabaSubscriptions(): Promise<{ name?: string; id?: string }[]> {
  const { businessAccountId } = getWhatsAppEnv();
  if (!businessAccountId) return [];
  const data = await graphRequest<{ data?: { whatsapp_business_api_data?: { name?: string; id?: string } }[] }>(
    `${businessAccountId}/subscribed_apps`
  );
  return (data.data || []).map((d) => d.whatsapp_business_api_data || {});
}

export async function fetchTemplatesFromMeta(): Promise<
  { id: string; name: string; status: string; category: string; language: string; rejected_reason?: string }[]
> {
  const { businessAccountId } = getWhatsAppEnv();
  if (!businessAccountId) return [];
  const data = await graphRequest<{
    data?: { id: string; name: string; status: string; category: string; language: string; rejected_reason?: string }[];
  }>(`${businessAccountId}/message_templates?fields=id,name,status,category,language,rejected_reason&limit=200`);
  return data.data || [];
}
