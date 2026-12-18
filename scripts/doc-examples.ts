/* The examples the tests run: a code block, and the first  | Input | Output |  table after it in the same
   section (before the next code block or heading). The table can have more columns (an explanation, say);
   the first two are the word and its expected result. */
export function docExamples(md: string): { code: string; rows: [string, string][]; line: number }[] {
  const lines = md.split('\n');
  const out: { code: string; rows: [string, string][]; line: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] !== '```') continue;
    let j = i + 1; const code: string[] = [];
    while (j < lines.length && lines[j] !== '```') code.push(lines[j++]);
    for (let k = j + 1; k < lines.length; k++) {
      if (lines[k].startsWith('```') || /^#{1,4} /.test(lines[k])) break;
      if (/^\| Input \| Output \|/.test(lines[k])) {
        const rows: [string, string][] = [];
        for (let r = k + 2; r < lines.length && lines[r].startsWith('|'); r++) {
          const c = lines[r].split('|').map(x => x.trim());
          rows.push([c[1].replace(/^\*|\*$/g, ''), c[2].replace(/^\*|\*$/g, '')]);
        }
        out.push({ code: code.join('\n'), rows, line: i + 1 });
        break;
      }
    }
    i = j;
  }
  return out;
}
