/* Draws a grammar table as a clean chart image (PNG) for sharing, printing or slides. */
(function () {
  "use strict";
  var C = { ink: "#13262c", muted: "#5a6f77", line: "#d8e1e4", band: "#1d5b68", zebra: "#f3f6f7", rust: "#a8501f", bg: "#ffffff" };
  var SERIF = '"Gentium Plus", "Charis SIL", "Iowan Old Style", Palatino, Georgia, serif';
  var SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif';

  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  /* data: { title, subtitle, cols: [..], rows: [{ label, cells: [{ main, sub }] }] } */
  function draw(data) {
    var scale = 2, pad = 32, cellPad = 16;
    var m = document.createElement("canvas").getContext("2d");
    function width(text, font) { m.font = font; return m.measureText(String(text || "")).width; }
    var F = { title: "700 28px " + SERIF, sub: "16px " + SANS, head: "600 15px " + SANS, label: "600 15px " + SANS, main: "20px " + SERIF, small: "13px " + SANS };
    var hasCols = data.cols.length > 1 || (data.cols[0] || "") !== "";
    var hasSub = data.rows.some(function (r) { return r.cells.some(function (c) { return c && c.sub; }); });
    var labelW = Math.max(90, Math.max.apply(null, data.rows.map(function (r) { return width(r.label, F.label); })) + cellPad * 2);
    var colW = data.cols.map(function (c, j) {
      var w = Math.max(width(c, F.head), 70);
      data.rows.forEach(function (r) { var cell = r.cells[j] || {}; w = Math.max(w, width(cell.main, F.main), width(cell.sub, F.small)); });
      return Math.min(320, w + cellPad * 2);
    });
    var headH = hasCols ? 44 : 0, rowH = hasSub ? 62 : 46;
    var tableW = labelW + colW.reduce(function (a, b) { return a + b; }, 0);
    var titleH = 40 + (data.subtitle ? 26 : 0);
    var W = Math.max(tableW + pad * 2, width(data.title, F.title) + pad * 2, 360), H = pad + titleH + 12 + headH + rowH * data.rows.length + pad + 18;

    var cv = document.createElement("canvas"); cv.width = Math.ceil(W * scale); cv.height = Math.ceil(H * scale);
    var ctx = cv.getContext("2d"); ctx.scale(scale, scale);
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = C.ink; ctx.font = F.title; ctx.fillText(data.title, pad, pad + 28);
    if (data.subtitle) { ctx.fillStyle = C.muted; ctx.font = F.sub; ctx.fillText(data.subtitle, pad, pad + 28 + 26); }

    var x0 = pad, y0 = pad + titleH + 12, tH = headH + rowH * data.rows.length;
    ctx.save(); rr(ctx, x0, y0, tableW, tH, 12); ctx.clip();
    if (hasCols) { ctx.fillStyle = C.band; ctx.fillRect(x0, y0, tableW, headH); }
    data.rows.forEach(function (r, i) { if (i % 2) { ctx.fillStyle = C.zebra; ctx.fillRect(x0, y0 + headH + i * rowH, tableW, rowH); } });
    ctx.restore();
    ctx.strokeStyle = C.line; ctx.lineWidth = 1;
    rr(ctx, x0 + 0.5, y0 + 0.5, tableW - 1, tH - 1, 12); ctx.stroke();
    // column lines
    var x = x0 + labelW;
    colW.forEach(function (w, j) { if (j || labelW) { ctx.beginPath(); ctx.moveTo(x + 0.5, y0 + (hasCols ? headH : 0)); ctx.lineTo(x + 0.5, y0 + tH); ctx.stroke(); } x += w; });
    for (var i = 1; i < data.rows.length; i++) { ctx.beginPath(); ctx.moveTo(x0, y0 + headH + i * rowH + 0.5); ctx.lineTo(x0 + tableW, y0 + headH + i * rowH + 0.5); ctx.stroke(); }
    if (hasCols) {
      ctx.fillStyle = "#ffffff"; ctx.font = F.head; x = x0 + labelW;
      data.cols.forEach(function (c, j) { ctx.fillText(c, x + cellPad, y0 + 28); x += colW[j]; });
    }
    data.rows.forEach(function (r, i) {
      var y = y0 + headH + i * rowH;
      ctx.fillStyle = C.muted; ctx.font = F.label; ctx.fillText(r.label, x0 + cellPad, y + (hasSub ? 37 : 29));
      var xx = x0 + labelW;
      r.cells.forEach(function (cell, j) {
        cell = cell || {};
        ctx.fillStyle = cell.dim ? C.muted : C.ink; ctx.font = F.main; ctx.fillText(cell.main || "—", xx + cellPad, y + (hasSub ? 30 : 30));
        if (cell.sub) { ctx.fillStyle = cell.subColor === "rust" ? C.rust : C.muted; ctx.font = F.small; ctx.fillText(cell.sub, xx + cellPad, y + 50); }
        xx += colW[j];
      });
    });
    ctx.fillStyle = C.muted; ctx.font = "12px " + SANS; ctx.textAlign = "right"; ctx.fillText("Glossopoeia", W - pad, H - 14);
    return cv;
  }

  function png(data) { var cv = draw(data); return new Promise(function (res) { cv.toBlob(function (b) { res(b); }, "image/png"); }); }

  /* reads an HTML table (as made by the grammar editor) into chart data */
  function fromTable(table, title) {
    var trs = Array.prototype.slice.call(table.querySelectorAll("tr")); if (!trs.length) return null;
    var cellsOf = function (tr) { return Array.prototype.slice.call(tr.children).map(function (c) { return c.textContent.trim(); }); };
    var head = cellsOf(trs[0]), body = trs.slice(1).map(cellsOf);
    if (!body.length) { body = [head]; head = head.map(function () { return ""; }); }
    return { title: title, subtitle: "", cols: head.slice(1), rows: body.map(function (r) { return { label: r[0], cells: r.slice(1).map(function (t) { return { main: t }; }) }; }) };
  }

  window.GlossoChart = { draw: draw, png: png, fromTable: fromTable };
})();
