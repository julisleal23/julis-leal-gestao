"use client";

import { useState } from "react";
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
  Check,
} from "lucide-react";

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
  { id: "notificacoes", label: "Notificações" },
  { id: "aparencia", label: "Aparência" },
  { id: "seguranca", label: "Segurança" },
];

export default function ConfiguracoesPage() {
  const { company, notifications, appearance, updateCompany, updateNotifications, updateAppearance } = useSettings();
  const [activeTab, setActiveTab] = useState("empresa");
  const [saved, setSaved] = useState(false);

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
