export interface ExportMessage {
  author: string;
  text: string;
  at: string | null;
}

export interface ParsedExport {
  messages: ExportMessage[];
  authors: string[];
}

const ANDROID = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*-\s*([^:]+?):\s?([\s\S]*)$/;
const IOS = /^\[(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?\]\s*([^:]+?):\s?([\s\S]*)$/;
const SKIP = [
  /<m[ií]dia oculta>/i, /<media omitted>/i, /arquivo de m[ií]dia oculto/i, /mensagem apagada/i,
  /essa mensagem foi apagada/i, /^null$/i, /\(arquivo anexado\)/i, /image omitted|imagem ocultada|figurinha omitida|áudio ocultado|audio omitted/i,
];

function toIso(d: string, m: string, y: string, hh: string, mm: string): string {
  const year = y.length === 2 ? `20${y}` : y;
  return `${year}-${m.padStart(2, "0")}-${d.padStart(2, "0")}T${hh.padStart(2, "0")}:${mm}`;
}

export function parseWhatsAppExport(raw: string): ParsedExport {
  const text = raw.replace(/[‎‏‪-‮﻿]/g, "").replace(/ /g, " ");
  const messages: ExportMessage[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(IOS) || line.match(ANDROID);
    if (m) {
      messages.push({ author: m[6].trim(), text: m[7].trim(), at: toIso(m[1], m[2], m[3], m[4], m[5]) });
    } else if (messages.length > 0 && line.trim()) {
      messages[messages.length - 1].text += `\n${line.trim()}`;
    }
  }
  const clean = messages.filter((msg) => msg.text && !SKIP.some((re) => re.test(msg.text)));
  const counts = new Map<string, number>();
  for (const msg of clean) counts.set(msg.author, (counts.get(msg.author) || 0) + 1);
  const authors = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a);
  return { messages: clean, authors };
}

export function guessJulis(authors: string[]): string {
  return authors.find((a) => /julis|leal|julislealphoto|le cinque/i.test(a)) || authors[0] || "";
}

export interface LabCase {
  index: number;
  history: { from: "cliente" | "julis"; text: string; at: string | null }[];
  actual: string;
}

// One case per moment where Julis answered client messages; keeps the first, a middle and the last two.
export function buildLabCases(messages: ExportMessage[], julis: string, maxCases = 4): LabCase[] {
  const turns = messages.map((m) => ({ from: (m.author === julis ? "julis" : "cliente") as "cliente" | "julis", text: m.text, at: m.at }));
  const cases: LabCase[] = [];
  for (let i = 1; i < turns.length; i++) {
    if (turns[i].from !== "julis" || turns[i - 1].from !== "cliente") continue;
    let j = i;
    const reply: string[] = [];
    while (j < turns.length && turns[j].from === "julis") reply.push(turns[j++].text);
    cases.push({ index: i, history: turns.slice(Math.max(0, i - 30), i), actual: reply.join("\n") });
  }
  if (cases.length <= maxCases) return cases;
  const picks = new Set([0, Math.floor(cases.length / 2), cases.length - 2, cases.length - 1]);
  return [...picks].sort((a, b) => a - b).slice(0, maxCases).map((k) => cases[k]);
}
