import fs from 'node:fs';
import * as fontkit from 'fontkit';

const font = fontkit.openSync(
  new URL('../test/data/OpenSans/OpenSans-Regular.ttf', import.meta.url),
);

// Three subtitle lines laid out with the same font. The middle line is the
// empty string: a real glyph run with no glyphs, not a space.
const lines = ['abc ef', '', String.fromCodePoint(0x301)];

const runs = lines.map((line) => font.layout(line));

// The canvas is the union of the runs' bounding boxes. A run with no glyphs
// returns a finite empty box, so it cannot poison the union with infinities.
const box = runs.reduce(
  (box, run) => ({
    minX: Math.min(box.minX, run.bbox.minX),
    minY: Math.min(box.minY, run.bbox.minY),
    maxX: Math.max(box.maxX, run.bbox.maxX),
    maxY: Math.max(box.maxY, run.bbox.maxY),
  }),
  { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
);

if (![box.minX, box.minY, box.maxX, box.maxY].every(Number.isFinite)) {
  throw new Error(`layout produced a non-finite bbox: ${JSON.stringify(box)}`);
}

for (const [index, run] of runs.entries()) {
  console.log(
    `line ${index + 1} ${JSON.stringify(lines[index])}:`,
    `bbox ${run.bbox.minX} ${run.bbox.minY} ${run.bbox.maxX} ${run.bbox.maxY}`,
    `advance ${run.advanceWidth}`,
  );
}

console.log('canvas bbox:', box.minX, box.minY, box.maxX, box.maxY);

const width = Math.max(1, Math.ceil(box.maxX - box.minX));
const height = Math.max(1, Math.ceil(box.maxY - box.minY));

// One glyph path per run, placed at the pen position layout gave it. The
// SVG y axis points down, so the font's y coordinates are negated.
const paths = [];
for (const run of runs) {
  let x = 0;
  for (let i = 0; i < run.glyphs.length; i++) {
    const glyph = run.glyphs[i];
    const position = run.positions[i];
    const d = glyph.path.toSVG();
    if (d) {
      paths.push(
        `<path d="${d}" transform="translate(${x + position.xOffset} ${position.yOffset}) scale(1 -1)" fill="#111"/>`,
      );
    }
    x += position.xAdvance;
  }
}

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.minX} ${-box.maxY} ${width} ${height}" width="960" height="${Math.round((960 * height) / width)}">
  <rect x="${box.minX}" y="${-box.maxY}" width="${width}" height="${height}" fill="#f4f1ea"/>
  ${paths.join('\n  ')}
</svg>
`;

fs.writeFileSync(new URL('./out.svg', import.meta.url), svg);
console.log('wrote preview/out.svg', width, height);
