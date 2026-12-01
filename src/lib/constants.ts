export const LEAD_STATUS_OPTIONS = [
  { value: "novo", label: "Novo lead" },
  { value: "primeiro_contato", label: "Primeiro contato" },
  { value: "aguardando_resposta", label: "Aguardando resposta" },
  { value: "em_atendimento", label: "Em atendimento" },
  { value: "reuniao_agendada", label: "Reunião agendada" },
  { value: "reuniao_realizada", label: "Reunião realizada" },
  { value: "proposta_enviada", label: "Proposta enviada" },
  { value: "em_negociacao", label: "Em negociação" },
  { value: "aguardando_decisao", label: "Aguardando decisão" },
  { value: "contrato_enviado", label: "Contrato enviado" },
  { value: "fechado", label: "Fechado" },
  { value: "perdido", label: "Perdido" },
] as const;

export const LEAD_STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  novo: { bg: "bg-blue-50", text: "text-blue-700" },
  primeiro_contato: { bg: "bg-sky-50", text: "text-sky-700" },
  aguardando_resposta: { bg: "bg-yellow-50", text: "text-yellow-700" },
  em_atendimento: { bg: "bg-indigo-50", text: "text-indigo-700" },
  reuniao_agendada: { bg: "bg-purple-50", text: "text-purple-700" },
  reuniao_realizada: { bg: "bg-violet-50", text: "text-violet-700" },
  proposta_enviada: { bg: "bg-orange-50", text: "text-orange-700" },
  em_negociacao: { bg: "bg-amber-50", text: "text-amber-700" },
  aguardando_decisao: { bg: "bg-cyan-50", text: "text-cyan-700" },
  contrato_enviado: { bg: "bg-teal-50", text: "text-teal-700" },
  fechado: { bg: "bg-emerald-50", text: "text-emerald-700" },
  perdido: { bg: "bg-red-50", text: "text-red-700" },
};

export const LEAD_ORIGIN_OPTIONS = [
  { value: "instagram", label: "Instagram" },
  { value: "google", label: "Google" },
  { value: "indicacao", label: "Indicação" },
  { value: "site", label: "Site" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "feira", label: "Feira / Evento" },
  { value: "outro", label: "Outro" },
] as const;

export const SERVICE_TYPE_OPTIONS = [
  { value: "fotografia", label: "Fotografia" },
  { value: "filmagem", label: "Filmagem" },
  { value: "pre_wedding", label: "Pré-wedding" },
  { value: "fotografia_filmagem", label: "Fotografia + Filmagem" },
  { value: "ensaio", label: "Ensaio" },
  { value: "corporativo", label: "Corporativo" },
  { value: "outro", label: "Outro" },
] as const;

export const PAYMENT_STATUS_OPTIONS = [
  { value: "pendente", label: "Pendente" },
  { value: "pago", label: "Pago" },
  { value: "atrasado", label: "Atrasado" },
  { value: "cancelado", label: "Cancelado" },
] as const;

export const PAYMENT_STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  pendente: { bg: "bg-yellow-50", text: "text-yellow-700" },
  pago: { bg: "bg-emerald-50", text: "text-emerald-700" },
  atrasado: { bg: "bg-red-50", text: "text-red-700" },
  cancelado: { bg: "bg-neutral-100", text: "text-neutral-500" },
};

export const PAYMENT_METHOD_OPTIONS = [
  { value: "pix", label: "PIX" },
  { value: "transferencia", label: "Transferência" },
  { value: "cartao_credito", label: "Cartão de crédito" },
  { value: "cartao_debito", label: "Cartão de débito" },
  { value: "boleto", label: "Boleto" },
  { value: "dinheiro", label: "Dinheiro" },
  { value: "outro", label: "Outro" },
] as const;

export const EXPENSE_CATEGORY_OPTIONS = [
  { value: "equipamento", label: "Equipamento" },
  { value: "software", label: "Software / Assinatura" },
  { value: "transporte", label: "Transporte" },
  { value: "hospedagem", label: "Hospedagem" },
  { value: "alimentacao", label: "Alimentação" },
  { value: "marketing", label: "Marketing" },
  { value: "imposto", label: "Imposto" },
  { value: "terceirizado", label: "Terceirizado" },
  { value: "album", label: "Álbum / Impressão" },
  { value: "escritorio", label: "Escritório" },
  { value: "outro", label: "Outro" },
] as const;

export const PRODUCTION_STAGE_OPTIONS = [
  { value: "aguardando", label: "Aguardando" },
  { value: "backup", label: "Backup" },
  { value: "organizacao", label: "Organização" },
  { value: "selecao", label: "Seleção" },
  { value: "edicao", label: "Edição" },
  { value: "revisao", label: "Revisão" },
  { value: "aprovacao", label: "Aprovação" },
  { value: "album", label: "Álbum" },
  { value: "filme", label: "Filme" },
  { value: "teaser", label: "Teaser" },
  { value: "entrega", label: "Entrega" },
  { value: "encerrado", label: "Encerrado" },
] as const;

export const PRODUCTION_STAGE_COLORS: Record<string, { bg: string; text: string }> = {
  aguardando: { bg: "bg-neutral-100", text: "text-neutral-600" },
  backup: { bg: "bg-blue-50", text: "text-blue-700" },
  organizacao: { bg: "bg-sky-50", text: "text-sky-700" },
  selecao: { bg: "bg-indigo-50", text: "text-indigo-700" },
  edicao: { bg: "bg-purple-50", text: "text-purple-700" },
  revisao: { bg: "bg-amber-50", text: "text-amber-700" },
  aprovacao: { bg: "bg-orange-50", text: "text-orange-700" },
  album: { bg: "bg-pink-50", text: "text-pink-700" },
  filme: { bg: "bg-violet-50", text: "text-violet-700" },
  teaser: { bg: "bg-cyan-50", text: "text-cyan-700" },
  entrega: { bg: "bg-teal-50", text: "text-teal-700" },
  encerrado: { bg: "bg-emerald-50", text: "text-emerald-700" },
};

export const PROPOSAL_STATUS_OPTIONS = [
  { value: "rascunho", label: "Rascunho" },
  { value: "enviada", label: "Enviada" },
  { value: "visualizada", label: "Visualizada" },
  { value: "aprovada", label: "Aprovada" },
  { value: "recusada", label: "Recusada" },
  { value: "expirada", label: "Expirada" },
] as const;

export const PROPOSAL_STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  rascunho: { bg: "bg-neutral-100", text: "text-neutral-600" },
  enviada: { bg: "bg-blue-50", text: "text-blue-700" },
  visualizada: { bg: "bg-cyan-50", text: "text-cyan-700" },
  aprovada: { bg: "bg-emerald-50", text: "text-emerald-700" },
  recusada: { bg: "bg-red-50", text: "text-red-700" },
  expirada: { bg: "bg-amber-50", text: "text-amber-700" },
};

export const CONTRACT_STATUS_OPTIONS = [
  { value: "rascunho", label: "Rascunho" },
  { value: "enviado", label: "Enviado" },
  { value: "assinado", label: "Assinado" },
  { value: "cancelado", label: "Cancelado" },
] as const;

export const CONTRACT_STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  rascunho: { bg: "bg-neutral-100", text: "text-neutral-600" },
  enviado: { bg: "bg-blue-50", text: "text-blue-700" },
  assinado: { bg: "bg-emerald-50", text: "text-emerald-700" },
  cancelado: { bg: "bg-red-50", text: "text-red-700" },
};

export const BRAND_OPTIONS = [
  { value: "julis_leal", label: "Julislealphoto" },
  { value: "le_cinque", label: "Le Cinque" },
] as const;

export const BRAND_COLORS: Record<string, { bg: string; text: string }> = {
  julis_leal: { bg: "bg-blue-50", text: "text-blue-700" },
  le_cinque: { bg: "bg-purple-50", text: "text-purple-700" },
};

export const RECURRENCE_OPTIONS = [
  { value: "mensal", label: "Mensal" },
  { value: "trimestral", label: "Trimestral" },
  { value: "semestral", label: "Semestral" },
  { value: "anual", label: "Anual" },
] as const;

export const EVENT_CATEGORY_OPTIONS = [
  { value: "casamento", label: "Casamento" },
  { value: "pre_wedding", label: "Pré-wedding" },
  { value: "reuniao", label: "Reunião / Call" },
  { value: "ensaio", label: "Ensaio" },
  { value: "evento_lealprods", label: "Evento lealprods" },
  { value: "entrega", label: "Entrega / Prazo" },
  { value: "pessoal", label: "Pessoal" },
  { value: "feriado", label: "Feriado" },
  { value: "outro", label: "Outro" },
] as const;

export const CALENDAR_CATEGORY_COLORS: Record<string, string> = {
  casamento: "#2554b8",
  pre_wedding: "#c026d3",
  reuniao: "#7c3aed",
  ensaio: "#059669",
  evento_lealprods: "#ea580c",
  entrega: "#0891b2",
  pessoal: "#ca8a04",
  feriado: "#16a34a",
  outro: "#6b7280",
};

export const FUNNEL_STAGE_OPTIONS = [
  { value: "novo", label: "Novo" },
  { value: "em_conversa", label: "Em conversa" },
  { value: "proposta_enviada", label: "Proposta enviada" },
  { value: "negociando", label: "Negociando" },
  { value: "fechado", label: "Fechado" },
  { value: "perdido", label: "Perdido" },
] as const;

export const FUNNEL_STAGE_COLORS: Record<string, { bg: string; text: string }> = {
  novo: { bg: "bg-blue-50", text: "text-blue-700" },
  em_conversa: { bg: "bg-sky-50", text: "text-sky-700" },
  proposta_enviada: { bg: "bg-orange-50", text: "text-orange-700" },
  negociando: { bg: "bg-amber-50", text: "text-amber-700" },
  fechado: { bg: "bg-emerald-50", text: "text-emerald-700" },
  perdido: { bg: "bg-red-50", text: "text-red-700" },
};

export const FUNNEL_TO_LEAD_STATUS: Record<string, string> = {
  novo: "novo",
  em_conversa: "em_atendimento",
  proposta_enviada: "proposta_enviada",
  negociando: "em_negociacao",
  fechado: "fechado",
  perdido: "perdido",
};

export const WHATSAPP_TEMPLATE_TRIGGER_LABELS: Record<string, string> = {
  manual: "Envio manual",
  parcela_vencendo: "Parcela vencendo",
  reuniao_pre_casamento: "Reunião pré-casamento",
  entrega_previa: "Entrega da prévia",
  entrega_final: "Entrega final",
};

export const GOOGLE_COLOR_ID_MAP: Record<string, string> = {
  casamento: "9",
  pre_wedding: "4",
  reuniao: "3",
  ensaio: "10",
  evento_lealprods: "6",
  entrega: "7",
  pessoal: "5",
  feriado: "2",
  outro: "8",
};
