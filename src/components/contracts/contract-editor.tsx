"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ContractTemplate } from "@/hooks/use-contracts";

interface ContractEditorProps {
  template: ContractTemplate;
  onGenerate: (content: string, totalValue: number) => void;
  onCancel: () => void;
}

export function ContractEditor({ template, onGenerate, onCancel }: ContractEditorProps) {
  const [variables, setVariables] = useState<Record<string, string>>(() => {
    const vars: Record<string, string> = {};
    for (const v of template.variables) {
      vars[v] = "";
    }
    return vars;
  });
  const [totalValue, setTotalValue] = useState(0);

  function handleVarChange(key: string, value: string) {
    setVariables((prev) => ({ ...prev, [key]: value }));
  }

  function formatVarLabel(key: string): string {
    return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function generatePreview(): string {
    let content = template.content;
    for (const [key, value] of Object.entries(variables)) {
      content = content.replaceAll(`{{${key}}}`, value || `[${formatVarLabel(key)}]`);
    }
    return content;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onGenerate(generatePreview(), totalValue);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 border-b border-neutral-100 pb-2">
          Variáveis do contrato
        </h3>
        <p className="text-xs text-neutral-500">
          Preencha as variáveis para gerar o contrato automaticamente. Campos em branco aparecerão como marcadores.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {template.variables.map((v) => (
            <Input
              key={v}
              id={v}
              name={v}
              label={formatVarLabel(v)}
              placeholder={`Preencha ${formatVarLabel(v).toLowerCase()}`}
              value={variables[v]}
              onChange={(e) => handleVarChange(v, e.target.value)}
            />
          ))}
        </div>
        <Input
          id="total_value" name="total_value" label="Valor total do contrato (R$) *"
          type="number" step="0.01" placeholder="0,00"
          value={totalValue || ""} onChange={(e) => setTotalValue(Number(e.target.value) || 0)}
          required
        />
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-neutral-900 border-b border-neutral-100 pb-2">
          Pré-visualização
        </h3>
        <div className="max-h-64 overflow-y-auto rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-700 whitespace-pre-wrap font-mono leading-relaxed">
          {generatePreview()}
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t border-neutral-100 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit">Gerar contrato</Button>
      </div>
    </form>
  );
}
