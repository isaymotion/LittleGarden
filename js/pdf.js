/* Little Garden PDF report (version 2.13.1): builds a real PDF file on the device, with no library and no outside request.
   LittleGardenPdf.build(report) returns a Uint8Array. It must stay synchronous: iPhone only opens the share sheet straight after a tap.
   Text uses the PDF's built-in Helvetica. The peso sign is a P with two drawn lines (Helvetica has no peso sign), and anything
   Helvetica cannot write (emoji, Japanese...) is drawn on a canvas and placed as a small picture. */
window.LittleGardenPdf = (() => {
  "use strict";
  const W = 595.28, H = 841.89, M = 38, CW = W - M * 2, BOTTOM = H - 46;
  const INK = "#263e31", MUTED = "#718274", DEEP = "#315b43", LEAF = "#80a878", LINE = "#dfe5d8", SAGE = "#e9f0df", PALE = "#f4f7f1", TRACK = "#edf1e9";
  // Helvetica widths (thousandths of the font size) for characters 32 to 126
  const REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  // other characters: [code in the PDF's WinAnsi encoding, regular width, bold width]
  const EXTRA = {"–":[150,556,556],"—":[151,1000,1000],"‘":[145,222,278],"’":[146,222,278],"“":[147,333,500],"”":[148,333,500],"…":[133,1000,1000],"•":[149,350,350],"·":[183,278,278],"€":[128,556,556],"£":[163,556,556],"¥":[165,556,556],"¢":[162,556,556],"°":[176,400,400],"×":[215,584,584],"®":[174,737,737],"©":[169,737,737]};
  const PESO = "₱", PESO_W = 700;
  const clean = s => String(s ?? "").replace(/[\u00a0\u2000-\u200a\u202f]/g, " ").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ");
  function glyph(ch, bold) {           // -> [code, width], or null when Helvetica cannot write it
    const c = ch.codePointAt(0);
    if (c >= 32 && c <= 126) return [c, (bold ? BOLD : REG)[c - 32]];
    if (EXTRA[ch]) return [EXTRA[ch][0], EXTRA[ch][bold ? 2 : 1]];
    if (c >= 192 && c <= 255) { const b = ch.normalize("NFD").charCodeAt(0); if (b < 127) return [c, (bold ? BOLD : REG)[b - 32]]; }   // é, ñ...
    return null;
  }
  const seg = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("en", {granularity:"grapheme"}) : null;
  const chars = s => seg ? Array.from(seg.segment(s), x => x.segment) : Array.from(s);
  let measure = null;
  const canvasFont = (size, bold) => `${bold ? "700 " : ""}${size}px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif`;
  function pictureWidth(s, size, bold) {
    if (!measure) measure = document.createElement("canvas").getContext("2d");
    measure.font = canvasFont(size, bold); return measure.measureText(s).width;
  }
  function runs(text, bold) {          // splits a line into plain text, peso signs and pictures
    const out = [];
    for (const ch of chars(clean(text).normalize("NFC"))) {
      const g = ch === PESO ? null : glyph(ch, bold) && Array.from(ch).length === 1 ? glyph(ch, bold) : null;
      const kind = ch === PESO ? "peso" : g ? "text" : "pic", last = out[out.length - 1];
      if (kind === "peso" || !last || last.kind !== kind) out.push({kind, s:"", w:kind === "peso" ? PESO_W : 0});
      const r = out[out.length - 1];
      if (g) { r.s += String.fromCharCode(g[0]); r.w += g[1]; } else r.s += ch;
    }
    return out;
  }
  const runWidth = (r, size, bold) => r.kind === "pic" ? pictureWidth(r.s, size, bold) : r.w * size / 1000;
  const widthOf = (text, size, bold) => runs(text, bold).reduce((n, r) => n + runWidth(r, size, bold), 0);
  function wrap(text, max, size, bold) {
    const lines = [];
    for (const para of clean(text).split("\n")) {
      let line = "";
      for (let word of para.split(/\s+/).filter(Boolean)) {
        const joined = line ? `${line} ${word}` : word;
        if (widthOf(joined, size, bold) <= max) { line = joined; continue; }
        if (line) { lines.push(line); line = ""; }
        if (widthOf(word, size, bold) > max) {   // one long word (or Japanese, which has no spaces)
          for (const ch of chars(word)) { if (line && widthOf(line + ch, size, bold) > max) { lines.push(line); line = ch; } else line += ch; }
        } else line = word;
      }
      if (line) lines.push(line);
    }
    return lines.length ? lines : [""];
  }
  const n = v => (Math.round(v * 100) / 100).toString();
  const rgb = hex => [1, 3, 5].map(i => n(parseInt(hex.slice(i, i + 2), 16) / 255)).join(" ");

  function build(rep) {
    const pages = [], images = []; let out, y;
    const newPage = () => { out = []; pages.push(out); y = M; };
    const rect = (x, top, w, h, fill, stroke, r = 0) => {
      const b = H - top - h, k = r * .4477;
      if (fill) out.push(`${rgb(fill)} rg`); if (stroke) out.push(`${rgb(stroke)} RG .7 w`);
      r = Math.min(r, w / 2, h / 2);
      out.push(r > 0 ? `${n(x+r)} ${n(b)} m ${n(x+w-r)} ${n(b)} l ${n(x+w-k)} ${n(b)} ${n(x+w)} ${n(b+k)} ${n(x+w)} ${n(b+r)} c ${n(x+w)} ${n(b+h-r)} l ${n(x+w)} ${n(b+h-k)} ${n(x+w-k)} ${n(b+h)} ${n(x+w-r)} ${n(b+h)} c ${n(x+r)} ${n(b+h)} l ${n(x+k)} ${n(b+h)} ${n(x)} ${n(b+h-k)} ${n(x)} ${n(b+h-r)} c ${n(x)} ${n(b+r)} l ${n(x)} ${n(b+k)} ${n(x+k)} ${n(b)} ${n(x+r)} ${n(b)} c h` : `${n(x)} ${n(b)} ${n(w)} ${n(h)} re`, fill && stroke ? "B" : fill ? "f" : "S");
    };
    const rule = (x1, top, x2, color, w = .7) => out.push(`${rgb(color)} RG ${w} w ${n(x1)} ${n(H-top)} m ${n(x2)} ${n(H-top)} l S`);
    // base = distance from the top of the page to the text's baseline
    const text = (s, x, base, {size = 9, bold = false, color = INK, align = "left", bg = "#ffffff", serif = false} = {}) => {
      if (align === "right") x -= widthOf(s, size, bold);
      const yy = H - base;
      for (const r of runs(s, bold)) {
        const w = runWidth(r, size, bold);
        if (r.kind === "pic") {
          const k = 4, c = document.createElement("canvas"), g = c.getContext("2d"), h = size * 1.4;
          c.width = Math.max(1, Math.ceil(w * k)); c.height = Math.ceil(h * k);
          g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
          g.fillStyle = color; g.font = canvasFont(size * k, bold); g.textBaseline = "alphabetic"; g.fillText(r.s, 0, size * k * 1.05);
          images.push({w:c.width, h:c.height, data:atob(c.toDataURL("image/jpeg", .92).split(",")[1])});
          out.push(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(yy - size * .35)} cm /I${images.length} Do Q`);
        } else {
          const str = r.kind === "peso" ? "P" : r.s.replace(/[\\()]/g, "\\$&");
          out.push(`BT ${rgb(color)} rg /${serif ? "F3" : bold ? "F2" : "F1"} ${n(size)} Tf ${n(x + (r.kind === "peso" ? size * .02 : 0))} ${n(yy)} Td (${str}) Tj ET`);
          if (r.kind === "peso") for (const up of [.54, .41]) out.push(`${rgb(color)} RG ${n(size * .05)} w ${n(x)} ${n(yy + size * up)} m ${n(x + size * .7)} ${n(yy + size * up)} l S`);
        }
        x += w;
      }
    };
    const need = h => { if (y + h > BOTTOM) { newPage(); return true; } return false; };
    const heading = (s, keep = 70) => { need(keep); y += 20; text(s, M, y, {size:13.5, bold:true, color:rep.visual ? DEEP : INK}); y += 7; rule(M, y, W - M, LINE); y += 10; };
    const radius = rep.visual ? 8 : 0;
    const cards = (items, cols) => {
      const gap = rep.visual ? 8 : 0, w = (CW - gap * (cols - 1)) / cols;
      for (let i = 0; i < items.length; i += cols) {
        const row = items.slice(i, i + cols).map(([label, value, note]) => {
          let size = 13; if (cols > 2) while (size > 8 && widthOf(value, size, true) > w - 18) size -= .5;
          return {label, size, lines:wrap(value, w - 18, cols > 2 ? size : 10.5, true), notes:note ? wrap(note, w - 18, 8) : []};
        });
        const h = Math.max(...row.map(c => 27 + c.lines.length * 14 + c.notes.length * 10.5));
        need(h + gap);
        row.forEach((c, j) => {
          const x = M + j * (w + gap); rect(x, y, w, h, PALE, LINE, radius);
          text(c.label, x + 9, y + 15, {size:8, color:MUTED, bg:PALE});
          c.lines.forEach((l, k) => text(l, x + 9, y + 32 + k * 14, {size:cols > 2 ? c.size : 10.5, bold:true, bg:PALE}));
          c.notes.forEach((l, k) => text(l, x + 9, y + 30 + c.lines.length * 14 + k * 10.5, {size:8, color:MUTED, bg:PALE}));
        });
        y += h + gap;
      }
      y += 6;
    };
    // cols: [{t:title, w:width, right}]; a cell is a string, {s, small} or {bar:0..1}; the header repeats on every page
    const table = (cols, rows, total, empty) => {
      const PAD = 6, head = () => { rect(M, y, CW, 20, SAGE, LINE); let x = M; for (const c of cols) { text(c.t, c.right ? x + c.w - PAD : x + PAD, y + 13.5, {size:8.5, bold:true, color:DEEP, align:c.right ? "right" : "left", bg:SAGE}); x += c.w; } y += 20; };
      need(44); head();
      if (!rows.length) { rect(M, y, CW, 24, null, LINE); text(empty, M + PAD, y + 15.5, {color:MUTED}); y += 24; }
      for (const row of rows) {
        const cells = row.map((cell, i) => {
          const o = typeof cell === "string" ? {s:cell} : cell, room = cols[i].w - PAD * 2 - (o.dot ? 12 : 0);
          return {...o, lines:o.s ? wrap(o.s, room, 8.5) : [], smalls:o.small ? wrap(o.small, room, 7.5) : []};
        });
        // a very long note continues on the next page instead of running off the bottom
        const all = cells.map(c => [...c.lines.map(s => ({s, h:11, size:8.5, color:INK})), ...c.smalls.map(s => ({s, h:9.5, size:7.5, color:MUTED}))]);
        let first = true;
        while (first || all.some(a => a.length)) {
          const full = Math.max(18, ...all.map(a => 7 + a.reduce((t, l) => t + l.h, 0)));
          if (y + Math.min(full, 200) > BOTTOM) { newPage(); head(); }
          const h = Math.min(full, BOTTOM - y); let x = M;
          rect(M, y, CW, h, null, LINE);
          cells.forEach((c, i) => {
            let yy = y + 1, room = h - 7;
            if (first && c.dot) rect(x + PAD, y + 5.5, 7, 7, c.dot, null, 3.5);
            if (first && c.bar !== undefined) { const bw = cols[i].w - PAD * 2; rect(x + PAD, y + 5.5, bw, 7, TRACK, null, 3.5); if (c.bar > 0) rect(x + PAD, y + 5.5, Math.max(3, bw * Math.min(1, c.bar)), 7, c.color || LEAF, null, 3.5); }
            while (all[i].length && all[i][0].h <= room + .01) { const l = all[i].shift(); yy += l.h; room -= l.h; text(l.s, cols[i].right ? x + cols[i].w - PAD : x + PAD + (c.dot ? 12 : 0), yy, {size:l.size, color:l.color, align:cols[i].right ? "right" : "left"}); }
            x += cols[i].w;
          });
          y += h; first = false;
        }
      }
      if (total) {
        if (need(20)) head();
        rect(M, y, CW, 20, PALE, LINE); text(total[0], M + PAD, y + 13.5, {size:8.5, bold:true, bg:PALE});
        let x = M; cols.forEach((c, i) => { x += c.w; if (i && total[i]) text(total[i], x - PAD, y + 13.5, {size:8.5, bold:true, align:"right", bg:PALE}); }); y += 20;
      }
      y += 6;
    };

    newPage();
    // heading of the report
    if (rep.visual) rect(M, y, CW, 78, "#f2f6ea", LINE, 12);
    const hx = rep.visual ? M + 16 : M, hr = rep.visual ? W - M - 16 : W - M, bg = rep.visual ? "#f2f6ea" : "#ffffff";
    text("LITTLE GARDEN · EXPENSE TRACKER", hx, y + 20, {size:7.5, bold:true, color:MUTED, bg});
    text(rep.title, hx, y + 45, {size:23, bold:true, serif:true, color:rep.visual ? DEEP : INK, bg});
    text(rep.subtitle, hx, y + 62, {size:9.5, color:MUTED, bg});
    text(rep.label, hr, y + 28, {size:14, bold:true, align:"right", bg});
    text(rep.dates, hr, y + 45, {size:8.5, color:MUTED, align:"right", bg});
    text(rep.generated, hr, y + 58, {size:8.5, color:MUTED, align:"right", bg});
    y += 74; if (rep.visual) y += 14; else { rule(M, y, W - M, DEEP, 1.6); y += 14; }
    cards(rep.metrics, 4);
    if (rep.income) {
      heading("Income and savings", 130); cards(rep.income.metrics, 4);
      table([{t:"Date",w:80},{t:"Source",w:CW-320},{t:"Category",w:140},{t:"Amount (PHP)",w:100,right:true}], rep.income.rows, ["Total income","","",rep.income.total]);
    }
    if (rep.categories) {
      heading("Category breakdown", 100);
      table([{t:"Category",w:180},{t:"",w:CW-335},{t:"Amount (PHP)",w:100,right:true},{t:"Share",w:55,right:true}], rep.categories.map(c => [{s:c.name,dot:c.color},{bar:c.part,color:c.color},c.amount,c.share]), ["Total","",rep.total,rep.categories.length ? "100.0%" : "0.0%"], "No spending to chart for this period.");
    }
    if (rep.trend) {
      heading(rep.trend.title, 100);
      table([{t:rep.trend.unit,w:90},{t:"",w:CW-190},{t:"Amount (PHP)",w:100,right:true}], rep.trend.rows.map(r => [r.label,{bar:r.part,color:DEEP},r.amount]));
    }
    if (rep.insights) { heading("Spending insights", 165); cards(rep.insights, 2); }
    heading(`All transactions (${rep.rows.length})`, 100);
    table([{t:"Date",w:80},{t:"Description / notes",w:CW-320},{t:"Category",w:140},{t:"Amount (PHP)",w:100,right:true}], rep.rows, ["Total for selected period","","",rep.total], "No expenses recorded in this period.");

    pages.forEach((pg, i) => { out = pg; rule(M, H - 34, W - M, LINE); text("Little Garden · Better spending, brighter days.", M, H - 22, {size:7.5, color:MUTED}); text(`${rep.label} · Page ${i + 1} of ${pages.length}`, W - M, H - 22, {size:7.5, color:MUTED, align:"right"}); });

    // put the file together: 1 catalog, 2 page list, 3-5 fonts, 6 info, then pictures, then a page and its drawing for each page
    const objs = [], IMG = 7, PG = IMG + images.length, font = f => `<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`;
    const stream = (dict, data) => `<<${dict}/Length ${data.length}>>\nstream\n${data}\nendstream`;
    objs.push("<</Type/Catalog/Pages 2 0 R/Lang(en-PH)/ViewerPreferences<</DisplayDocTitle true>>>>", `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${PG + i * 2} 0 R`).join(" ")}]>>`, font("Helvetica"), font("Helvetica-Bold"), font("Times-Bold"),
      `<</Title(Little Garden report ${rep.start} to ${rep.end})/Producer(Little Garden)>>`);
    images.forEach(im => objs.push(stream(`/Type/XObject/Subtype/Image/Width ${im.w}/Height ${im.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`, im.data)));
    const xobj = images.length ? `/XObject<<${images.map((_, i) => `/I${i + 1} ${IMG + i} 0 R`).join("")}>>` : "";
    pages.forEach((pg, i) => { objs.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</Font<</F1 3 0 R/F2 4 0 R/F3 5 0 R>>${xobj}>>/Contents ${PG + i * 2 + 1} 0 R>>`, stream("", pg.join("\n"))); });
    const parts = ["%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"], at = []; let pos = parts[0].length;
    objs.forEach((o, i) => { at.push(pos); const s = `${i + 1} 0 obj\n${o}\nendobj\n`; parts.push(s); pos += s.length; });
    parts.push(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map(a => `${String(a).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<</Size ${objs.length + 1}/Root 1 0 R/Info 6 0 R>>\nstartxref\n${pos}\n%%EOF\n`);
    const bin = parts.join(""), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  return {build};
})();
