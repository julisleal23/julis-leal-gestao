import type { PaymentMethod } from "@/types/database";

export type PaymentCondition =
  | "a_vista"
  | "entrada_parcelas"
  | "pix_parcelado"
  | "cartao"
  | "personalizado";

export interface InstallmentPlan {
  number: number;
  due_date: string;
  amount: number;
  label: string;
}

export interface GenerateInstallmentsOptions {
  totalValue: number;
  condition: PaymentCondition;
  weddingDate: string;
  contractDate?: string;
  pixInstallments?: number;
}

function addMonths(dateStr: string, months: number): string {
  const d = new Date(dateStr + "T12:00:00");
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T12:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function monthsBetween(dateA: string, dateB: string): number {
  const a = new Date(dateA + "T12:00:00");
  const b = new Date(dateB + "T12:00:00");
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
}

export function generateInstallments(opts: GenerateInstallmentsOptions): InstallmentPlan[] {
  const { totalValue, condition, weddingDate, contractDate, pixInstallments } = opts;
  const start = contractDate || new Date().toISOString().slice(0, 10);
  const deadline = addDays(weddingDate, -30);

  if (condition === "a_vista") {
    return [{
      number: 1,
      due_date: start,
      amount: Math.round(totalValue * 100) / 100,
      label: "Pagamento a vista",
    }];
  }

  if (condition === "entrada_parcelas") {
    const entrada = Math.round(totalValue * 0.2 * 100) / 100;
    const remaining = Math.round((totalValue - entrada) * 100) / 100;
    const availableMonths = Math.max(monthsBetween(start, deadline), 1);
    const parcelaValue = Math.round((remaining / availableMonths) * 100) / 100;

    const plans: InstallmentPlan[] = [{
      number: 1,
      due_date: start,
      amount: entrada,
      label: "Entrada (20%)",
    }];

    let total = entrada;
    for (let i = 0; i < availableMonths; i++) {
      const isLast = i === availableMonths - 1;
      const amount = isLast ? Math.round((totalValue - total) * 100) / 100 : parcelaValue;
      total += amount;
      plans.push({
        number: i + 2,
        due_date: addMonths(start, i + 1),
        amount,
        label: `Parcela ${i + 1}/${availableMonths}`,
      });
    }
    return plans;
  }

  if (condition === "pix_parcelado") {
    const numParcels = Math.min(pixInstallments || 15, 15);
    const totalWithSurcharge = Math.round(totalValue * 1.10 * 100) / 100;
    const parcelaValue = Math.round((totalWithSurcharge / numParcels) * 100) / 100;

    const plans: InstallmentPlan[] = [];
    let total = 0;
    for (let i = 0; i < numParcels; i++) {
      const isLast = i === numParcels - 1;
      const amount = isLast ? Math.round((totalWithSurcharge - total) * 100) / 100 : parcelaValue;
      total += amount;
      plans.push({
        number: i + 1,
        due_date: addMonths(start, i),
        amount,
        label: `PIX ${i + 1}/${numParcels} (+10%)`,
      });
    }
    return plans;
  }

  if (condition === "cartao") {
    return [{
      number: 1,
      due_date: start,
      amount: Math.round(totalValue * 100) / 100,
      label: "Cartao (taxa do cartao aplicada)",
    }];
  }

  return [{
    number: 1,
    due_date: start,
    amount: Math.round(totalValue * 100) / 100,
    label: "Personalizado",
  }];
}

export function addBusinessDays(dateStr: string, businessDays: number): string {
  const d = new Date(dateStr + "T12:00:00");
  let added = 0;
  while (added < businessDays) {
    d.setDate(d.getDate() + 1);
    const dow = d.getDay();
    if (dow !== 0 && dow !== 6) added++;
  }
  return d.toISOString().slice(0, 10);
}

export interface DeliveryDeadline {
  type: "same_day" | "previa" | "final" | "album";
  label: string;
  deadline: string;
  businessDays: number;
}

export function calculateDeliveryDeadlines(eventDate: string): DeliveryDeadline[] {
  return [
    { type: "same_day", label: "Same day", deadline: addBusinessDays(eventDate, 1), businessDays: 1 },
    { type: "previa", label: "Previa", deadline: addBusinessDays(eventDate, 15), businessDays: 15 },
    { type: "final", label: "Entrega final", deadline: addBusinessDays(eventDate, 45), businessDays: 45 },
    { type: "album", label: "Album", deadline: addBusinessDays(eventDate, 90), businessDays: 90 },
  ];
}

export const BRIDE_JOURNEY_STEPS = [
  { key: "contratacao", label: "Contratacao", sort: 1 },
  { key: "marcar_pre_wedding", label: "Marcar pre-wedding", sort: 2 },
  { key: "referencias_pre", label: "Referencias do pre-wedding", sort: 3 },
  { key: "local_pre", label: "Local do pre-wedding", sort: 4 },
  { key: "entrega_pre", label: "Entrega do pre-wedding", sort: 5 },
  { key: "referencias_grande_dia", label: "Referencias do grande dia", sort: 6 },
  { key: "reuniao_pre_casamento", label: "Reuniao pre-casamento", sort: 7 },
  { key: "itens_making_of", label: "Itens do making of", sort: 8 },
  { key: "casamento", label: "Casamento", sort: 9 },
  { key: "entrega_previa", label: "Entrega da previa", sort: 10 },
  { key: "entrega_final", label: "Entrega final", sort: 11 },
  { key: "album", label: "Album", sort: 12 },
] as const;
