// Строит ER-диаграмму в формате draw.io (diagrams.net) из server/src/db/schema.sql.
// Запуск: node scripts/er-to-drawio.mjs  →  docs/diagrams/er.drawio
// Открыть: https://app.diagrams.net → File → Open from → Device.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sql = fs.readFileSync(path.join(root, 'server', 'src', 'db', 'schema.sql'), 'utf8');

/** Разбор CREATE TABLE: столбцы, первичные и внешние ключи. */
export function parseSchema(text) {
  const tables = [];
  const re = /CREATE TABLE IF NOT EXISTS (\w+) \(([\s\S]*?)\n\);/g;
  let m;
  while ((m = re.exec(text))) {
    const [, name, body] = m;
    const columns = [];
    let compositePk = [];
    for (const raw of body.split('\n')) {
      const line = raw.trim().replace(/,$/, '');
      if (!line || line.startsWith('--')) continue;
      const pk = line.match(/^PRIMARY KEY \(([^)]+)\)/);
      if (pk) { compositePk = pk[1].split(',').map((s) => s.trim()); continue; }
      const col = line.match(/^(\w+)\s+(\w+)/);
      if (!col) continue;
      const ref = line.match(/REFERENCES (\w+)\((\w+)\)/);
      columns.push({
        name: col[1],
        type: col[2],
        pk: /PRIMARY KEY/.test(line),
        notNull: /NOT NULL/.test(line),
        unique: /UNIQUE/.test(line),
        ref: ref ? ref[1] : null,
      });
    }
    for (const c of columns) if (compositePk.includes(c.name)) c.pk = true;
    tables.push({ name, columns });
  }
  return tables;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const POS = {
  roles: [40, 40], users: [40, 230], images: [420, 160], categories: [820, 40],
  image_tags: [820, 330], tags: [820, 520], likes: [420, 600],
};
const W = 300;
const ROW = 26;

function build(tables) {
  const cells = [];
  const rowId = {};
  for (const t of tables) {
    const [x, y] = POS[t.name] || [40, 40 + cells.length * 10];
    const h = ROW * (t.columns.length + 1);
    cells.push(`<mxCell id="t_${t.name}" value="${t.name}" style="swimlane;fontStyle=1;childLayout=stackLayout;horizontal=1;startSize=${ROW};horizontalStack=0;resizeParent=1;collapsible=0;fillColor=#1f6f5c;fontColor=#ffffff;strokeColor=#1e2321;" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="${W}" height="${h}" as="geometry"/></mxCell>`);
    t.columns.forEach((c, i) => {
      const flags = [c.pk && 'PK', c.ref && 'FK', c.notNull && 'NN', c.unique && 'UQ'].filter(Boolean).join(', ');
      const label = `${c.name}: ${c.type}${flags ? `  [${flags}]` : ''}`;
      const id = `c_${t.name}_${c.name}`;
      rowId[`${t.name}.${c.name}`] = id;
      cells.push(`<mxCell id="${id}" value="${esc(label)}" style="text;align=left;verticalAlign=middle;spacingLeft=6;${c.pk ? 'fontStyle=1;' : ''}${c.ref ? 'fontColor=#b4318f;' : ''}" vertex="1" parent="t_${t.name}"><mxGeometry y="${ROW * (i + 1)}" width="${W}" height="${ROW}" as="geometry"/></mxCell>`);
    });
  }
  // Связь «один-ко-многим»: от внешнего ключа (много) к первичному ключу справочника (один)
  let n = 0;
  for (const t of tables) {
    for (const c of t.columns) {
      if (!c.ref) continue;
      cells.push(`<mxCell id="e${++n}" style="edgeStyle=entityRelationEdgeStyle;endArrow=ERmandOne;startArrow=ERmany;endFill=0;startFill=0;" edge="1" parent="1" source="${rowId[`${t.name}.${c.name}`]}" target="${rowId[`${c.ref}.id`]}"><mxGeometry relative="1" as="geometry"/></mxCell>`);
    }
  }
  return `<mxfile host="app.diagrams.net"><diagram id="er" name="ER-диаграмма RasterLab"><mxGraphModel dx="1200" dy="900" grid="1" gridSize="10" page="1" pageWidth="1169" pageHeight="827"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel></diagram></mxfile>\n`;
}

const tables = parseSchema(sql);
const out = path.join(root, 'docs', 'diagrams', 'er.drawio');
fs.writeFileSync(out, build(tables));
const fks = tables.reduce((s, t) => s + t.columns.filter((c) => c.ref).length, 0);
console.log(`er.drawio: ${tables.length} таблиц, ${fks} связей → ${out}`);
