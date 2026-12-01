// Вспомогательные функции генерации пояснительной записки (.docx) по ГОСТ 7.32-2017.
import fs from 'node:fs';
import {
  AlignmentType, BorderStyle, HeadingLevel, ImageRun, LevelFormat, Paragraph, ShadingType,
  Table, TableCell, TableRow, TextRun, WidthType, VerticalAlign, PageBreak,
} from 'docx';

export const FONT = 'Times New Roman';
export const MONO = 'Courier New';
export const CONTENT_W = 9355; // ширина текста, twips (210 − 30 − 15 мм)
const INDENT = 709;            // абзацный отступ 1,25 см
const LINE = 360;              // полуторный интервал

// ---------- Узлы контента (двухпроходная сборка для нумерации рисунков/таблиц) ----------
export const nodes = [];
const add = (n) => { nodes.push(n); return n; };

export const h1 = (text, opts = {}) => add({ kind: 'h1', text, ...opts });
export const h2 = (text) => add({ kind: 'h2', text });
export const h3 = (text) => add({ kind: 'h3', text });
export const p = (...texts) => texts.forEach((text) => add({ kind: 'p', text }));
export const pNoIndent = (text, opts = {}) => add({ kind: 'p', text, noIndent: true, ...opts });
export const ul = (items) => items.forEach((text) => add({ kind: 'li', text, list: 'dash' }));
export const ol = (items, opts = {}) => { const id = `num${nodes.length}`; items.forEach((text) => add({ kind: 'li', text, list: id, ...opts })); };
export const fig = (key, file, caption, maxW = 480, maxH = 700) => add({ kind: 'fig', key, file, caption, maxW, maxH });
export const tab = (key, caption, headers, rows, widths, opts = {}) => add({ kind: 'tab', key, caption, headers, rows, widths, ...opts });
export const code = (text, caption) => add({ kind: 'code', text, caption });
export const pageBreak = () => add({ kind: 'break' });
export const raw = (para) => add({ kind: 'raw', para });

// ---------- Встроенная разметка: **жирный**, `код`, {fig:key}, {tab:key} ----------
function runs(text, base = {}) {
  const out = [];
  for (const part of text.split(/(\*\*[^*]+\*\*|`[^`]+`)/)) {
    if (!part) continue;
    if (part.startsWith('**')) out.push(new TextRun({ text: part.slice(2, -2), bold: true, font: FONT, ...base }));
    else if (part.startsWith('`')) out.push(new TextRun({ text: part.slice(1, -1), font: MONO, size: (base.size || 28) - 4 }));
    else out.push(new TextRun({ text: part, font: FONT, ...base }));
  }
  return out;
}

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), data: b };
}

const cellBorder = { style: BorderStyle.SINGLE, size: 4, color: '000000' };
const borders = { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder };

function cell(text, width, { header = false, align = AlignmentType.LEFT } = {}) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders,
    verticalAlign: VerticalAlign.CENTER,
    shading: header ? { type: ShadingType.CLEAR, color: 'auto', fill: 'E7E6E6' } : undefined,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: String(text).split('\n').map((line) => new Paragraph({
      alignment: header ? AlignmentType.CENTER : align,
      spacing: { line: 240, before: 0, after: 0 },
      children: runs(line, { size: 24, bold: header || undefined }),
    })),
  });
}

/** Преобразует узлы в элементы docx, проставляя номера рисунков и таблиц. */
export function render() {
  const figNo = {}; const tabNo = {};
  let f = 0; let t = 0;
  for (const n of nodes) {
    // В приложениях нумерация своя (label: «Г.1»), в основной части — сквозная
    if (n.kind === 'fig') figNo[n.key] = n.label || ++f;
    if (n.kind === 'tab' && n.key) tabNo[n.key] = n.label || ++t;
  }
  const resolve = (s) => s
    .replace(/\{fig:([\w-]+)\}/g, (_, k) => { if (!figNo[k]) throw new Error(`нет рисунка ${k}`); return String(figNo[k]); })
    .replace(/\{tab:([\w-]+)\}/g, (_, k) => { if (!tabNo[k]) throw new Error(`нет таблицы ${k}`); return String(tabNo[k]); });

  const out = [];
  let listCounter = 0;
  const listRefs = {};
  for (const n of nodes) {
    switch (n.kind) {
      case 'h1':
        out.push(new Paragraph({
          heading: HeadingLevel.HEADING_1,
          alignment: n.left ? AlignmentType.LEFT : AlignmentType.CENTER,
          indent: n.left ? { firstLine: INDENT } : undefined,
          pageBreakBefore: n.noBreak ? false : true,
          children: [
            new TextRun({ text: n.text, font: FONT, bold: true, size: 28 }),
            // Для приложений: «(обязательное)» и название — в том же заголовке, чтобы попасть в оглавление
            ...(n.sub || []).map((s) => new TextRun({ text: s.text, font: FONT, bold: s.bold, size: 28, break: 1 })),
          ],
        }));
        break;
      case 'h2':
        out.push(new Paragraph({ heading: HeadingLevel.HEADING_2, indent: { firstLine: INDENT }, children: [new TextRun({ text: n.text, font: FONT, bold: true, size: 28 })] }));
        break;
      case 'h3':
        out.push(new Paragraph({ heading: HeadingLevel.HEADING_3, indent: { firstLine: INDENT }, children: [new TextRun({ text: n.text, font: FONT, bold: true, size: 28 })] }));
        break;
      case 'p':
        out.push(new Paragraph({
          alignment: n.align || AlignmentType.JUSTIFIED,
          indent: n.noIndent ? undefined : { firstLine: INDENT },
          spacing: { line: LINE, before: 0, after: 0 },
          children: runs(resolve(n.text), n.size ? { size: n.size } : {}),
        }));
        break;
      case 'li': {
        let ref = 'dash';
        if (n.list !== 'dash') {
          if (!listRefs[n.list]) listRefs[n.list] = `num-${++listCounter}`;
          ref = listRefs[n.list];
        }
        out.push(new Paragraph({
          alignment: n.align || AlignmentType.JUSTIFIED,
          numbering: { reference: ref === 'dash' ? 'dash' : 'decimal', level: 0, instance: ref === 'dash' ? 0 : listCounter },
          spacing: { line: LINE, before: 0, after: 0 },
          children: runs(resolve(n.text)),
        }));
        break;
      }
      case 'fig': {
        const img = pngSize(n.file);
        const scale = Math.min(n.maxW / img.w, n.maxH / img.h, 1.2);
        out.push(new Paragraph({
          alignment: AlignmentType.CENTER,
          keepNext: true,
          spacing: { before: 120, after: 60, line: 240 },
          children: [new ImageRun({ type: 'png', data: img.data, transformation: { width: Math.round(img.w * scale), height: Math.round(img.h * scale) } })],
        }));
        out.push(new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 200, line: LINE },
          children: runs(`Рисунок ${figNo[n.key]} – ${n.caption}`),
        }));
        break;
      }
      case 'tab': {
        const total = n.widths.reduce((a, b) => a + b, 0);
        const widths = n.widths.map((w) => Math.round((w / total) * CONTENT_W));
        widths[widths.length - 1] += CONTENT_W - widths.reduce((a, b) => a + b, 0);
        if (n.caption) {
          out.push(new Paragraph({
            keepNext: true,
            spacing: { before: 120, after: 60, line: LINE },
            children: runs(n.key ? `Таблица ${tabNo[n.key]} – ${n.caption}` : n.caption),
          }));
        }
        out.push(new Table({
          width: { size: CONTENT_W, type: WidthType.DXA },
          columnWidths: widths,
          rows: [
            new TableRow({ tableHeader: true, children: n.headers.map((h, i) => cell(h, widths[i], { header: true })) }),
            ...n.rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, widths[i], { align: n.align?.[i] })) })),
          ],
        }));
        out.push(new Paragraph({ spacing: { before: 0, after: 120 }, children: [] }));
        break;
      }
      case 'code': {
        if (n.caption) {
          out.push(new Paragraph({ keepNext: true, spacing: { before: 120, after: 60, line: LINE }, children: runs(resolve(n.caption)) }));
        }
        const lines = n.text.replace(/\t/g, '  ').replace(/\r/g, '').split('\n');
        while (lines.length && lines[lines.length - 1] === '') lines.pop();
        lines.forEach((line, i) => out.push(new Paragraph({
          spacing: { line: 240, before: 0, after: i === lines.length - 1 ? 160 : 0 },
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F2F2F2' },
          keepLines: true,
          children: [new TextRun({ text: line || ' ', font: MONO, size: 18 })],
        })));
        break;
      }
      case 'break':
        out.push(new Paragraph({ children: [new PageBreak()] }));
        break;
      case 'raw':
        out.push(n.para);
        break;
      default:
        throw new Error(`неизвестный узел ${n.kind}`);
    }
  }
  return { children: out, listCount: listCounter };
}

export function numberingConfig(listCount) {
  return {
    config: [
      {
        reference: 'dash',
        levels: [{ level: 0, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: INDENT + 360, hanging: 360 } }, run: { font: FONT } } }],
      },
      {
        reference: 'decimal',
        levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1)', alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: INDENT + 360, hanging: 360 } }, run: { font: FONT } } }],
      },
    ],
  };
}

export const center = (text, { bold = false, size = 28, before = 0, after = 0, highlight, caps = false, lineSpacing = LINE } = {}) => new Paragraph({
  alignment: AlignmentType.CENTER,
  spacing: { before, after, line: lineSpacing },
  children: [new TextRun({ text, bold, size, font: FONT, highlight, allCaps: caps })],
});

export const line = (parts, { align = AlignmentType.LEFT, before = 0, after = 0, indent, lineSpacing = LINE } = {}) => new Paragraph({
  alignment: align,
  spacing: { before, after, line: lineSpacing },
  indent,
  children: parts.map((x) => (typeof x === 'string' ? new TextRun({ text: x, font: FONT, size: 28 }) : new TextRun({ font: FONT, size: 28, ...x }))),
});
