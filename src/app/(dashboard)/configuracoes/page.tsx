"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs } from "@/components/ui/tabs";
import { useSettings } from "@/hooks/use-settings";
import { cn } from "@/lib/utils";
import {
  Building2, Bell, Palette, Shield, Save,
  Check, Link2, Calendar, Package, Plus, Trash2, Pencil,
} from "lucide-react";
import { useGoogleCalendar } from "@/hooks/use-google-calendar";
import { BRAND_OPTIONS, BRAND_COLORS } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";

const UF_OPTIONS = [
  { value: "", label: "Selecione" },
  { value: "AC", label: "AC" }, { value: "AL", label: "AL" }, { value: "AP", label: "AP" },
  { value: "AM", label: "AM" }, { value: "BA", label: "BA" }, { value: "CE", label: "CE" },
  { value: "DF", label: "DF" }, { value: "ES", label: "ES" }, { value: "GO", label: "GO" },
  { value: "MA", label: "MA" }, { value: "MT", label: "MT" }, { value: "MS", label: "MS" },
  { value: "MG", label: "MG" }, { value: "PA", label: "PA" }, { value: "PB", label: "PB" },
  { value: "PR", label: "PR" }, { value: "PE", label: "PE" }, { value: "PI", label: "PI" },
  { value: "RJ", label: "RJ" }, { value: "RN", label: "RN" }, { value: "RS", label: "RS" },
  { value: "RO", label: "RO" }, { value: "RR", label: "RR" }, { value: "SC", label: "SC" },
  { value: "SP", label: "SP" }, { value: "SE", label: "SE" }, { value: "TO", label: "TO" },
];

const TABS = [
  { id: "empresa", label: "Empresa" },
  { id: "pacotes", label: "Pacotes" },
  { id: "integracoes", label: "Integracoes" },
  { id: "notificacoes", label: "Notificacoes" },
  { id: "aparencia", label: "Aparencia" },
  { id: "seguranca", label: "Seguranca" },
];

interface PackageConfig {
  id: string;
  brand: string;
  name: string;
  slug: string;
  description: string | null;
  services: string[];
  photographers_count: number;
  coverage_hours: number;
  includes: string[];
  price: number;
  active: boolean;
  valid_from: string;
  valid_until: string | null;
}

interface AddonConfig {
  id: string;
  brand: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  active: boolean;
  valid_from: string;
}

function ConfiguracoesContent() {
  const { company, notifications, appearance, updateCompany, updateNotifications, updateAppearance } = useSettings();
  const gcal = useGoogleCalendar();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState("empresa");
  const [saved, setSaved] = useState(false);
  const [gcalMessage, setGcalMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [packages, setPackages] = useState<PackageConfig[]>([]);
  const [addons, setAddons] = useState<AddonConfig[]>([]);
  const [packagesLoading, setPackagesLoading] = useState(false);
  const supabaseClient = createClient();

  useEffect(() => {
    async function loadPackages() {
      setPackagesLoading(true);
      const [pkgs, adds] = await Promise.all([
        supabaseClient.from("package_configs").select("*").order("brand").order("price"),
        supabaseClient.from("addon_configs").select("*").order("brand").order("price"),
      ]);
      if (pkgs.data) setPackages(pkgs.data.map((p: Record<string, unknown>) => ({ ...p, price: Number(p.price) }) as PackageConfig));
      if (adds.data) setAddons(adds.data.map((a: Record<string, unknown>) => ({ ...a, price: Number(a.price) }) as AddonConfig));
      setPackagesLoading(false);
    }
    loadPackages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const gcalParam = searchParams.get("gcal");
    const reason = searchParams.get("reason");
    if (gcalParam === "success") {
      setGcalMessage({ type: "success", text: "Google Calendar conectado com sucesso!" });
      setActiveTab("integracoes");
      gcal.checkStatus();
    } else if (gcalParam === "error") {
      const reasons: Record<string, string> = {
        no_code: "Google não retornou o código de autorização",
        access_denied: "Acesso negado. Clique em 'Permitir' na tela do Google.",
        no_access_token: "Google não retornou o token de acesso",
        missing_service_key: "SUPABASE_SERVICE_ROLE_KEY não configurada no Netlify",
        db_save_failed: "Erro ao salvar tokens no banco de dados",
        token_exchange: "Erro ao trocar o código por token",
      };
      setGcalMessage({ type: "error", text: reasons[reason || ""] || `Erro: ${reason || "desconhecido"}` });
      setActiveTab("integracoes");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  function showSaved() {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function handleCompanyChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    updateCompany({ [e.target.name]: e.target.value });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Configurações"
        description="Personalize o sistema conforme suas necessidades"
      />

      <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      {/* Empresa */}
      {activeTab === "empresa" && (
        <Card>
          <CardContent className="p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-lg bg-brand-50 p-2">
                <Building2 className="h-5 w-5 text-brand-600" />
              </div>
              <div>
                <h3 className="font-semibold text-neutral-900">Perfil da empresa</h3>
                <p className="text-sm text-neutral-500">Informações da Julis Leal Fotografia</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input id="name" name="name" label="Nome fantasia" value={company.name} onChange={handleCompanyChange} />
                <Input id="legal_name" name="legal_name" label="Razão social" value={company.legal_name} onChange={handleCompanyChange} />
                <Input id="cnpj" name="cnpj" label="CNPJ" placeholder="00.000.000/0001-00" value={company.cnpj} onChange={handleCompanyChange} />
                <Input id="email" name="email" label="E-mail" type="email" value={company.email} onChange={handleCompanyChange} />
                <Input id="phone" name="phone" label="Telefone" placeholder="(00) 00000-0000" value={company.phone} onChange={handleCompanyChange} />
                <Input id="whatsapp" name="whatsapp" label="WhatsApp" placeholder="(00) 00000-0000" value={company.whatsapp} onChange={handleCompanyChange} />
                <Input id="instagram" name="instagram" label="Instagram" value={company.instagram} onChange={handleCompanyChange} />
                <Input id="website" name="website" label="Site" placeholder="https://..." value={company.website} onChange={handleCompanyChange} />
              </div>

              <h4 className="mt-4 text-sm font-medium text-neutral-700">Endereço</h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input id="address" name="address" label="Endereço" value={company.address} onChange={handleCompanyChange} />
                <Input id="city" name="city" label="Cidade" value={company.city} onChange={handleCompanyChange} />
                <Select id="state" name="state" label="UF" options={UF_OPTIONS} value={company.state} onChange={handleCompanyChange} />
                <Input id="cep" name="cep" label="CEP" placeholder="00000-000" value={company.cep} onChange={handleCompanyChange} />
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={showSaved}>
                  {saved ? <><Check className="mr-1 h-4 w-4" /> Salvo</> : <><Save className="mr-1 h-4 w-4" /> Salvar alterações</>}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pacotes */}
      {activeTab === "pacotes" && (
        <div className="space-y-6">
          <Card>
            <CardContent className="p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-emerald-50 p-2">
                    <Package className="h-5 w-5 text-emerald-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-neutral-900">Pacotes e precos</h3>
                    <p className="text-sm text-neutral-500">Gerencie os pacotes e tabelas de preco por marca</p>
                  </div>
                </div>
              </div>

              {packagesLoading ? (
                <p className="text-sm text-neutral-500 text-center py-8">Carregando...</p>
              ) : packages.length === 0 ? (
                <div className="text-center py-8">
                  <Package className="mx-auto h-10 w-10 text-neutral-300 mb-3" />
                  <p className="text-sm text-neutral-500">Nenhum pacote configurado.</p>
                  <p className="text-xs text-neutral-400 mt-1">Execute a migration 011 no Supabase para criar os pacotes iniciais.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {BRAND_OPTIONS.map((brand) => {
                    const brandPkgs = packages.filter((p) => p.brand === brand.value && p.active);
                    const brandAddons = addons.filter((a) => a.brand === brand.value && a.active);
                    if (brandPkgs.length === 0 && brandAddons.length === 0) return null;
                    const bc = BRAND_COLORS[brand.value] || BRAND_COLORS.julis_leal;

                    return (
                      <div key={brand.value}>
                        <div className="flex items-center gap-2 mb-3">
                          <span className={cn("rounded-full px-3 py-1 text-xs font-medium", bc.bg, bc.text)}>
                            {brand.label}
                          </span>
                        </div>

                        {brandPkgs.length > 0 && (
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 mb-4">
                            {brandPkgs.map((pkg) => (
                              <div key={pkg.id} className="rounded-lg border border-neutral-200 p-4">
                                <div className="flex items-center justify-between mb-2">
                                  <h4 className="font-semibold text-neutral-900">{pkg.name}</h4>
                                  <span className="text-lg font-bold text-brand-600">
                                    {pkg.price > 0 ? formatCurrency(pkg.price) : "Sob consulta"}
                                  </span>
                                </div>
                                {pkg.description && (
                                  <p className="text-xs text-neutral-500 mb-2">{pkg.description}</p>
                                )}
                                <div className="space-y-1">
                                  <p className="text-xs text-neutral-600">
                                    {pkg.photographers_count} fotografo{pkg.photographers_count > 1 ? "s" : ""}
                                    {pkg.coverage_hours > 0 ? ` · ${pkg.coverage_hours}h de cobertura` : ""}
                                  </p>
                                  {pkg.includes.length > 0 && (
                                    <ul className="text-xs text-neutral-500 space-y-0.5 mt-1">
                                      {pkg.includes.map((item, idx) => (
                                        <li key={idx} className="flex items-start gap-1">
                                          <Check className="h-3 w-3 text-emerald-500 mt-0.5 shrink-0" />
                                          {item}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                                <p className="text-[10px] text-neutral-400 mt-2">
                                  Vigente desde {new Date(pkg.valid_from).toLocaleDateString("pt-BR")}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        {brandAddons.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide mb-2">Adicionais</p>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                              {brandAddons.map((addon) => (
                                <div key={addon.id} className="rounded-lg border border-neutral-100 bg-neutral-50 p-3 flex items-center justify-between">
                                  <span className="text-sm text-neutral-700">{addon.name}</span>
                                  <span className="text-sm font-semibold text-neutral-900">{formatCurrency(addon.price)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs text-amber-700">
                  Para adicionar ou editar pacotes, execute as migrations SQL no Supabase.
                  Contratos antigos preservam a tabela de precos vigente na data de assinatura.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Payment conditions reference */}
          <Card>
            <CardContent className="p-6">
              <h3 className="font-semibold text-neutral-900 mb-3">Condicoes de pagamento</h3>
              <div className="space-y-2 text-sm text-neutral-700">
                <div className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                  <span><strong>A vista:</strong> pagamento integral no ato da contratacao</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                  <span><strong>Entrada + parcelas:</strong> 20% de entrada + restante ate 30 dias antes do evento</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                  <span><strong>PIX parcelado:</strong> ate 15x com acrescimo de 10%</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                  <span><strong>Cartao:</strong> com taxa da operadora</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                  <span><strong>Deslocamento:</strong> incluso ate 50 km de SP, acima cobrado a parte</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Delivery deadlines reference */}
          <Card>
            <CardContent className="p-6">
              <h3 className="font-semibold text-neutral-900 mb-3">Prazos de entrega</h3>
              <div className="space-y-2 text-sm text-neutral-700">
                <div className="flex items-start gap-2">
                  <Calendar className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                  <span><strong>Same day:</strong> 24h (1 dia util)</span>
                </div>
                <div className="flex items-start gap-2">
                  <Calendar className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                  <span><strong>Previa:</strong> 15 dias uteis apos o evento</span>
                </div>
                <div className="flex items-start gap-2">
                  <Calendar className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                  <span><strong>Entrega final:</strong> 45 dias uteis apos o evento</span>
                </div>
                <div className="flex items-start gap-2">
                  <Calendar className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                  <span><strong>Album:</strong> 90 dias uteis apos o evento</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Integracoes */}
      {activeTab === "integracoes" && (
        <Card>
          <CardContent className="p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-2">
                <Link2 className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <h3 className="font-semibold text-neutral-900">Integrações</h3>
                <p className="text-sm text-neutral-500">Conecte serviços externos ao sistema</p>
              </div>
            </div>

            <div className="space-y-4">
              {/* Google Calendar */}
              <div className="rounded-lg border border-neutral-200 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-white border border-neutral-200 p-2">
                      <Calendar className="h-5 w-5 text-blue-500" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-neutral-900">Google Calendar</p>
                      <p className="text-xs text-neutral-500">
                        Sincronize casamentos, reuniões e compromissos
                      </p>
                    </div>
                  </div>
                  {gcal.status.loading ? (
                    <span className="text-xs text-neutral-400">Verificando...</span>
                  ) : gcal.status.connected ? (
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-green-50 border border-green-200 px-3 py-1 text-xs font-medium text-green-700">
                        Conectado
                      </span>
                    </div>
                  ) : (
                    <Button size="sm" onClick={gcal.connect}>
                      Conectar
                    </Button>
                  )}
                </div>
                {gcal.status.connected && gcal.status.email && (
                  <div className="mt-3 rounded-lg bg-neutral-50 p-3">
                    <p className="text-xs text-neutral-500">
                      Conta: <span className="font-medium text-neutral-700">{gcal.status.email}</span>
                    </p>
                    <p className="text-xs text-neutral-400 mt-1">
                      Eventos criados na Agenda serão sincronizados automaticamente com seu Google Calendar.
                    </p>
                  </div>
                )}
                {gcal.connectError && (
                  <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3">
                    <p className="text-xs text-red-700">{gcal.connectError}</p>
                  </div>
                )}
                {gcalMessage && (
                  <div className={cn(
                    "mt-3 rounded-lg border p-3",
                    gcalMessage.type === "success"
                      ? "border-green-200 bg-green-50"
                      : "border-red-200 bg-red-50"
                  )}>
                    <p className={cn(
                      "text-xs",
                      gcalMessage.type === "success" ? "text-green-700" : "text-red-700"
                    )}>
                      {gcalMessage.text}
                    </p>
                  </div>
                )}
              </div>

              {/* WhatsApp - futuro */}
              <div className="rounded-lg border border-neutral-200 p-4 opacity-60">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-white border border-neutral-200 p-2">
                      <svg className="h-5 w-5 text-green-500" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                        <path d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.832-1.438A9.955 9.955 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18a7.96 7.96 0 01-4.11-1.14l-.29-.174-3.03.795.81-2.96-.19-.3A7.963 7.963 0 014 12c0-4.411 3.589-8 8-8s8 3.589 8 8-3.589 8-8 8z"/>
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-neutral-900">WhatsApp Business</p>
                      <p className="text-xs text-neutral-500">
                        Envie mensagens e lembretes automáticos (em breve)
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-500">
                    Em breve
                  </span>
                </div>
              </div>

              {/* Autentique - futuro */}
              <div className="rounded-lg border border-neutral-200 p-4 opacity-60">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-white border border-neutral-200 p-2">
                      <Shield className="h-5 w-5 text-indigo-500" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-neutral-900">Autentique</p>
                      <p className="text-xs text-neutral-500">
                        Assinatura digital de contratos (em breve)
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-500">
                    Em breve
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Notificações */}
      {activeTab === "notificacoes" && (
        <Card>
          <CardContent className="p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-lg bg-amber-50 p-2">
                <Bell className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <h3 className="font-semibold text-neutral-900">Notificações</h3>
                <p className="text-sm text-neutral-500">Configure alertas e lembretes automáticos</p>
              </div>
            </div>

            <div className="space-y-4">
              {[
                { key: "email_new_lead" as const, label: "Novo lead recebido", desc: "Receber e-mail quando um novo lead entrar no sistema" },
                { key: "email_payment_received" as const, label: "Pagamento recebido", desc: "Receber e-mail quando um pagamento for confirmado" },
                { key: "email_contract_signed" as const, label: "Contrato assinado", desc: "Receber e-mail quando um contrato for assinado" },
                { key: "email_delivery_due" as const, label: "Entrega próxima", desc: "Receber lembrete quando uma entrega estiver perto do prazo" },
                { key: "whatsapp_reminders" as const, label: "Lembretes via WhatsApp", desc: "Enviar lembretes automáticos por WhatsApp (requer integração)" },
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between rounded-lg border border-neutral-200 p-4">
                  <div>
                    <p className="text-sm font-medium text-neutral-900">{item.label}</p>
                    <p className="text-xs text-neutral-500">{item.desc}</p>
                  </div>
                  <button
                    onClick={() => updateNotifications({ [item.key]: !notifications[item.key] })}
                    className={`relative h-6 w-11 rounded-full transition-colors ${
                      notifications[item.key] ? "bg-brand-600" : "bg-neutral-300"
                    }`}
                  >
                    <span
                      className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        notifications[item.key] ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              ))}

              <div className="rounded-lg border border-neutral-200 p-4">
                <label className="text-sm font-medium text-neutral-900">
                  Dias de antecedência para lembretes
                </label>
                <p className="text-xs text-neutral-500">Quantos dias antes enviar o lembrete</p>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={notifications.reminder_days_before}
                  onChange={(e) => updateNotifications({ reminder_days_before: Number(e.target.value) })}
                  className="mt-2 w-20 rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={showSaved}>
                  {saved ? <><Check className="mr-1 h-4 w-4" /> Salvo</> : <><Save className="mr-1 h-4 w-4" /> Salvar alterações</>}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Aparência */}
      {activeTab === "aparencia" && (
        <Card>
          <CardContent className="p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-lg bg-purple-50 p-2">
                <Palette className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <h3 className="font-semibold text-neutral-900">Aparência</h3>
                <p className="text-sm text-neutral-500">Personalize as cores e o visual do sistema</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-neutral-700">
                  Cor principal
                </label>
                <div className="flex gap-3">
                  {["#2554b8", "#059669", "#7c3aed", "#dc2626", "#d97706", "#db2777"].map((color) => (
                    <button
                      key={color}
                      onClick={() => updateAppearance({ primary_color: color })}
                      className={cn(
                        "h-10 w-10 rounded-full border-2 transition-all",
                        appearance.primary_color === color
                          ? "border-neutral-900 scale-110"
                          : "border-transparent hover:scale-105"
                      )}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-neutral-700">
                  Estilo da sidebar
                </label>
                <div className="flex gap-3">
                  {[
                    { value: "dark" as const, label: "Escura", preview: "bg-neutral-900" },
                    { value: "light" as const, label: "Clara", preview: "bg-white border border-neutral-200" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => updateAppearance({ sidebar_style: opt.value })}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border-2 p-3 transition-all",
                        appearance.sidebar_style === opt.value
                          ? "border-brand-500"
                          : "border-neutral-200 hover:border-neutral-300"
                      )}
                    >
                      <div className={cn("h-12 w-6 rounded", opt.preview)} />
                      <span className="text-sm font-medium">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-neutral-200 p-4">
                <div>
                  <p className="text-sm font-medium text-neutral-900">Modo compacto</p>
                  <p className="text-xs text-neutral-500">Reduz o espaçamento entre os elementos</p>
                </div>
                <button
                  onClick={() => updateAppearance({ compact_mode: !appearance.compact_mode })}
                  className={`relative h-6 w-11 rounded-full transition-colors ${
                    appearance.compact_mode ? "bg-brand-600" : "bg-neutral-300"
                  }`}
                >
                  <span
                    className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      appearance.compact_mode ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={showSaved}>
                  {saved ? <><Check className="mr-1 h-4 w-4" /> Salvo</> : <><Save className="mr-1 h-4 w-4" /> Salvar alterações</>}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Segurança */}
      {activeTab === "seguranca" && (
        <Card>
          <CardContent className="p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-lg bg-red-50 p-2">
                <Shield className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-neutral-900">Segurança</h3>
                <p className="text-sm text-neutral-500">Autenticação e controle de acesso</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-lg border border-neutral-200 p-4">
                <p className="text-sm font-medium text-neutral-900">Alterar senha</p>
                <p className="text-xs text-neutral-500">Será habilitado após conectar a autenticação do Supabase</p>
                <div className="mt-3 space-y-3">
                  <Input id="current_password" name="current_password" label="Senha atual" type="password" value="" onChange={() => {}} disabled />
                  <Input id="new_password" name="new_password" label="Nova senha" type="password" value="" onChange={() => {}} disabled />
                  <Input id="confirm_password" name="confirm_password" label="Confirmar nova senha" type="password" value="" onChange={() => {}} disabled />
                </div>
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-medium text-amber-800">Autenticação em dois fatores (2FA)</p>
                <p className="text-xs text-amber-700 mt-1">
                  Será disponibilizado após a integração com Supabase Auth. A autenticação em dois fatores adiciona uma camada extra de segurança.
                </p>
              </div>

              <div className="rounded-lg border border-neutral-200 p-4">
                <p className="text-sm font-medium text-neutral-900">Sessões ativas</p>
                <p className="text-xs text-neutral-500">Gerencie os dispositivos conectados à sua conta</p>
                <div className="mt-3 rounded-lg bg-neutral-50 p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-neutral-700">Sessão atual</p>
                      <p className="text-xs text-neutral-500">Navegador web</p>
                    </div>
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                      Ativa
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function ConfiguracoesPage() {
  return (
    <Suspense>
      <ConfiguracoesContent />
    </Suspense>
  );
}
