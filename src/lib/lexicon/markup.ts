/* The grammar documents' plain-text format, kept deliberately small:
     # Heading, ## Subheading, ### Minor heading
     Paragraphs separated by blank lines; **bold**, *italic*
     - list items
     | table | rows |            (a row of --- under the first row makes it a header)
     ex: kanis-i domu            glossed examples: the sentence, its word-by-word gloss
     gl: dog-PL house            (words line up), and a translation; ex: alone is fine
     tr: 'the dogs' house'
     /ipa/ or [ipa]              shown as phonetic transcription
     [[headword]]                a link to that dictionary entry */

export type Inline = { t: 'text' | 'b' | 'i' | 'ipa' | 'link'; v: string; phonetic?: boolean };
export type Block =
  | { type: 'h'; level: 1 | 2 | 3; text: Inline[]; id: string }
  | { type: 'p'; text: Inline[] }
  | { type: 'ul'; items: Inline[][] }
  | { type: 'table'; head: Inline[][] | null; rows: Inline[][][] }
  | { type: 'ex'; n: number; words: string[]; gloss: string[]; free: string | null; raw: string };

export function inline(s: string): Inline[] {
  const out: Inline[] = [];
  const re = /\[\[([^\]\n]{1,120})\]\]|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|(^|[\s(])\/([^\/\n\s][^\/\n]{0,58}?)\/(?=[\s.,;:)!?]|$)|(^|[\s(])\[([^\[\]\n\s][^\[\]\n]{0,58}?)\](?=[\s.,;:)!?]|$)/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    let start = m.index;
    const lead = m[4] ?? m[6] ?? '';
    start += lead.length;
    if (start > last) out.push({ t: 'text', v: s.slice(last, start) });
    if (m[1]) out.push({ t: 'link', v: m[1].trim() });
    else if (m[2]) out.push({ t: 'b', v: m[2] });
    else if (m[3]) out.push({ t: 'i', v: m[3] });
    else if (m[5]) out.push({ t: 'ipa', v: m[5] });
    else if (m[7]) out.push({ t: 'ipa', v: m[7], phonetic: true });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ t: 'text', v: s.slice(last) });
  return out;
}

const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'section';

export function parse(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const out: Block[] = [];
  const ids = new Map<string, number>();
  let i = 0, exN = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const h = line.match(/^(#{1,3})\s+(.+)$/);
    if (h) {
      let id = slug(h[2]); const k = ids.get(id) ?? 0; ids.set(id, k + 1); if (k) id += '-' + (k + 1);
      out.push({ type: 'h', level: h[1].length as 1 | 2 | 3, text: inline(h[2].trim()), id }); i++; continue;
    }
    if (/^\s*\|/.test(line)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        rows.push(lines[i].trim().replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map(c => c.trim())); i++;
      }
      let head: string[] | null = null;
      if (rows.length > 1 && rows[1].every(c => /^:?-{2,}:?$/.test(c))) { head = rows[0]; rows.splice(0, 2); }
      out.push({ type: 'table', head: head ? head.map(inline) : null, rows: rows.map(r => r.map(inline)) });
      continue;
    }
    if (/^\s*ex:/i.test(line)) {
      const words = line.replace(/^\s*ex:\s*/i, '').trim();
      let gloss = '', free: string | null = null; const raw = [line];
      i++;
      while (i < lines.length && /^\s*(gl|tr):/i.test(lines[i])) {
        raw.push(lines[i]);
        if (/^\s*gl:/i.test(lines[i])) gloss = lines[i].replace(/^\s*gl:\s*/i, '').trim(); else free = lines[i].replace(/^\s*tr:\s*/i, '').trim();
        i++;
      }
      out.push({ type: 'ex', n: ++exN, words: words.split(/\s+/).filter(Boolean), gloss: gloss.split(/\s+/).filter(Boolean), free, raw: raw.join('\n') });
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items: Inline[][] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { items.push(inline(lines[i].replace(/^\s*[-*]\s+/, ''))); i++; }
      out.push({ type: 'ul', items }); continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|\s*\||\s*ex:|\s*[-*]\s+)/i.test(lines[i])) { para.push(lines[i].trim()); i++; }
    out.push({ type: 'p', text: inline(para.join(' ')) });
  }
  return out;
}

/** Every [[headword]] a document links to. */
export const links = (src: string) => [...src.matchAll(/\[\[([^\]\n]{1,120})\]\]/g)].map(m => m[1].trim());
/** Gloss abbreviations (PL, 3SG, PST) are shown in small capitals. */
export const isAbbr = (s: string) => /^[A-Z0-9]{1,6}$/.test(s) && /[A-Z]/.test(s);
