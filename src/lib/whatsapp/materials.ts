export type MaterialKey = "orcamento" | "checklist" | "contrato";

export interface WhatsAppMaterial {
  label: string;
  kind: "pdf" | "link";
  path?: string | null;
  filename?: string | null;
  url?: string | null;
  message: string;
}

export const MATERIALS_SETTINGS_KEY = "whatsapp_materials";
export const MATERIALS_BUCKET = "arquivos";

export const DEFAULT_MATERIALS: Record<MaterialKey, WhatsAppMaterial> = {
  orcamento: {
    label: "Orçamento (PDF)",
    kind: "pdf",
    message: "Segue o orçamento com todos os detalhes. Qualquer dúvida, fico à disposição.",
  },
  checklist: {
    label: "Checklist da noiva",
    kind: "pdf",
    message: "Preparei um checklist para te ajudar na organização do grande dia.",
  },
  contrato: {
    label: "Link do contrato",
    kind: "link",
    message: "Segue o link do contrato para leitura e assinatura: {link}",
  },
};

export function parseMaterials(raw: string | null | undefined): Record<MaterialKey, WhatsAppMaterial> {
  if (!raw) return DEFAULT_MATERIALS;
  try {
    const parsed = JSON.parse(raw) as Partial<Record<MaterialKey, Partial<WhatsAppMaterial>>>;
    return {
      orcamento: { ...DEFAULT_MATERIALS.orcamento, ...parsed.orcamento },
      checklist: { ...DEFAULT_MATERIALS.checklist, ...parsed.checklist },
      contrato: { ...DEFAULT_MATERIALS.contrato, ...parsed.contrato },
    };
  } catch {
    return DEFAULT_MATERIALS;
  }
}

export function isMaterialReady(material: WhatsAppMaterial): boolean {
  return material.kind === "pdf" ? !!(material.path || material.url) : !!material.url;
}
