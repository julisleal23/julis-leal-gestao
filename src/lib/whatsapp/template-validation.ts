import type { WhatsAppTemplateTrigger, WhatsAppTemplateVariable } from "@/types/database";

const TRIGGERS: WhatsAppTemplateTrigger[] = [
  "manual", "parcela_vencendo", "reuniao_pre_casamento", "entrega_previa", "entrega_final",
];

export interface TemplateInput {
  name?: string;
  label?: string;
  body?: string;
  variables?: WhatsAppTemplateVariable[];
  trigger_type?: WhatsAppTemplateTrigger;
  days_before?: number;
  language?: string;
}

export function countPlaceholders(body: string): number {
  const nums = [...body.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
  return nums.length ? Math.max(...nums) : 0;
}

export function validateTemplateInput(
  raw: Record<string, unknown>,
  creating: boolean
): { value: TemplateInput } | { error: string } {
  const value: TemplateInput = {};

  if (creating || raw.name !== undefined) {
    const name = String(raw.name || "").trim();
    if (!/^[a-z0-9_]{3,60}$/.test(name)) {
      return { error: "Nome técnico inválido: use letras minúsculas, números e _ (ex.: lembrete_ensaio)." };
    }
    value.name = name;
  }
  if (creating || raw.label !== undefined) {
    const label = String(raw.label || "").trim();
    if (!label) return { error: "Dê um nome para o template." };
    value.label = label.slice(0, 80);
  }
  if (creating || raw.body !== undefined) {
    const body = String(raw.body || "").trim();
    if (body.length < 10 || body.length > 1024) return { error: "O texto deve ter entre 10 e 1024 caracteres." };
    value.body = body;
  }
  if (raw.variables !== undefined || creating) {
    const vars = Array.isArray(raw.variables) ? raw.variables : [];
    value.variables = vars.map((v) => ({
      key: String((v as WhatsAppTemplateVariable).key || "").slice(0, 40),
      example: String((v as WhatsAppTemplateVariable).example || "").slice(0, 200),
    }));
  }
  if (value.body !== undefined && value.variables !== undefined) {
    const needed = countPlaceholders(value.body);
    if (value.variables.length !== needed) {
      return { error: `O texto usa ${needed} variável(is) ({{1}}, {{2}}...), mas foram informados ${value.variables.length} exemplos.` };
    }
    if (value.variables.some((v) => !v.example)) return { error: "Preencha um exemplo para cada variável (a Meta exige)." };
  }
  if (raw.trigger_type !== undefined || creating) {
    const trigger = (raw.trigger_type || "manual") as WhatsAppTemplateTrigger;
    if (!TRIGGERS.includes(trigger)) return { error: "Gatilho inválido." };
    value.trigger_type = trigger;
  }
  if (raw.days_before !== undefined) {
    const days = Number(raw.days_before);
    if (!Number.isInteger(days) || days < 0 || days > 30) return { error: "Antecedência deve ser de 0 a 30 dias." };
    value.days_before = days;
  }
  if (raw.language !== undefined) {
    const lang = String(raw.language);
    if (!/^[a-z]{2}(_[A-Z]{2})?$/.test(lang)) return { error: "Idioma inválido." };
    value.language = lang;
  }
  return { value };
}
