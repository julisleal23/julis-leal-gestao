"use client";

import { useState, useCallback } from "react";
import type { Contract, ContractStatus } from "@/types/database";

function generateId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

export interface ContractTemplate {
  id: string;
  name: string;
  content: string;
  variables: string[];
  created_at: string;
}

export interface CreateContractData {
  proposal_id?: string;
  client_id: string;
  wedding_id: string;
  template_id: string;
  content: string;
  total_value: number;
}

const DEFAULT_TEMPLATE: ContractTemplate = {
  id: "tpl_default",
  name: "Contrato Padrão de Fotografia",
  content: `CONTRATO DE PRESTAÇÃO DE SERVIÇOS FOTOGRÁFICOS

CONTRATANTE: {{cliente_nome}}, inscrito(a) no CPF sob o n.º {{cliente_cpf}}, residente e domiciliado(a) em {{cliente_endereco}}, {{cliente_cidade}} - {{cliente_uf}}.

CONTRATADO(A): Julis Leal Fotografia, inscrita no CNPJ sob o n.º _____________________, com sede em _____________________.

CLÁUSULA 1 - DO OBJETO
O presente contrato tem por objeto a prestação de serviços de fotografia e/ou filmagem para o casamento de {{noivo1_nome}} e {{noivo2_nome}}, a realizar-se no dia {{casamento_data}}, às {{casamento_horario}}, no local {{casamento_local}}.

CLÁUSULA 2 - DO VALOR E PAGAMENTO
2.1. O valor total dos serviços é de R$ {{valor_total}} ({{valor_extenso}}).
2.2. O pagamento será realizado conforme condições acordadas entre as partes.

CLÁUSULA 3 - DOS SERVIÇOS
3.1. Os serviços incluem:
- Cobertura fotográfica do evento
- {{servicos_adicionais}}

CLÁUSULA 4 - DOS ENTREGÁVEIS
4.1. Serão entregues:
- Fotos editadas em alta resolução
- {{entregas_adicionais}}
4.2. O prazo de entrega é de {{prazo_entrega}} dias úteis após o evento.

CLÁUSULA 5 - DAS CONDIÇÕES GERAIS
5.1. O contratante autoriza o uso das imagens para portfólio e redes sociais do contratado.
5.2. Eventuais alterações neste contrato deverão ser feitas por escrito e com anuência de ambas as partes.

{{clausulas_adicionais}}

Local e data: _______________, __ de _____________ de ______.

_______________________________
CONTRATANTE: {{cliente_nome}}

_______________________________
CONTRATADO(A): Julis Leal Fotografia`,
  variables: [
    "cliente_nome", "cliente_cpf", "cliente_endereco", "cliente_cidade", "cliente_uf",
    "noivo1_nome", "noivo2_nome", "casamento_data", "casamento_horario", "casamento_local",
    "valor_total", "valor_extenso", "servicos_adicionais", "entregas_adicionais",
    "prazo_entrega", "clausulas_adicionais",
  ],
  created_at: "2024-01-01T00:00:00Z",
};

export function useContracts() {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [templates] = useState<ContractTemplate[]>([DEFAULT_TEMPLATE]);

  const addContract = useCallback((data: CreateContractData) => {
    const contract: Contract = {
      id: generateId(),
      proposal_id: data.proposal_id || null,
      client_id: data.client_id,
      wedding_id: data.wedding_id,
      template_id: data.template_id,
      version: 1,
      status: "rascunho",
      content: data.content,
      total_value: data.total_value,
      signed_at: null,
      signed_document_url: null,
      created_at: now(),
      updated_at: now(),
    };
    setContracts((prev) => [contract, ...prev]);
    return contract;
  }, []);

  const updateContract = useCallback((id: string, data: Partial<Contract>) => {
    setContracts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...data, updated_at: now() } : c))
    );
  }, []);

  const updateStatus = useCallback((id: string, status: ContractStatus) => {
    setContracts((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              status,
              signed_at: status === "assinado" ? now() : c.signed_at,
              updated_at: now(),
            }
          : c
      )
    );
  }, []);

  const deleteContract = useCallback((id: string) => {
    setContracts((prev) => prev.filter((c) => c.id !== id));
  }, []);

  function fillTemplate(templateId: string, variables: Record<string, string>): string {
    const template = templates.find((t) => t.id === templateId);
    if (!template) return "";
    let content = template.content;
    for (const [key, value] of Object.entries(variables)) {
      content = content.replaceAll(`{{${key}}}`, value || `[${key}]`);
    }
    return content;
  }

  return {
    contracts,
    templates,
    addContract,
    updateContract,
    updateStatus,
    deleteContract,
    fillTemplate,
  };
}
