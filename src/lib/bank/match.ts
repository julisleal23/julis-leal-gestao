export interface MatchableInstallment {
  id: string;
  number: number;
  due_date: string;
  amount: number;
  paid_amount: number;
  clientName: string | null;
}

export interface MatchSuggestion {
  installmentId: string;
  score: number;
  confidence: "alta" | "media" | "baixa";
  reasons: string[];
}

function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\s]/g, " ");
}

function daysBetween(a: string, b: string): number {
  return Math.round((new Date(`${a}T12:00:00Z`).getTime() - new Date(`${b}T12:00:00Z`).getTime()) / 86_400_000);
}

const STOPWORDS = new Set(["de", "da", "do", "dos", "das", "e"]);

export function scoreMatch(
  tx: { postedAt: string; amount: number; description: string },
  inst: MatchableInstallment
): MatchSuggestion | null {
  const remaining = Math.round((inst.amount - inst.paid_amount) * 100) / 100;
  if (remaining <= 0 || tx.amount <= 0) return null;

  const reasons: string[] = [];
  let score = 0;

  const diff = Math.abs(tx.amount - remaining);
  if (diff < 0.01) { score += 60; reasons.push("valor exato da parcela"); }
  else if (Math.abs(tx.amount - inst.amount) < 0.01) { score += 50; reasons.push("valor igual à parcela"); }
  else if (diff / remaining <= 0.02) { score += 35; reasons.push("valor quase igual"); }
  else if (tx.amount < remaining) { score += 10; reasons.push("pode ser pagamento parcial"); }
  else return null;

  const days = daysBetween(tx.postedAt, inst.due_date);
  if (days >= -5 && days <= 5) { score += 25; reasons.push("caiu perto do vencimento"); }
  else if (days >= -20 && days <= 35) { score += 12; reasons.push(days < 0 ? `${-days} dias antes do vencimento` : `${days} dias depois do vencimento`); }
  else if (days < -60 || days > 120) score -= 20;

  if (inst.clientName) {
    const desc = normalize(tx.description);
    const tokens = normalize(inst.clientName).split(/\s+/).filter((t) => t.length >= 3 && !STOPWORDS.has(t));
    const hits = tokens.filter((t) => desc.includes(t));
    if (hits.length >= 2) { score += 25; reasons.push("nome da cliente no extrato"); }
    else if (hits.length === 1) { score += 12; reasons.push(`"${hits[0]}" aparece no extrato`); }
  }

  if (score < 35) return null;
  const confidence = score >= 85 ? "alta" : score >= 60 ? "media" : "baixa";
  return { installmentId: inst.id, score, confidence, reasons };
}

export function suggestMatches(
  tx: { postedAt: string; amount: number; description: string },
  installments: MatchableInstallment[],
  limit = 3
): MatchSuggestion[] {
  return installments
    .map((inst) => scoreMatch(tx, inst))
    .filter((m): m is MatchSuggestion => m !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
