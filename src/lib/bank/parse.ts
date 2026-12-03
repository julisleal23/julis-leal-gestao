export interface ParsedTransaction {
  fitid: string | null;
  postedAt: string;
  amount: number;
  description: string;
  dedupeKey: string;
}

export interface ParseResult {
  transactions: ParsedTransaction[];
  accountLabel: string | null;
  format: "ofx" | "csv";
}

export function decodeStatement(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

function hash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

function makeKey(account: string | null, fitid: string | null, date: string, amount: number, desc: string, seq: number): string {
  if (fitid) return `ofx:${account || ""}:${fitid}`;
  return `row:${hash(`${account || ""}|${date}|${amount.toFixed(2)}|${desc}|${seq}`)}`;
}

export function parseBrazilianNumber(raw: string): number | null {
  let s = raw.trim().replace(/R\$\s*/i, "").replace(/\s/g, "");
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  if (s.endsWith("-")) { negative = true; s = s.slice(0, -1); }
  if (s.startsWith("-")) { negative = true; s = s.slice(1); }
  if (s.startsWith("+")) s = s.slice(1);
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

export function parseBrazilianDate(raw: string): string | null {
  const s = raw.trim();
  let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    const year = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${year}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}

function ofxTag(block: string, tag: string): string | null {
  const m = block.match(new RegExp(`<${tag}>([^<\\r\\n]*)`, "i"));
  return m ? m[1].trim() : null;
}

export function parseOFX(text: string): ParseResult {
  const bank = ofxTag(text, "BANKID");
  const acct = ofxTag(text, "ACCTID");
  const accountLabel = acct ? [bank, acct].filter(Boolean).join("/") : null;
  const blocks = text.split(/<STMTTRN>/i).slice(1).map((b) => b.split(/<\/STMTTRN>/i)[0]);

  const transactions: ParsedTransaction[] = [];
  blocks.forEach((block, i) => {
    const dt = ofxTag(block, "DTPOSTED");
    const amountRaw = ofxTag(block, "TRNAMT");
    if (!dt || !amountRaw) return;
    const postedAt = `${dt.slice(0, 4)}-${dt.slice(4, 6)}-${dt.slice(6, 8)}`;
    const amount = Number(amountRaw.replace(",", "."));
    if (!Number.isFinite(amount)) return;
    const fitid = ofxTag(block, "FITID");
    const description = [ofxTag(block, "NAME"), ofxTag(block, "MEMO")].filter(Boolean).join(" · ");
    transactions.push({ fitid, postedAt, amount, description, dedupeKey: makeKey(accountLabel, fitid, postedAt, amount, description, i) });
  });
  return { transactions, accountLabel, format: "ofx" };
}

function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (quoted && line[i + 1] === '"') { cur += '"'; i++; }
      else quoted = !quoted;
    } else if (c === sep && !quoted) {
      out.push(cur);
      cur = "";
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out.map((v) => v.trim());
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

export function parseCSV(text: string): ParseResult {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const sample = lines.slice(0, 10).join("\n");
  const sep = (sample.match(/;/g) || []).length >= (sample.match(/,/g) || []).length / 2 ? ";" : ",";

  const headerIndex = lines.findIndex((l) => {
    const h = normalizeHeader(l);
    return /data/.test(h) && /(valor|credito|entrada|quantia|montante)/.test(h);
  });
  if (headerIndex === -1) {
    throw new Error("Não encontrei as colunas de data e valor no CSV. Exporte o extrato com cabeçalho (Data, Descrição, Valor).");
  }

  const headers = splitCsvLine(lines[headerIndex], sep).map(normalizeHeader);
  const find = (...patterns: RegExp[]) => headers.findIndex((h) => patterns.some((p) => p.test(h)));
  const dateCol = find(/^data( lancamento| do lancamento| mov| movimento)?$/, /^data/);
  const valueCol = find(/^valor( \(r\$\))?$/, /^valor/, /^quantia/, /^montante/);
  const creditCol = find(/credito|entrada/);
  const debitCol = find(/debito|saida/);
  const descCols = headers
    .map((h, i) => (/(descri|historico|lancamento|memo|detalhe|nome|identifica|complemento)/.test(h) && i !== dateCol ? i : -1))
    .filter((i) => i >= 0);

  if (dateCol === -1 || (valueCol === -1 && creditCol === -1)) {
    throw new Error("Não reconheci as colunas do CSV. Preciso de uma coluna de Data e uma de Valor (ou Crédito).");
  }

  const transactions: ParsedTransaction[] = [];
  lines.slice(headerIndex + 1).forEach((line, i) => {
    const cols = splitCsvLine(line, sep);
    const postedAt = parseBrazilianDate(cols[dateCol] || "");
    if (!postedAt) return;
    let amount: number | null = null;
    if (valueCol >= 0) {
      amount = parseBrazilianNumber(cols[valueCol] || "");
    } else {
      const credit = parseBrazilianNumber(cols[creditCol] || "") || 0;
      const debit = debitCol >= 0 ? parseBrazilianNumber(cols[debitCol] || "") || 0 : 0;
      amount = Math.abs(credit) - Math.abs(debit);
    }
    if (amount === null || amount === 0) return;
    const description = descCols.map((c) => cols[c]).filter(Boolean).join(" · ");
    transactions.push({ fitid: null, postedAt, amount, description, dedupeKey: makeKey(null, null, postedAt, amount, description, i) });
  });
  return { transactions, accountLabel: null, format: "csv" };
}

export function parseStatement(text: string, filename: string): ParseResult {
  if (/<OFX>|OFXHEADER/i.test(text) || /\.ofx$/i.test(filename)) return parseOFX(text);
  return parseCSV(text);
}
