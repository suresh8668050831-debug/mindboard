import type { CanvasItem, ConnectorItem, Point } from '../types/board';

export function getConnectorEndpoints(
  conn: ConnectorItem,
  items: Record<string, CanvasItem>
): { from: Point; to: Point } {
  let from = conn.fromPoint;
  let to = conn.toPoint;
  if (conn.fromId && items[conn.fromId]) {
    const it = items[conn.fromId];
    from = { x: it.x + it.width / 2, y: it.y + it.height / 2 };
  }
  if (conn.toId && items[conn.toId]) {
    const it = items[conn.toId];
    to = { x: it.x + it.width / 2, y: it.y + it.height / 2 };
  }
  // Clip slightly to item border when attached
  if (conn.fromId && items[conn.fromId]) {
    const it = items[conn.fromId];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const t = Math.min(
      Math.abs(dx) > 0.01 ? (it.width / 2) / Math.abs(dx) : Infinity,
      Math.abs(dy) > 0.01 ? (it.height / 2) / Math.abs(dy) : Infinity
    );
    if (Number.isFinite(t) && t < 1) {
      from = { x: from.x + dx * t, y: from.y + dy * t };
    }
  }
  if (conn.toId && items[conn.toId]) {
    const it = items[conn.toId];
    const dx = from.x - to.x;
    const dy = from.y - to.y;
    const t = Math.min(
      Math.abs(dx) > 0.01 ? (it.width / 2) / Math.abs(dx) : Infinity,
      Math.abs(dy) > 0.01 ? (it.height / 2) / Math.abs(dy) : Infinity
    );
    if (Number.isFinite(t) && t < 1) {
      to = { x: to.x + dx * t, y: to.y + dy * t };
    }
  }
  return { from, to };
}

export function buildConnectorPath(from: Point, to: Point, style: ConnectorItem['style']): string {
  if (style === 'straight') {
    return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
  }
  if (style === 'angled') {
    const midX = (from.x + to.x) / 2;
    return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${midX.toFixed(1)} ${from.y.toFixed(1)} L ${midX.toFixed(1)} ${to.y.toFixed(1)} L ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
  }
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const cx1 = from.x + dx * 0.45;
  const cy1 = from.y + (Math.abs(dx) < Math.abs(dy) ? dy * 0.15 : 0);
  const cx2 = to.x - dx * 0.45;
  const cy2 = to.y - (Math.abs(dx) < Math.abs(dy) ? dy * 0.15 : 0);
  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}
