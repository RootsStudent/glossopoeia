/* A small Markdown renderer for the documentation (our own content, so no untrusted input):
   headings (with ids), paragraphs, lists (one level, ordered or not), fenced code, tables,
   block quotes (rendered as notes), rules, and inline code, bold, italic, links and <kbd>Ctrl K</kbd>. */

export interface Heading { level: 2 | 3; id: string; text: string }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';

/** inline: `code`, **bold**, *italic*, [text](href), <kbd>keys</kbd> */
export function inline(src: string, link: (href: string) => string = h => h): string {
  const parts: string[] = [];
  // pull code spans out first so their contents stay literal
  const re = /`([^`]+)`|<kbd>([^<]+)<\/kbd>/g;
  let last = 0, m: RegExpExecArray | null;
  const rest = (s: string) => esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_x, t: string, h: string) => {
      const href = link(h.replace(/&amp;/g, '&'));
      const ext = /^https?:/.test(href);
      return `<a href="${esc(href)}"${ext ? ' rel="noreferrer" target="_blank"' : ''}>${t}</a>`;
    });
  while ((m = re.exec(src))) {
    parts.push(rest(src.slice(last, m.index)));
    parts.push(m[1] != null ? `<code>${esc(m[1])}</code>` : `<kbd>${esc(m[2])}</kbd>`);
    last = m.index + m[0].length;
  }
  parts.push(rest(src.slice(last)));
  return parts.join('');
}

export function render(md: string, link?: (href: string) => string): { html: string; headings: Heading[] } {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  const headings: Heading[] = [];
  const used = new Set<string>();
  const il = (s: string) => inline(s, link);
  let i = 0;
  const isBlockStart = (l: string) => /^(#{1,4}\s|```|>|\s*[-*]\s|\s*\d+\.\s|\||---\s*$)/.test(l);
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m: RegExpExecArray | null;
    if ((m = /^(#{1,4})\s+(.*)$/.exec(l))) {
      const level = Math.min(4, m[1].length);
      const text = m[2].trim();
      let id = slugify(text), k = 2;
      while (used.has(id)) id = `${slugify(text)}-${k++}`;
      used.add(id);
      if (level === 2 || level === 3) headings.push({ level, id, text: text.replace(/`/g, '') });
      out.push(level === 1 ? `<h1>${il(text)}</h1>` : `<h${level} id="${id}"><a class="dc-anchor" href="#${id}" aria-hidden="true">#</a>${il(text)}</h${level}>`);
      i++; continue;
    }
    if (l.startsWith('```')) {
      const lang = l.slice(3).trim();
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) body.push(lines[i++]);
      i++;
      out.push(`<pre class="dc-code"${lang ? ` data-lang="${esc(lang)}"` : ''}><code>${esc(body.join('\n'))}</code></pre>`);
      continue;
    }
    if (/^---\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (l.startsWith('>')) {
      const body: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) body.push(lines[i++].replace(/^>\s?/, ''));
      const text = body.join('\n');
      const kind = /^\*\*(Warning|Careful)/i.test(text) ? 'warn' : /^\*\*Tip/i.test(text) ? 'tip' : 'note';
      out.push(`<aside class="dc-note ${kind}">${render(text, link).html}</aside>`);
      continue;
    }
    if (l.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith('|')) {
        rows.push(lines[i].trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|')));
        i++;
      }
      const head = rows.length > 1 && rows[1].every(c => /^:?-{2,}:?$/.test(c)) ? rows[0] : null;
      const body = head ? rows.slice(2) : rows;
      out.push(`<div class="dc-table"><table>${head ? `<thead><tr>${head.map(c => `<th>${il(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${body.map(r => `<tr>${r.map(c => `<td>${il(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s/.test(l)) {
      const ordered = /^\s*\d+\./.test(l);
      const items: string[] = [];
      while (i < lines.length && (/^\s*([-*]|\d+\.)\s/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        const cur = lines[i];
        if (/^\s*([-*]|\d+\.)\s/.test(cur)) items.push(cur.replace(/^\s*([-*]|\d+\.)\s+/, ''));
        else items[items.length - 1] += ' ' + cur.trim();
        i++;
      }
      out.push(`<${ordered ? 'ol' : 'ul'}>${items.map(x => `<li>${il(x)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) para.push(lines[i++].trim());
    if (!para.length) { para.push(lines[i++].trim()); }
    out.push(`<p>${il(para.join(' '))}</p>`);
  }
  return { html: out.join('\n'), headings };
}

/** plain text of a Markdown document, for search */
export const plain = (md: string) => md.replace(/```[\s\S]*?```/g, ' ').replace(/[#>*`|_[\]()-]/g, ' ').replace(/\s+/g, ' ').trim();
