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

export type Brand = "julis_leal" | "le_cinque" | "lealprods";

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
export type WhatsAppMessageStatus = "received" | "sent" | "delivered" | "read" | "failed";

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
  created_at: string;
  updated_at: string;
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
