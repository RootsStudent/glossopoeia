/* Glossopoeia: makes a PDF in the browser, without the print dialog (which phones and
   home-screen apps often don't have). Pages are laid out on a canvas, so any script or
   IPA symbol the browser can show comes out right, then stored in the PDF as images.

   GlossoPDF.make({ title, subtitle, footer, blocks }) → Promise<Blob>
   blocks: { t: "h1"|"h2"|"h3", text } · { t: "md", src } (paragraphs, lists, tables, quotes, code, gloss)
           { t: "chart", data: { title, subtitle, cols, rows: [{ label, cells: [{ main, sub }] }] } } · { t: "break" } */
(function (root) {
  "use strict";
  var PW = 595.28, PH = 841.89, M = 50, S = 2.2;   // A4 in points, margin, pixels per point
  var INK = "#1d2428", MUTED = "#5d6a70", LINE = "#cfd8dc", HEADBG = "#e3eef0", ACCENT = "#1f5c66", CODEBG = "#f1f4f5";

  function fonts() {
    var cs = getComputedStyle(document.documentElement);
    var ui = (cs.getPropertyValue("--ui") || "").trim() || "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
    var head = (cs.getPropertyValue("--head") || "").trim() || "Georgia, serif";
    var mono = (cs.getPropertyValue("--mono") || "").trim() || "Menlo, Consolas, monospace";
    return { ui: ui, head: head, mono: mono };
  }

  /* ---- inline markdown: **bold**, *italic*, `code` → runs */
  function runs(src) {
    var out = [], re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g, last = 0, m;
    src = String(src || "");
    while ((m = re.exec(src))) {
      if (m.index > last) out.push({ text: src.slice(last, m.index) });
      var s = m[0];
      if (s.slice(0, 2) === "**") out.push({ text: s.slice(2, -2), b: true });
      else if (s[0] === "`") out.push({ text: s.slice(1, -1), code: true });
      else out.push({ text: s.slice(1, -1), i: true });
      last = m.index + s.length;
    }
    if (last < src.length) out.push({ text: src.slice(last) });
    return out;
  }

  function Doc(opt) {
    this.F = fonts(); this.pages = []; this.opt = opt; this.page();
  }
  Doc.prototype.page = function () {
    var c = document.createElement("canvas"); c.width = Math.round(PW * S); c.height = Math.round(PH * S);
    var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.scale(S, S); g.textBaseline = "alphabetic";
    this.pages.push(c); this.g = g; this.y = M;
    if (this.opt.footer) {
      g.font = "8.5px " + this.F.ui; g.fillStyle = MUTED;
      g.fillText(this.opt.footer, M, PH - 26);
      var n = String(this.pages.length); g.fillText(n, PW - M - g.measureText(n).width, PH - 26);
    }
  };
  Doc.prototype.room = function (h) { if (this.y + h > PH - M) this.page(); };
  Doc.prototype.font = function (r, size, base) {
    var fam = r.code ? this.F.mono : (base || this.F.ui);
    return (r.i ? "italic " : "") + (r.b ? "600 " : "") + (r.code ? size * 0.9 : size) + "px " + fam;
  };
  /* lay out runs into lines of at most width w */
  Doc.prototype.wrap = function (rs, size, w, base) {
    var g = this.g, lines = [], line = [], lw = 0, self = this;
    rs.forEach(function (r) {
      var parts = r.text.split(/(\s+)/);
      parts.forEach(function (p) {
        if (!p) return;
        g.font = self.font(r, size, base);
        var pw = g.measureText(p).width;
        if (/^\s+$/.test(p)) { if (line.length) { line.push({ r: r, s: " ", w: g.measureText(" ").width }); lw += g.measureText(" ").width; } return; }
        if (lw + pw > w && line.length) {
          while (line.length && line[line.length - 1].s === " ") { lw -= line[line.length - 1].w; line.pop(); }
          lines.push(line); line = []; lw = 0;
        }
        // a single word longer than the line: break it by letters
        if (pw > w) {
          var buf = "";
          Array.from(p).forEach(function (ch) { var t = buf + ch; if (g.measureText(t).width > w && buf) { lines.push([{ r: r, s: buf, w: g.measureText(buf).width }]); buf = ch; } else buf = t; });
          p = buf; pw = g.measureText(p).width;
        }
        line.push({ r: r, s: p, w: pw }); lw += pw;
      });
    });
    if (line.length) lines.push(line);
    return lines;
  };
  Doc.prototype.drawLine = function (line, x, y, size, base, color) {
    var g = this.g, self = this;
    line.forEach(function (t) {
      g.font = self.font(t.r, size, base);
      if (t.r.code && t.s !== " ") { g.fillStyle = CODEBG; g.fillRect(x - 1, y - size * 0.82, t.w + 2, size * 1.12); }
      g.fillStyle = t.r.code ? ACCENT : (color || INK);
      g.fillText(t.s, x, y); x += t.w;
    });
  };
  Doc.prototype.text = function (rs, o) {
    o = o || {};
    var size = o.size || 10.5, lh = size * (o.lh || 1.45), x = M + (o.indent || 0), w = PW - M - x, base = o.base;
    var lines = this.wrap(rs, size, w, base), self = this;
    lines.forEach(function (line, k) {
      self.room(lh);
      if (k === 0 && o.bullet) { self.g.font = size + "px " + self.F.ui; self.g.fillStyle = MUTED; self.g.fillText(o.bullet, x - (o.bulletW || 12), self.y + size); }
      self.drawLine(line, x, self.y + size, size, base, o.color);
      self.y += lh;
    });
    return lines.length;
  };
  Doc.prototype.heading = function (text, level) {
    var size = level === 1 ? 22 : level === 2 ? 15 : 12.5;
    this.room(size * 2.6 + 30);   // keep a heading with at least a few lines after it
    this.y += level === 1 ? 0 : size * 0.7;
    this.text(runs(text), { size: size, lh: 1.25, base: this.F.head, color: level === 3 ? ACCENT : INK });
    if (level === 2) { this.g.strokeStyle = LINE; this.g.lineWidth = 0.6; this.g.beginPath(); this.g.moveTo(M, this.y + 1); this.g.lineTo(PW - M, this.y + 1); this.g.stroke(); }
    this.y += level === 1 ? 6 : 6;
  };
  /* a table: rows of cells, each cell a list of runs (and an optional small second line) */
  Doc.prototype.table = function (rows, o) {
    o = o || {};
    var g = this.g, self = this, size = o.size || 9.5, pad = 4, n = 0;
    rows.forEach(function (r) { n = Math.max(n, r.length); });
    if (!n) return;
    var avail = PW - 2 * M, nat = [];
    for (var c = 0; c < n; c++) {
      var mx = 20;
      rows.forEach(function (r) {
        var cell = r[c]; if (!cell) return;
        g.font = self.font({ b: cell.head }, size, self.F.ui);
        var t = cell.runs.map(function (x) { return x.text; }).join(""); mx = Math.max(mx, g.measureText(t).width + 2 * pad + 2);
        if (cell.sub) { g.font = size * 0.82 + "px " + self.F.ui; mx = Math.max(mx, g.measureText(cell.sub).width + 2 * pad + 2); }
      });
      nat.push(Math.min(mx, avail * 0.6));
    }
    var tot = nat.reduce(function (a, b) { return a + b; }, 0), widths = nat.map(function (w) { return tot > avail ? w * avail / tot : w; });
    var tw = widths.reduce(function (a, b) { return a + b; }, 0);
    function measure(r) {
      var laid = [], hgt = 0;
      for (var c = 0; c < n; c++) {
        var cell = r[c] || { runs: [] }, inner = widths[c] - 2 * pad;
        var lines = self.wrap(cell.head ? cell.runs.map(function (x) { return { text: x.text, b: true, i: x.i }; }) : cell.runs, size, inner, cell.base);
        laid.push({ cell: cell, lines: lines }); hgt = Math.max(hgt, lines.length * size * 1.3 + (cell.sub ? size * 1.15 : 0));
      }
      return { laid: laid, h: hgt + 2 * pad };
    }
    function draw(r, m) {
      var g = self.g, x = M, y0 = self.y;
      if (r[0] && r[0].head) { g.fillStyle = HEADBG; g.fillRect(M, y0, tw, m.h); }
      m.laid.forEach(function (L, c) {
        var yy = y0 + pad + size;
        L.lines.forEach(function (line) { self.drawLine(line, x + pad, yy, size, L.cell.base, L.cell.dim ? MUTED : (L.cell.head ? ACCENT : INK)); yy += size * 1.3; });
        if (L.cell.sub) { g.font = size * 0.82 + "px " + self.F.ui; g.fillStyle = MUTED; g.fillText(L.cell.sub, x + pad, yy - size * 0.15); }
        x += widths[c];
      });
      g.strokeStyle = LINE; g.lineWidth = 0.5;
      g.strokeRect(M, y0, tw, m.h);
      x = M; for (var c2 = 0; c2 < n - 1; c2++) { x += widths[c2]; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + m.h); g.stroke(); }
      self.y += m.h;
    }
    var headRow = rows[0] && rows[0][0] && rows[0][0].head ? rows[0] : null, headM = headRow ? measure(headRow) : null;
    rows.forEach(function (r, ri) {
      var m = measure(r), pg = self.pages.length;
      self.room(m.h + (ri === 0 && headRow ? 30 : 0));
      if (self.pages.length !== pg && headRow && ri > 0) draw(headRow, headM);   // repeat the header row on a new page
      draw(r, m);
    });
    this.y += 8;
  };
  Doc.prototype.gloss = function (lines) {
    lines = lines.filter(function (x) { return x.trim(); });
    // labelled examples (text: ipa: morph: gloss: tr: note:) become the short form, with text and IPA first
    var f = {}, self0 = this;
    if (lines.some(function (l) { return /^\s*(text|ipa|morph|seg|gloss|tr|trans|note)\s*:/i.test(l); })) {
      lines.forEach(function (l) { var m = l.match(/^\s*(text|ipa|morph|seg|gloss|tr|trans|note)\s*:\s*(.*)$/i); if (m) { var k = m[1].toLowerCase(); k = k === "seg" ? "morph" : k === "trans" ? "tr" : k; f[k] = m[2].trim(); } });
      if (f.text && f.morph) self0.text(runs("*" + f.text + "*"), { indent: 14, size: 10.5 });
      if (f.ipa) self0.text(runs(/^[\[\/]/.test(f.ipa) ? f.ipa : "[" + f.ipa + "]"), { indent: 14, size: 10 });
      lines = [f.morph || f.text || "", f.gloss || ""].concat(f.tr ? [/^['‘"“]/.test(f.tr) ? f.tr : "‘" + f.tr + "’"] : []).concat(f.note ? [f.note] : []);
    }
    var a = (lines[0] || "").trim().split(/\s+/), b = (lines[1] || "").trim().split(/\s+/), g = this.g, self = this, size = 10.5;
    var cols = a.map(function (w, k) {
      g.font = "600 " + size + "px " + self.F.head; var w1 = g.measureText(w).width;
      g.font = size * 0.85 + "px " + self.F.ui; var w2 = g.measureText(b[k] || "").width;
      return { a: w, b: b[k] || "", w: Math.max(w1, w2) + 12 };
    });
    var x = M + 14;
    this.room(size * 3); g = this.g;
    var y = this.y;
    cols.forEach(function (c) {
      if (x + c.w > PW - M) { x = M + 14; y += size * 2.7; self.y = y; self.room(size * 3); y = self.y; g = self.g; }
      g.font = "600 " + size + "px " + self.F.head; g.fillStyle = INK; g.fillText(c.a, x, y + size);
      g.font = size * 0.85 + "px " + self.F.ui; g.fillStyle = MUTED; g.fillText(c.b, x, y + size * 2.15);
      x += c.w;
    });
    this.y = y + size * 2.8;
    lines.slice(2).forEach(function (t) { self.text(runs(t.trim()), { indent: 14, size: 10.5 }); });
    this.y += 6;
  };
  Doc.prototype.md = function (src) {
    var lines = String(src || "").replace(/\r/g, "").split("\n"), i = 0, self = this;
    var START = /^(```|#{1,4}\s|\s*\||\s*[-*]\s+|\s*\d+[.)]\s+|>)/;
    while (i < lines.length) {
      var l = lines[i];
      if (!l.trim()) { i++; continue; }
      var fm = l.match(/^```\s*(\w*)\s*$/);
      if (fm) {
        var buf = []; i++; while (i < lines.length && !/^```\s*$/.test(lines[i])) buf.push(lines[i++]); i++;
        if (fm[1] === "gloss") this.gloss(buf);
        else buf.forEach(function (t) { self.text([{ text: t, code: true }], { size: 9.5, lh: 1.35, indent: 8 }); });
        this.y += 4; continue;
      }
      var hm = l.match(/^(#{1,4})\s+(.*)$/);
      if (hm) { this.heading(hm[2], 3); i++; continue; }
      if (/^\s*\|/.test(l)) {
        var rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
        var cells = rows.filter(function (r) { return !/^\s*\|?\s*:?-{2,}/.test(r); }).map(function (r, k) {
          return r.trim().replace(/^\|/, "").replace(/\|\s*$/, "").split("|").map(function (c) { return { runs: runs(c.trim()), head: k === 0 && rows.length > 1 && /^\s*\|?\s*:?-{2,}/.test(rows[1]) }; });
        });
        this.y += 2; this.table(cells); continue;
      }
      if (/^\s*[-*]\s+/.test(l)) { while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) this.text(runs(lines[i++].replace(/^\s*[-*]\s+/, "")), { indent: 16, bullet: "•", bulletW: 11 }); this.y += 4; continue; }
      if (/^\s*\d+[.)]\s+/.test(l)) { var k = 1; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) this.text(runs(lines[i++].replace(/^\s*\d+[.)]\s+/, "")), { indent: 18, bullet: (k++) + ".", bulletW: 16 }); this.y += 4; continue; }
      if (/^>/.test(l)) {
        var q = []; while (i < lines.length && /^>/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ""));
        var y0 = this.y, pg = this.pages.length;
        this.text(runs(q.join(" ")).map(function (r) { r.i = true; return r; }), { indent: 14, color: MUTED });
        if (this.pages.length === pg) { this.g.fillStyle = LINE; this.g.fillRect(M + 3, y0, 2, this.y - y0); }
        this.y += 6; continue;
      }
      var para = [l.trim()]; i++;
      while (i < lines.length && lines[i].trim() && !START.test(lines[i])) para.push(lines[i++].trim());
      this.text(runs(para.join(" "))); this.y += 6;
    }
  };
  Doc.prototype.chart = function (d) {
    this.room(70);
    this.text([{ text: d.title, b: true }], { size: 11, base: this.F.head });
    if (d.subtitle) this.text([{ text: d.subtitle }], { size: 9, color: MUTED });
    this.y += 3;
    var rows = [[{ runs: [{ text: "" }], head: true }].concat(d.cols.map(function (c) { return { runs: [{ text: c }], head: true }; }))];
    var self = this;
    d.rows.forEach(function (r) {
      rows.push([{ runs: [{ text: r.label, b: true }] }].concat(r.cells.map(function (c) { return { runs: [{ text: c.main }], sub: c.sub || "", dim: c.dim, base: self.F.head }; })));
    });
    this.table(rows, { size: 10 });
  };

  /* ---- the PDF file: one JPEG image per page */
  function b64bytes(dataUrl) {
    var s = atob(dataUrl.split(",")[1]), a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  function writePDF(canvases, title) {
    var enc = new TextEncoder(), parts = [], off = 0, offs = [];
    function push(x) { var b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); off += b.length; }
    function obj(n, body) { offs[n] = off; push(n + " 0 obj\n"); body(); push("\nendobj\n"); }
    var n = canvases.length, pageIds = [];
    for (var k = 0; k < n; k++) pageIds.push(4 + k * 3);
    push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    obj(1, function () { push("<< /Type /Catalog /Pages 2 0 R >>"); });
    obj(2, function () { push("<< /Type /Pages /Count " + n + " /Kids [" + pageIds.map(function (i) { return i + " 0 R"; }).join(" ") + "] >>"); });
    var t = String(title || "Glossopoeia").replace(/[()\\]/g, "").replace(/[^\x20-\x7e]/g, "");
    obj(3, function () { push("<< /Title (" + t + ") /Creator (Glossopoeia) >>"); });
    canvases.forEach(function (c, k) {
      var pid = pageIds[k], img = b64bytes(c.toDataURL("image/jpeg", 0.86));
      var content = "q " + PW.toFixed(2) + " 0 0 " + PH.toFixed(2) + " 0 0 cm /Im0 Do Q";
      obj(pid, function () { push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + PW.toFixed(2) + " " + PH.toFixed(2) + "] /Resources << /XObject << /Im0 " + (pid + 2) + " 0 R >> >> /Contents " + (pid + 1) + " 0 R >>"); });
      obj(pid + 1, function () { push("<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream"); });
      obj(pid + 2, function () { push("<< /Type /XObject /Subtype /Image /Width " + c.width + " /Height " + c.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + img.length + " >>\nstream\n"); push(img); push("\nendstream"); });
    });
    var total = 4 + n * 3, xref = off;
    push("xref\n0 " + total + "\n0000000000 65535 f \n");
    for (var i = 1; i < total; i++) push(String(offs[i]).padStart(10, "0") + " 00000 n \n");
    push("trailer\n<< /Size " + total + " /Root 1 0 R /Info 3 0 R >>\nstartxref\n" + xref + "\n%%EOF");
    return new Blob(parts, { type: "application/pdf" });
  }

  function make(opt) {
    var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return ready.then(function () {
      var d = new Doc(opt);
      d.text([{ text: opt.title || "" }], { size: 24, lh: 1.2, base: d.F.head });
      if (opt.subtitle) d.text([{ text: opt.subtitle }], { size: 10.5, color: MUTED });
      d.y += 10;
      (opt.blocks || []).forEach(function (b) {
        if (b.t === "h1") d.heading(b.text, 1);
        else if (b.t === "h2") d.heading(b.text, 2);
        else if (b.t === "h3") d.heading(b.text, 3);
        else if (b.t === "md") d.md(b.src);
        else if (b.t === "chart") d.chart(b.data);
        else if (b.t === "break") d.page();
      });
      return writePDF(d.pages, opt.title);
    });
  }
  root.GlossoPDF = { make: make, _runs: runs };
})(typeof window !== "undefined" ? window : globalThis);
