export type LineKind = 0 | 1 | 2 | 3;
export const LINE_BLANK: LineKind = 0;
export const LINE_CODE: LineKind = 1;
export const LINE_COMMENT: LineKind = 2;
export const LINE_DECL: LineKind = 3;

export type OutlineSymbol = { name: string; kind: string; line: number; depth: number };

export type CodeMapData = {
  total: number;
  /** Lines per tower; >1 when a long paste is bucketed. */
  bucket: number;
  heights: number[];
  indents: number[];
  kinds: LineKind[];
  previews: string[] | null;
  outline: OutlineSymbol[];
};

const MAX_TOWERS = 4096;
const MAX_PREVIEW_LINES = 3000;
const MAX_OUTLINE = 200;

type Rule = { re: RegExp; kind: string };

const COMMON_RULES: Rule[] = [
  { re: /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)/, kind: 'function' },
  { re: /^\s*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/, kind: 'class' },
  { re: /^\s*(?:export\s+)?interface\s+([A-Za-z_$][\w$]*)/, kind: 'interface' },
  { re: /^\s*(?:export\s+)?type\s+([A-Za-z_$][\w$]*)\s*(?:<[^>]*>)?\s*=/, kind: 'type' },
  { re: /^\s*(?:export\s+)?enum\s+([A-Za-z_$][\w$]*)/, kind: 'enum' },
  {
    re: /^\s*(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s+)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*(?::[^=]+)?=>/,
    kind: 'function',
  },
  { re: /^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)/, kind: 'function' },
  { re: /^\s*func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/, kind: 'function' },
  { re: /^\s*type\s+([A-Za-z_]\w*)\s+(?:struct|interface)\b/, kind: 'type' },
  { re: /^\s*(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+([A-Za-z_]\w*)/, kind: 'function' },
  { re: /^\s*(?:pub(?:\([^)]*\))?\s+)?(?:struct|enum|trait)\s+([A-Za-z_]\w*)/, kind: 'type' },
  { re: /^\s*impl(?:<[^>]*>)?\s+(?:[\w:<>]+\s+for\s+)?([A-Za-z_]\w*)/, kind: 'impl' },
  {
    re: /^\s*(?:(?:public|private|protected|static|final|abstract|internal|virtual|override)\s+)+(?:[\w<>[\],?]+\s+)*?([A-Za-z_]\w*)\s*\([^;]*$/,
    kind: 'method',
  },
  { re: /^\s*(?:module|class)\s+([A-Z]\w*)/, kind: 'class' },
  { re: /^\s*(?:public\s+|private\s+|protected\s+|static\s+)*function\s+&?([A-Za-z_]\w*)/, kind: 'function' },
];

const SQL_RULE: Rule = {
  re: /^\s*create\s+(?:or\s+replace\s+)?(?:table|view|function|index|procedure|trigger)\s+(?:if\s+not\s+exists\s+)?([\w."]+)/i,
  kind: 'table',
};
const CSS_RULE: Rule = { re: /^\s*([^{}@/\s][^{}]*)\{\s*$/, kind: 'rule' };
const BASH_RULE: Rule = { re: /^\s*(?:function\s+)?([A-Za-z_][\w-]*)\s*\(\)\s*\{?/, kind: 'function' };
const YAML_RULE: Rule = { re: /^([A-Za-z_][\w-]*):\s*$/, kind: 'key' };
const HTML_RULE: Rule = { re: /<(h[1-6]|section|main|header|footer|nav|form)\b[^>]*>/i, kind: 'element' };

function rulesFor(language: string): Rule[] {
  switch (language) {
    case 'sql':
      return [SQL_RULE];
    case 'css':
      return [CSS_RULE];
    case 'bash':
      return [BASH_RULE];
    case 'yaml':
      return [YAML_RULE];
    case 'json':
    case 'markdown':
    case 'html':
      return [];
    default:
      return COMMON_RULES;
  }
}

const CONTROL_WORDS = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'else', 'new', 'do', 'try', 'with']);

function matchSymbol(text: string, language: string): { name: string; kind: string } | null {
  if (language === 'markdown') {
    const h = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(text);
    return h ? { name: h[2].slice(0, 80), kind: `h${h[1].length}` } : null;
  }
  if (language === 'html') {
    const m = HTML_RULE.re.exec(text);
    if (!m) return null;
    const inner = /<h[1-6][^>]*>([^<]+)</i.exec(text)?.[1];
    const id = /\bid="([^"]+)"/i.exec(m[0])?.[1];
    return { name: (inner ?? id ?? m[1]).trim().slice(0, 80), kind: m[1].toLowerCase() };
  }
  for (const rule of rulesFor(language)) {
    const m = rule.re.exec(text);
    if (m && m[1] && !CONTROL_WORDS.has(m[1])) return { name: m[1].trim().slice(0, 80), kind: rule.kind };
  }
  return null;
}

const COMMENT_RE = /^\s*(?:\/\/|\/\*|\*(?!\*\s*\w+\s*\*)|--\s|<!--|#(?![!{[]|include|define|if|endif|pragma))/;

export function isCommentLine(text: string, language: string): boolean {
  if (language === 'markdown' || language === 'plaintext') return false;
  if (language === 'css' && /^\s*#/.test(text)) return false;
  return COMMENT_RE.test(text);
}

function indentOf(text: string): number {
  let n = 0;
  for (const ch of text) {
    if (ch === ' ') n += 1;
    else if (ch === '\t') n += 4;
    else break;
  }
  return n;
}

export function extractOutline(lines: string[], language: string): OutlineSymbol[] {
  const out: OutlineSymbol[] = [];
  for (let i = 0; i < lines.length && out.length < MAX_OUTLINE; i++) {
    const text = lines[i];
    if (!text.trim() || text.length > 400 || isCommentLine(text, language)) continue;
    const sym = matchSymbol(text, language);
    if (!sym) continue;
    const depth = language === 'markdown' ? Number(sym.kind.slice(1)) - 1 : Math.min(4, Math.floor(indentOf(text) / 2));
    out.push({ ...sym, line: i + 1, depth });
  }
  return out;
}

export function buildCodeMap(lines: string[], language: string): CodeMapData {
  const outline = extractOutline(lines, language);
  const declLines = new Set(outline.map((s) => s.line - 1));
  const total = lines.length;
  const bucket = Math.max(1, Math.ceil(total / MAX_TOWERS));
  const heights: number[] = [];
  const indents: number[] = [];
  const kinds: LineKind[] = [];

  for (let start = 0; start < total; start += bucket) {
    let h = 0;
    let ind = Infinity;
    let kind: LineKind = LINE_BLANK;
    for (let i = start; i < Math.min(total, start + bucket); i++) {
      const text = lines[i];
      const trimmed = text.trim();
      if (!trimmed) continue;
      h = Math.max(h, Math.min(trimmed.length, 120));
      ind = Math.min(ind, indentOf(text));
      const k: LineKind = declLines.has(i) ? LINE_DECL : isCommentLine(text, language) ? LINE_COMMENT : LINE_CODE;
      if (k === LINE_DECL || (k === LINE_CODE && kind !== LINE_DECL) || kind === LINE_BLANK) kind = k;
    }
    heights.push(h);
    indents.push(Number.isFinite(ind) ? Math.min(ind, 40) : 0);
    kinds.push(kind);
  }

  const previews =
    bucket === 1 && total <= MAX_PREVIEW_LINES ? lines.map((l) => l.trim().slice(0, 64)) : null;

  return { total, bucket, heights, indents, kinds, previews, outline };
}

/** Parses `#L12` or `#L12-L30` (also `#L12-30`) into an ordered, clamped range. */
export function parseLineHash(hash: string, total: number): { start: number; end: number } | null {
  const m = /^#L(\d{1,6})(?:-L?(\d{1,6}))?$/.exec(hash.trim());
  if (!m || total < 1) return null;
  const a = Math.min(Math.max(1, Number(m[1])), total);
  const b = m[2] ? Math.min(Math.max(1, Number(m[2])), total) : a;
  return { start: Math.min(a, b), end: Math.max(a, b) };
}

export function lineHash(start: number, end: number): string {
  return start === end ? `#L${start}` : `#L${start}-L${end}`;
}

const STOP_WORDS = new Set(
  (
    'the and for with that this from return const let var function class import export default async await ' +
    'true false null undefined none self new else elif then while break continue public private protected static ' +
    'void int string bool boolean number float double char long final struct enum impl pub use mod type interface ' +
    'def print println printf console log echo end begin select where insert update delete create table into values ' +
    'not are was has have you your all any can will one two http https www com org html div span text lines marks ' +
    'color size font start end kind value token stickerurls'
  ).split(' '),
);

/** Distinctive identifiers of a text, for "related paste" matching. */
export function identifierSet(text: string, limit = 400): Set<string> {
  const out = new Set<string>();
  const re = /[A-Za-z_][A-Za-z0-9_]{2,39}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) && out.size < limit) {
    const word = m[0];
    const lower = word.toLowerCase();
    if (STOP_WORDS.has(lower) || /^_+$/.test(word)) continue;
    out.add(word);
  }
  return out;
}

export function sharedTerms(a: Set<string>, b: Set<string>): { score: number; shared: string[] } {
  if (a.size === 0 || b.size === 0) return { score: 0, shared: [] };
  const shared: string[] = [];
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const w of small) if (large.has(w)) shared.push(w);
  const union = a.size + b.size - shared.length;
  shared.sort((x, y) => y.length - x.length);
  return { score: shared.length / union, shared };
}

const LANGUAGE_SIGNALS: Array<{ id: string; re: RegExp; weight: number }> = [
  { id: 'typescript', re: /\b(?:interface\s+\w+\s*\{|type\s+\w+\s*=|:\s*(?:string|number|boolean)\b|<\w+>\(|as\s+const\b)/, weight: 3 },
  { id: 'typescript', re: /\bimport\s+type\b|\bexport\s+(?:interface|type)\b/, weight: 4 },
  { id: 'javascript', re: /\b(?:const|let)\s+\w+\s*=|=>|\bfunction\s+\w+\s*\(|console\.log\(|\brequire\(|\bexport\s+default\b/, weight: 2 },
  { id: 'python', re: /^\s*(?:def\s+\w+\(.*\)\s*:|class\s+\w+.*:\s*$|from\s+[\w.]+\s+import\s|import\s+\w+\s*$|elif\b|print\()/m, weight: 3 },
  { id: 'go', re: /^\s*(?:package\s+\w+|func\s+(?:\(\w+\s+\*?\w+\)\s*)?\w+\(|import\s+\(|\w+\s*:=)/m, weight: 3 },
  { id: 'rust', re: /\b(?:fn\s+\w+\s*\(|let\s+mut\b|impl\b|pub\s+fn\b|println!|use\s+std::|->\s*Result<)/, weight: 3 },
  { id: 'java', re: /\b(?:public\s+(?:static\s+)?(?:class|void|final)|System\.out\.println|import\s+java\.)/, weight: 4 },
  { id: 'csharp', re: /\b(?:using\s+System|namespace\s+\w+|Console\.WriteLine|public\s+async\s+Task)/, weight: 4 },
  { id: 'cpp', re: /#include\s*<(?:iostream|vector|string|map)>|\bstd::|\bcout\s*<</, weight: 4 },
  { id: 'c', re: /#include\s*<(?:stdio|stdlib|string)\.h>|\bprintf\s*\(|\bmalloc\s*\(/, weight: 4 },
  { id: 'php', re: /<\?php|\$\w+\s*=|->\w+\(|\becho\s+["$]/, weight: 3 },
  { id: 'ruby', re: /^\s*(?:def\s+\w+[?!]?\s*$|end\s*$|require\s+['"]|puts\s|attr_accessor\b)/m, weight: 2 },
  { id: 'sql', re: /^\s*(?:select\s+.+\s+from\b|insert\s+into\b|create\s+table\b|update\s+\w+\s+set\b|alter\s+table\b)/im, weight: 4 },
  { id: 'html', re: /<(?:!doctype html|html|head|body|div|span|section|p|a\s)[\s>]/i, weight: 3 },
  { id: 'css', re: /^[\s.#\w-[\]:>,*]+\{\s*$|^\s*[\w-]+\s*:\s*[^;{}]+;\s*$/m, weight: 2 },
  { id: 'json', re: /^\s*[{[]\s*$|^\s*"[^"]+"\s*:\s*/m, weight: 2 },
  { id: 'yaml', re: /^[\w-]+:\s*(?:\S.*)?$|^\s+-\s+\w+/m, weight: 1 },
  { id: 'bash', re: /^#!\/(?:usr\/)?bin\/(?:env\s+)?(?:ba|z)?sh|^\s*(?:echo|export|sudo|apt|npm|cd|fi|done)\b|\$\{\w+\}/m, weight: 3 },
  { id: 'markdown', re: /^#{1,6}\s+\S|^\s*[-*]\s+\[[ x]\]|^```|\[[^\]]+\]\([^)]+\)/m, weight: 3 },
];

/** Best-effort language guess; returns null when signals are too weak. */
export function guessLanguage(text: string): string | null {
  const sample = text.slice(0, 8000);
  if (sample.trim().length < 12) return null;
  const trimmed = sample.trim();
  if (/^[{[]/.test(trimmed)) {
    try {
      JSON.parse(text);
      return 'json';
    } catch {
      /* not strict JSON */
    }
  }
  const scores = new Map<string, number>();
  const lines = sample.split('\n');
  for (const { id, re, weight } of LANGUAGE_SIGNALS) {
    const flags = re.flags.includes('g') ? re.flags : `${re.flags}g`;
    const hits = Math.min(6, (sample.match(new RegExp(re.source, flags)) ?? []).length);
    if (hits) scores.set(id, (scores.get(id) ?? 0) + hits * weight);
  }
  const ts = scores.get('typescript') ?? 0;
  if (ts) scores.set('typescript', ts + (scores.get('javascript') ?? 0));
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  if (ranked.length === 0) return null;
  const [best, score] = ranked[0];
  const runnerUp = ranked[1]?.[1] ?? 0;
  const threshold = Math.max(4, Math.min(8, lines.length));
  return score >= threshold && score > runnerUp * 1.2 ? best : null;
}
