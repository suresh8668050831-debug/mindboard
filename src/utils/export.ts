import type { BoardData, MindMapNode, ShapeItem, StickyNote, TextItem } from '../types/board';
import { buildConnectorPath, getConnectorEndpoints } from './connectors';
import { getContrastText } from './id';
import {
  computeBoardBounds,
  computeMindMapLayout,
  getEffectiveFontSize,
  getEffectiveNodeShape,
  isNodeVisible,
  type LayoutResult,
} from './layout';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapSvgLines(text: string, maxWidth: number, fontSize: number): string[] {
  const approxCharW = fontSize * 0.56;
  const maxChars = Math.max(4, Math.floor(maxWidth / approxCharW));
  const out: string[] = [];
  for (const para of (text || '').split('\n')) {
    if (!para) {
      out.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let curr = '';
    for (const word of words) {
      const next = curr ? `${curr} ${word}` : word;
      if (next.length > maxChars && curr) {
        out.push(curr);
        curr = word;
      } else {
        curr = next;
      }
    }
    if (curr) out.push(curr);
  }
  return out.length ? out : [''];
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeSlug(title: string): string {
  return (title || 'mindboard')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'mindboard';
}

export function exportBoardJSON(board: BoardData) {
  const json = JSON.stringify(board, null, 2);
  downloadBlob(new Blob([json], { type: 'application/json' }), `${safeSlug(board.title)}.mindboard.json`);
}

export function boardToMarkdown(board: BoardData): string {
  const lines: string[] = [`# ${board.emoji} ${board.title}`, ''];

  for (const map of Object.values(board.mindMaps)) {
    const visit = (id: string, depth: number) => {
      const n = map.nodes[id];
      if (!n) return;
      const indent = '  '.repeat(depth);
      const prefix = n.emoji ? `${n.emoji} ` : '';
      const label = n.link ? `[${prefix}${n.text}](${n.link})` : `${prefix}${n.text}`;
      if (depth === 0) {
        lines.push(`## ${label}`);
      } else {
        lines.push(`${indent}- ${label}`);
      }
      if (n.note) {
        lines.push(`${indent}  > ${n.note.replace(/\n/g, `\n${indent}  > `)}`);
      }
      for (const cid of n.childIds) visit(cid, depth + 1);
    };
    visit(map.rootId, 0);
    lines.push('');
  }

  const stickies = Object.values(board.items).filter((i): i is StickyNote => i.kind === 'sticky');
  if (stickies.length > 0) {
    lines.push('## Sticky Notes', '');
    for (const s of stickies) {
      if (s.text.trim()) lines.push(`- ${s.text.replace(/\n/g, ' ')}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function exportBoardMarkdown(board: BoardData) {
  const md = boardToMarkdown(board);
  downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `${safeSlug(board.title)}.md`);
}

function getNodeVisualFillStrokeText(
  mapTheme: string,
  node: MindMapNode,
  isRoot: boolean,
  shape: string
): { fill: string; stroke: string; strokeWidth: number; text: string } {
  if (shape === 'none') {
    return {
      fill: 'none',
      stroke: 'none',
      strokeWidth: 0,
      text: node.textColor ?? '#1F2329',
    };
  }
  if (mapTheme === 'outlined') {
    return {
      fill: node.fillColor ?? '#FFFFFF',
      stroke: node.color,
      strokeWidth: isRoot ? 2.5 : 2,
      text: node.textColor ?? '#1F2329',
    };
  }
  if (mapTheme === 'monochrome' && !isRoot) {
    return {
      fill: node.fillColor ?? '#EBF2FF',
      stroke: node.color,
      strokeWidth: 1.5,
      text: node.textColor ?? '#1F2329',
    };
  }
  const fill = node.fillColor ?? node.color;
  return {
    fill,
    stroke: fill,
    strokeWidth: 1.5,
    text: node.textColor ?? getContrastText(fill),
  };
}

export function buildBoardSVGString(board: BoardData): { svg: string; width: number; height: number } {
  const layouts: Record<string, LayoutResult> = {};
  for (const map of Object.values(board.mindMaps)) {
    layouts[map.id] = computeMindMapLayout(map);
  }

  const bounds = computeBoardBounds(layouts, board.items, board.connectors, board.strokes) ?? {
    minX: -400,
    minY: -250,
    maxX: 400,
    maxY: 250,
  };

  const pad = 72;
  const minX = Math.floor(bounds.minX - pad);
  const minY = Math.floor(bounds.minY - pad);
  const width = Math.max(400, Math.ceil(bounds.maxX - bounds.minX + pad * 2));
  const height = Math.max(300, Math.ceil(bounds.maxY - bounds.minY + pad * 2));

  // Collect connector arrow markers keyed by color
  const markerIds = new Map<string, string>();
  const defs: string[] = [];
  for (const c of Object.values(board.connectors)) {
    if (!c.arrowEnd) continue;
    const col = c.color || '#2C2E33';
    if (!markerIds.has(col)) {
      const mid = `arrow-${markerIds.size}`;
      markerIds.set(col, mid);
      defs.push(
        `<marker id="${mid}" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto" markerUnits="strokeWidth"><path d="M 0 1 L 8 5 L 0 9 z" fill="${escapeXml(col)}" /></marker>`
      );
    }
  }

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${width} ${height}" width="${width}" height="${height}" style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;">`,
    defs.length ? `<defs>${defs.join('')}</defs>` : '',
    `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="${escapeXml(board.backgroundColor || '#F2F2F2')}" />`,
  ].filter(Boolean);

  // Frames behind everything
  for (const item of Object.values(board.items)) {
    if (item.kind !== 'frame') continue;
    parts.push(
      `<rect x="${item.x}" y="${item.y}" width="${item.width}" height="${item.height}" rx="8" fill="${escapeXml(item.backgroundColor)}" stroke="#D0D4DC" stroke-width="1.5" />`,
      `<text x="${item.x}" y="${item.y - 10}" font-size="16" font-weight="600" fill="#5A6270">${escapeXml(item.title)}</text>`
    );
  }

  // Mind map edges
  for (const layout of Object.values(layouts)) {
    for (const edge of layout.edges) {
      const sw = edge.depth === 0 ? 2.4 : edge.depth === 1 ? 2.0 : 1.6;
      parts.push(
        `<path d="${edge.path}" fill="none" stroke="${escapeXml(edge.color)}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />`
      );
    }
  }

  // Manual connectors (attached endpoints, curve/angle style, dashed, arrowhead)
  for (const c of Object.values(board.connectors)) {
    const { from, to } = getConnectorEndpoints(c, board.items);
    const d = buildConnectorPath(from, to, c.style);
    const mid = c.arrowEnd ? markerIds.get(c.color || '#2C2E33') : undefined;
    parts.push(
      `<path d="${d}" fill="none" stroke="${escapeXml(c.color)}" stroke-width="${c.strokeWidth}" ${c.dashed ? 'stroke-dasharray="7 5"' : ''} ${mid ? `marker-end="url(#${mid})"` : ''} stroke-linecap="round" />`
    );
  }

  // Freehand strokes
  for (const s of Object.values(board.strokes)) {
    if (s.points.length < 2) continue;
    const d = s.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    parts.push(
      `<path d="${d}" fill="none" stroke="${escapeXml(s.color)}" stroke-width="${s.width}" opacity="${s.opacity}" stroke-linecap="round" stroke-linejoin="round" />`
    );
  }

  // Sticky notes, shapes, texts
  for (const item of Object.values(board.items)) {
    if (item.kind === 'sticky') {
      const s = item as StickyNote;
      parts.push(
        `<rect x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" rx="4" fill="${escapeXml(s.color)}" stroke="rgba(0,0,0,0.06)" />`
      );
      if (s.text) {
        const lines = wrapSvgLines(s.text, s.width - 32, s.fontSize);
        const lh = s.fontSize * 1.35;
        const startY = s.y + s.height / 2 - ((lines.length - 1) * lh) / 2;
        lines.forEach((line, idx) => {
          parts.push(
            `<text x="${s.x + s.width / 2}" y="${(startY + idx * lh).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${s.fontSize}" font-weight="${s.bold ? 700 : 400}" font-style="${s.italic ? 'italic' : 'normal'}" fill="${escapeXml(s.textColor ?? '#1F2329')}">${escapeXml(line)}</text>`
          );
        });
      }
    } else if (item.kind === 'shape') {
      const sh = item as ShapeItem;
      if (sh.shape === 'ellipse') {
        parts.push(
          `<ellipse cx="${sh.x + sh.width / 2}" cy="${sh.y + sh.height / 2}" rx="${sh.width / 2}" ry="${sh.height / 2}" fill="${escapeXml(sh.fillColor)}" stroke="${escapeXml(sh.strokeColor)}" stroke-width="${sh.strokeWidth}" />`
        );
      } else if (sh.shape === 'diamond') {
        const cx = sh.x + sh.width / 2;
        const cy = sh.y + sh.height / 2;
        parts.push(
          `<polygon points="${cx},${sh.y} ${sh.x + sh.width},${cy} ${cx},${sh.y + sh.height} ${sh.x},${cy}" fill="${escapeXml(sh.fillColor)}" stroke="${escapeXml(sh.strokeColor)}" stroke-width="${sh.strokeWidth}" />`
        );
      } else {
        const rx = sh.shape === 'rounded' ? 12 : 3;
        parts.push(
          `<rect x="${sh.x}" y="${sh.y}" width="${sh.width}" height="${sh.height}" rx="${rx}" fill="${escapeXml(sh.fillColor)}" stroke="${escapeXml(sh.strokeColor)}" stroke-width="${sh.strokeWidth}" />`
        );
      }
      if (sh.text) {
        const lines = wrapSvgLines(sh.text, sh.width - 28, sh.fontSize);
        const lh = sh.fontSize * 1.3;
        const startY = sh.y + sh.height / 2 - ((lines.length - 1) * lh) / 2;
        lines.forEach((line, idx) => {
          parts.push(
            `<text x="${sh.x + sh.width / 2}" y="${(startY + idx * lh).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${sh.fontSize}" font-weight="${sh.bold ? 600 : 400}" fill="${escapeXml(sh.textColor)}">${escapeXml(line)}</text>`
          );
        });
      }
    } else if (item.kind === 'text') {
      const t = item as TextItem;
      const lines = wrapSvgLines(t.text, t.width - 12, t.fontSize);
      const lh = t.fontSize * 1.3;
      const anchor = t.align === 'center' ? 'middle' : t.align === 'right' ? 'end' : 'start';
      const tx = t.align === 'center' ? t.x + t.width / 2 : t.align === 'right' ? t.x + t.width - 6 : t.x + 6;
      lines.forEach((line, idx) => {
        parts.push(
          `<text x="${tx.toFixed(1)}" y="${(t.y + t.fontSize + idx * lh).toFixed(1)}" text-anchor="${anchor}" font-size="${t.fontSize}" font-weight="${t.bold ? 700 : 400}" font-style="${t.italic ? 'italic' : 'normal'}" fill="${escapeXml(t.color)}">${escapeXml(line)}</text>`
        );
      });
    }
  }

  // Mind map nodes
  for (const layout of Object.values(layouts)) {
    const map = layout.map;
    for (const node of Object.values(map.nodes)) {
      if (!isNodeVisible(map, node.id)) continue;
      const isRoot = node.id === map.rootId;
      const depth = layout.nodeDepths[node.id] ?? 0;
      const shape = getEffectiveNodeShape(map, node);
      const fontSize = getEffectiveFontSize(node, depth);
      const v = getNodeVisualFillStrokeText(map.theme, node, isRoot, shape);
      const x = node.x - node.width / 2;
      const y = node.y - node.height / 2;
      const rx = shape === 'pill' ? node.height / 2 : shape === 'rounded' ? 12 : shape === 'rect' ? 4 : 0;

      if (shape !== 'none') {
        parts.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${node.width.toFixed(1)}" height="${node.height.toFixed(1)}" rx="${rx.toFixed(1)}" fill="${escapeXml(v.fill)}" stroke="${escapeXml(v.stroke)}" stroke-width="${v.strokeWidth}" />`
        );
      }

      const displayLines = (node.text || '').split('\n');
      const lineH = fontSize * 1.28;
      const startY = node.y - ((displayLines.length - 1) * lineH) / 2;
      const weight = node.bold || isRoot ? 600 : depth === 1 ? 500 : 400;
      const emojiPrefix = node.emoji ? `${node.emoji} ` : '';

      displayLines.forEach((line, idx) => {
        parts.push(
          `<text x="${node.x.toFixed(1)}" y="${(startY + idx * lineH).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${fontSize}" font-weight="${weight}" font-style="${node.italic ? 'italic' : 'normal'}" fill="${escapeXml(v.text)}">${escapeXml(idx === 0 ? emojiPrefix + line : line)}</text>`
        );
      });
    }
  }

  parts.push('</svg>');
  return { svg: parts.join('\n'), width, height };
}

export function exportBoardSVG(board: BoardData) {
  const { svg } = buildBoardSVGString(board);
  downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${safeSlug(board.title)}.svg`);
}

export async function exportBoardPNG(board: BoardData): Promise<void> {
  const { svg, width, height } = buildBoardSVGString(board);
  const scale = width * height > 2400 * 2400 ? 1.5 : 2;
  const img = new Image();
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  await new Promise<void>((resolve, reject) => {
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(width * scale);
        canvas.height = Math.ceil(height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D context unavailable');
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => {
          if (blob) downloadBlob(blob, `${safeSlug(board.title)}.png`);
          URL.revokeObjectURL(url);
          resolve();
        }, 'image/png');
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}
