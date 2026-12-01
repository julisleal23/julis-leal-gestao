export type LeadStatus =
  | "novo"
  | "primeiro_contato"
  | "aguardando_resposta"
  | "em_atendimento"
  | "reuniao_agendada"
  | "reuniao_realizada"
  | "proposta_enviada"
  | "em_negociacao"
  | "aguardando_decisao"
  | "contrato_enviado"
  | "fechado"
  | "perdido";

export type LeadOrigin =
  | "instagram"
  | "google"
  | "indicacao"
  | "site"
  | "whatsapp"
  | "feira"
  | "outro";

export type ServiceType =
  | "fotografia"
  | "filmagem"
  | "pre_wedding"
  | "fotografia_filmagem"
  | "ensaio"
  | "corporativo"
  | "outro";

export type PaymentStatus =
  | "pendente"
  | "pago"
  | "atrasado"
  | "cancelado";

export type PaymentMethod =
  | "pix"
  | "transferencia"
  | "cartao_credito"
  | "cartao_debito"
  | "boleto"
  | "dinheiro"
  | "outro";

export type ContractStatus =
  | "rascunho"
  | "enviado"
  | "assinado"
  | "cancelado";

export type ProposalStatus =
  | "rascunho"
  | "enviada"
  | "visualizada"
  | "aprovada"
  | "recusada"
  | "expirada";

export type ProductionStage =
  | "aguardando"
  | "backup"
  | "organizacao"
  | "selecao"
  | "edicao"
  | "revisao"
  | "aprovacao"
  | "album"
  | "filme"
  | "teaser"
  | "entrega"
  | "encerrado";

export type ReceiptStatus =
  | "recebido"
  | "em_analise"
  | "aprovado"
  | "rejeitado"
  | "divergente";

export type TaskPriority = "baixa" | "media" | "alta" | "urgente";
export type TaskStatus = "pendente" | "em_andamento" | "concluida" | "cancelada";

export interface Lead {
  id: string;
  name: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  instagram: string | null;
  wedding_date: string | null;
  wedding_venue: string | null;
  ceremony_time: string | null;
  guest_count: number | null;
  service_interest: ServiceType | null;
  origin: LeadOrigin;
  estimated_value: number | null;
  assigned_to: string | null;
  status: LeadStatus;
  notes: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface Client {
  id: string;
  lead_id: string | null;
  name: string;
  cpf: string | null;
  rg: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  instagram: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Wedding {
  id: string;
  partner1_id: string;
  partner2_id: string | null;
  date: string;
  ceremony_time: string | null;
  ceremony_venue: string | null;
  ceremony_address: string | null;
  reception_venue: string | null;
  reception_address: string | null;
  guest_count: number | null;
  style: string | null;
  wedding_planner: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Package {
  id: string;
  name: string;
  description: string | null;
  services: ServiceType[];
  professionals_count: number;
  coverage_hours: number;
  deliverables: string | null;
  conditions: string | null;
  price: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Proposal {
  id: string;
  lead_id: string | null;
  client_id: string | null;
  wedding_id: string | null;
  package_id: string | null;
  status: ProposalStatus;
  total_value: number;
  discount: number;
  final_value: number;
  valid_until: string | null;
  notes: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Contract {
  id: string;
  proposal_id: string | null;
  client_id: string;
  wedding_id: string;
  template_id: string;
  version: number;
  status: ContractStatus;
  content: string;
  total_value: number;
  signed_at: string | null;
  signed_document_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Installment {
  id: string;
  contract_id: string;
  number: number;
  due_date: string;
  amount: number;
  paid_amount: number;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod | null;
  paid_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type Brand = "julis_leal" | "le_cinque";

export type RecurrenceFrequency = "mensal" | "trimestral" | "semestral" | "anual";

export interface Expense {
  id: string;
  description: string;
  category: string;
  amount: number;
  due_date: string;
  paid_at: string | null;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod | null;
  supplier_id: string | null;
  wedding_id: string | null;
  brand: Brand;
  is_recurring: boolean;
  recurrence_frequency: RecurrenceFrequency | null;
  parent_expense_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Professional {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: string;
  specialty: string | null;
  rate: number | null;
  active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type CalendarCategory =
  | "casamento"
  | "pre_wedding"
  | "reuniao"
  | "evento_lealprods"
  | "entrega"
  | "ensaio"
  | "pessoal"
  | "feriado"
  | "outro";

export interface CalendarEntry {
  id: string;
  title: string;
  description: string | null;
  category: string;
  start_date: string;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  all_day: boolean;
  location: string | null;
  wedding_id: string | null;
  client_id: string | null;
  contract_id: string | null;
  assigned_to: string | null;
  color: string | null;
  google_event_id: string | null;
  google_calendar_origin: string | null;
  google_calendar_id: string | null;
  google_html_link: string | null;
  google_updated_at: string | null;
  attendees: Array<{ email: string; name?: string; responseStatus?: string }> | null;
  recurrence_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductionJob {
  id: string;
  wedding_id: string;
  stage: ProductionStage;
  assigned_to: string | null;
  deadline: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type WhatsAppMessageDirection = "incoming" | "outgoing";
export type WhatsAppMessageStatus = "received" | "queued" | "sent" | "delivered" | "read" | "failed";
export type WhatsAppMessageSource = "api" | "app" | "history";
export type WhatsAppPricingCategory = "service" | "utility" | "marketing" | "authentication";

export interface WhatsAppMessage {
  id: string;
  wamid: string | null;
  phone: string;
  direction: WhatsAppMessageDirection;
  body: string;
  media_type: string | null;
  media_url: string | null;
  status: WhatsAppMessageStatus;
  lead_id: string | null;
  client_id: string | null;
  metadata: Record<string, unknown>;
  conversation_id: string | null;
  message_type: string;
  source: WhatsAppMessageSource;
  template_id: string | null;
  template_name: string | null;
  pricing_category: WhatsAppPricingCategory | null;
  billable: boolean | null;
  estimated_cost_brl: number;
  error_code: string | null;
  error_message: string | null;
  attempts: number;
  next_retry_at: string | null;
  created_at: string;
  updated_at: string;
}

export type FunnelStage = "novo" | "em_conversa" | "proposta_enviada" | "negociando" | "fechado" | "perdido";

export interface WhatsAppConversation {
  id: string;
  phone: string;
  contact_name: string | null;
  lead_id: string | null;
  client_id: string | null;
  wedding_id: string | null;
  funnel_stage: FunnelStage;
  wedding_date: string | null;
  last_message_at: string | null;
  last_incoming_at: string | null;
  last_message_preview: string | null;
  unread_count: number;
  archived: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type WhatsAppTemplateTrigger =
  | "manual"
  | "parcela_vencendo"
  | "reuniao_pre_casamento"
  | "entrega_previa"
  | "entrega_final";

export interface WhatsAppTemplateVariable {
  key: string;
  example: string;
}

export interface WhatsAppTemplate {
  id: string;
  name: string;
  label: string;
  category: "utility" | "marketing" | "authentication";
  language: string;
  body: string;
  variables: WhatsAppTemplateVariable[];
  trigger_type: WhatsAppTemplateTrigger;
  days_before: number;
  meta_status: string;
  meta_template_id: string | null;
  meta_rejection_reason: string | null;
  approved_by_julis: boolean;
  approved_at: string | null;
  automation_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface WhatsAppTemplateSend {
  id: string;
  template_id: string | null;
  conversation_id: string | null;
  message_id: string | null;
  phone: string;
  dedupe_key: string;
  trigger_type: string | null;
  entity_id: string | null;
  variables: string[];
  mode: "manual" | "automatico";
  status: "sent" | "failed" | "skipped";
  error: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown> | null;
  created_at: string;
}
