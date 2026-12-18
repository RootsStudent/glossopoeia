/* Code blocks followed by an  | Input | Output |  table in a docs page: the examples the tests run. */
export function docExamples(md: string): { code: string; rows: [string, string][]; line: number }[] {
  const lines = md.split('\n');
  const out: { code: string; rows: [string, string][]; line: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] !== '```') continue;
    let j = i + 1; const code: string[] = [];
    while (j < lines.length && lines[j] !== '```') code.push(lines[j++]);
    let k = j + 1; while (k < lines.length && lines[k].trim() === '') k++;
    if (/^\| Input \| Output \|/.test(lines[k] ?? '')) {
      const rows: [string, string][] = [];
      for (let r = k + 2; r < lines.length && lines[r].startsWith('|'); r++) { const c = lines[r].split('|').map(x => x.trim()); rows.push([c[1], c[2]]); }
      out.push({ code: code.join('\n'), rows, line: i + 1 });
    }
    i = j;
  }
  return out;
}
