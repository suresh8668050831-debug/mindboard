import type {
  LayoutDirection,
  LineStyle,
  MindMap,
  MindMapNode,
  NodeShape,
} from '../types/board';

let measureCtx: CanvasRenderingContext2D | null = null;

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCtx) {
    const c = document.createElement('canvas');
    measureCtx = c.getContext('2d');
  }
  return measureCtx;
}

export function getEffectiveNodeShape(map: MindMap, node: MindMapNode): NodeShape {
  if (node.shape) return node.shape;
  // Root always stays a recognizable shape even in minimal theme
  if (!node.parentId && map.nodeShape === 'none') return 'pill';
  return map.nodeShape;
}

export function getEffectiveFontSize(node: MindMapNode, depth: number): number {
  if (node.fontSize) return node.fontSize;
  if (depth === 0) return 18;
  if (depth === 1) return 15;
  return 14;
}

export function getNodeDepth(map: MindMap, nodeId: string): number {
  let depth = 0;
  let curr = map.nodes[nodeId];
  const seen = new Set<string>();
  while (curr && curr.parentId && !seen.has(curr.id)) {
    seen.add(curr.id);
    curr = map.nodes[curr.parentId];
    depth++;
    if (depth > 32) break;
  }
  return depth;
}

export function isNodeVisible(map: MindMap, nodeId: string): boolean {
  let curr = map.nodes[nodeId];
  const seen = new Set<string>();
  while (curr && curr.parentId) {
    if (seen.has(curr.id)) break;
    seen.add(curr.id);
    const parent = map.nodes[curr.parentId];
    if (!parent || parent.collapsed) return false;
    curr = parent;
  }
  return true;
}

export function getHiddenDescendantCount(map: MindMap, nodeId: string): number {
  const node = map.nodes[nodeId];
  if (!node) return 0;
  let count = 0;
  const stack = [...node.childIds];
  const seen = new Set<string>();
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const child = map.nodes[id];
    if (!child) continue;
    count++;
    for (const gc of child.childIds) stack.push(gc);
  }
  return count;
}

export function getSubtreeIds(map: MindMap, rootId: string): string[] {
  const out: string[] = [];
  const stack = [rootId];
  const seen = new Set<string>();
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const n = map.nodes[id];
    if (!n) continue;
    out.push(id);
    for (const c of n.childIds) stack.push(c);
  }
  return out;
}

export function isDescendant(map: MindMap, potentialAncestorId: string, nodeId: string): boolean {
  let curr = map.nodes[nodeId];
  const seen = new Set<string>();
  while (curr && curr.parentId) {
    if (seen.has(curr.id)) return false;
    seen.add(curr.id);
    if (curr.parentId === potentialAncestorId) return true;
    curr = map.nodes[curr.parentId];
  }
  return false;
}

/**
 * Measure intrinsic width & height of a mind map node cleanly via Canvas 2D.
 */
export function measureNodeSize(
  map: MindMap,
  node: MindMapNode,
  depth: number
): { width: number; height: number } {
  const fontSize = getEffectiveFontSize(node, depth);
  const shape = getEffectiveNodeShape(map, node);
  const weight = node.bold || depth === 0 ? 600 : depth === 1 ? 500 : 400;
  const ctx = getMeasureCtx();
  const maxTextWidth = depth === 0 ? 280 : 230;
  const minWidth = shape === 'none' ? 40 : depth === 0 ? 150 : 76;

  const extraEmojiW = node.emoji ? fontSize + 10 : 0;
  const extraLinkW = node.link ? 22 : 0;
  const extraNoteW = node.note ? 18 : 0;
  const extraLockW = node.locked ? 18 : 0;
  const padX = shape === 'none' ? 12 : shape === 'pill' ? (depth === 0 ? 32 : 22) : depth === 0 ? 28 : 18;
  const padY = shape === 'none' ? 8 : shape === 'pill' ? (depth === 0 ? 16 : 10) : depth === 0 ? 16 : 11;

  const rawText = node.text || ' ';
  const paragraphs = rawText.split('\n');
  let longestLine = 0;
  let totalLines = 0;

  if (ctx) {
    ctx.font = `${node.italic ? 'italic ' : ''}${weight} ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    for (const p of paragraphs) {
      const words = p.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        totalLines += 1;
        continue;
      }
      let current = '';
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        const w = ctx.measureText(test).width;
        if (w > maxTextWidth && current) {
          longestLine = Math.max(longestLine, Math.min(ctx.measureText(current).width, maxTextWidth + 30));
          totalLines += 1;
          const wordW = ctx.measureText(word).width;
          if (wordW > maxTextWidth + 30) {
            const wrapped = Math.ceil(wordW / (maxTextWidth + 30));
            totalLines += wrapped - 1;
            longestLine = Math.max(longestLine, maxTextWidth + 30);
            current = '';
          } else {
            current = word;
          }
        } else if (!current && w > maxTextWidth + 30) {
          const wrapped = Math.ceil(w / (maxTextWidth + 30));
          totalLines += wrapped;
          longestLine = Math.max(longestLine, maxTextWidth + 30);
          current = '';
        } else {
          current = test;
        }
      }
      if (current) {
        const cw = Math.min(ctx.measureText(current).width, maxTextWidth + 30);
        longestLine = Math.max(longestLine, cw);
        totalLines += 1;
      }
    }
  } else {
    for (const p of paragraphs) {
      const est = p.length * fontSize * 0.56;
      const lines = Math.max(1, Math.ceil(est / maxTextWidth));
      longestLine = Math.max(longestLine, Math.min(est, maxTextWidth));
      totalLines += lines;
    }
  }

  const lineHeight = fontSize * 1.32;
  const textHeight = Math.max(1, totalLines) * lineHeight;
  const width = Math.max(minWidth, Math.ceil(longestLine + padX * 2 + extraEmojiW + extraLinkW + extraNoteW + extraLockW));
  const minHeight = shape === 'none' ? 30 : depth === 0 ? 54 : 38;
  const height = Math.max(minHeight, Math.ceil(textHeight + padY * 2));

  return { width, height };
}

/**
 * Determine which side ('left' | 'right' | 'down') a node belongs to.
 */
export function getNodeSide(
  map: MindMap,
  nodeId: string,
  rootAssignments?: Map<string, 'left' | 'right'>
): 'left' | 'right' | 'down' | 'root' {
  const root = map.nodes[map.rootId];
  if (!root || nodeId === root.id) return 'root';
  if (map.direction === 'vertical') return 'down';
  if (map.direction === 'right') return 'right';

  // Walk up to level-1 ancestor
  let curr = map.nodes[nodeId];
  const seen = new Set<string>();
  while (curr && curr.parentId && curr.parentId !== root.id) {
    if (seen.has(curr.id)) break;
    seen.add(curr.id);
    curr = map.nodes[curr.parentId];
  }
  if (!curr) return 'right';
  if (curr.side === 'left' || curr.side === 'right') return curr.side;
  if (rootAssignments?.has(curr.id)) return rootAssignments.get(curr.id)!;
  const idx = root.childIds.indexOf(curr.id);
  return idx >= 0 && idx % 2 === 1 ? 'left' : 'right';
}

export interface LayoutResult {
  map: MindMap;
  edges: LayoutEdge[];
  nodeSides: Record<string, 'left' | 'right' | 'down' | 'root'>;
  nodeDepths: Record<string, number>;
}

export interface LayoutEdge {
  id: string;
  parentId: string;
  childId: string;
  color: string;
  depth: number;
  side: 'left' | 'right' | 'down';
  path: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

const H_GAP = 72;
const H_ROOT_GAP = 92;
const V_GAP = 22;
const V_BRANCH_GAP = 42;
const TOP_DOWN_H_GAP = 28;
const TOP_DOWN_V_GAP = 72;

/**
 * Pure hierarchical auto-layout for one MindMap.
 * Never mutates the input map; returns new node coordinates, edges, and metadata.
 */
export function computeMindMapLayout(inputMap: MindMap): LayoutResult {
  const root = inputMap.nodes[inputMap.rootId];
  if (!root) {
    return { map: inputMap, edges: [], nodeSides: {}, nodeDepths: {} };
  }

  const nodes: Record<string, MindMapNode> = {};
  const nodeDepths: Record<string, number> = {};
  const nodeSides: Record<string, 'left' | 'right' | 'down' | 'root'> = {};

  // Clone nodes & compute fresh sizes
  for (const [id, n] of Object.entries(inputMap.nodes)) {
    const depth = getNodeDepth(inputMap, id);
    nodeDepths[id] = depth;
    const size = measureNodeSize(inputMap, n, depth);
    nodes[id] = {
      ...n,
      width: size.width,
      height: size.height,
    };
  }

  // Determine balanced side assignment for level-1 nodes in bidirectional mode
  const rootAssignments = new Map<string, 'left' | 'right'>();
  const rootChildren = root.childIds.filter((id) => nodes[id]);
  if (inputMap.direction === 'bidirectional') {
    const explicitRight = rootChildren.filter((id) => nodes[id].side === 'right');
    const explicitLeft = rootChildren.filter((id) => nodes[id].side === 'left');
    let rCount = explicitRight.length;
    let lCount = explicitLeft.length;
    for (const id of rootChildren) {
      const n = nodes[id];
      if (n.side === 'left' || n.side === 'right') {
        rootAssignments.set(id, n.side);
      } else {
        // Miro classic: fill right slightly first, balance evenly
        if (rCount <= lCount) {
          rootAssignments.set(id, 'right');
          rCount++;
        } else {
          rootAssignments.set(id, 'left');
          lCount++;
        }
      }
    }
  } else if (inputMap.direction === 'right') {
    for (const id of rootChildren) rootAssignments.set(id, 'right');
  }

  const mapForSide: MindMap = { ...inputMap, nodes };
  for (const id of Object.keys(nodes)) {
    nodeSides[id] = getNodeSide(mapForSide, id, rootAssignments);
  }

  // Compute auto-layout positions
  const subtreeSpan = new Map<string, number>();

  const calcHeightSpan = (id: string): number => {
    const n = nodes[id];
    if (!n) return 0;
    const children = n.collapsed ? [] : n.childIds.filter((cid) => nodes[cid]);
    if (children.length === 0) {
      subtreeSpan.set(id, n.height);
      return n.height;
    }
    let total = 0;
    children.forEach((cid, i) => {
      total += calcHeightSpan(cid);
      if (i > 0) total += nodeDepths[id] === 0 ? V_BRANCH_GAP : V_GAP;
    });
    const span = Math.max(n.height, total);
    subtreeSpan.set(id, span);
    return span;
  };

  const calcWidthSpan = (id: string): number => {
    const n = nodes[id];
    if (!n) return 0;
    const children = n.collapsed ? [] : n.childIds.filter((cid) => nodes[cid]);
    if (children.length === 0) {
      subtreeSpan.set(id, n.width);
      return n.width;
    }
    let total = 0;
    children.forEach((cid, i) => {
      total += calcWidthSpan(cid);
      if (i > 0) total += TOP_DOWN_H_GAP;
    });
    const span = Math.max(n.width, total);
    subtreeSpan.set(id, span);
    return span;
  };

  const placeHorizontal = (id: string, parentEdgeX: number, centerY: number, dir: 1 | -1, isFromRoot: boolean) => {
    const n = nodes[id];
    if (!n) return;
    const gap = isFromRoot ? H_ROOT_GAP : H_GAP;
    const cx = parentEdgeX + dir * (gap + n.width / 2);
    if (inputMap.autoLayout || !n.manualPos) {
      n.x = cx;
      n.y = centerY;
    } else {
      n.x = n.manualPos.x;
      n.y = n.manualPos.y;
    }

    if (n.collapsed) return;
    const children = n.childIds.filter((cid) => nodes[cid]);
    if (children.length === 0) return;

    const totalChildH = children.reduce(
      (acc, cid, idx) => acc + (subtreeSpan.get(cid) ?? nodes[cid].height) + (idx > 0 ? V_GAP : 0),
      0
    );
    let cursorY = n.y - totalChildH / 2;
    const myEdgeX = n.x + dir * (n.width / 2);
    for (const cid of children) {
      const ch = subtreeSpan.get(cid) ?? nodes[cid].height;
      placeHorizontal(cid, myEdgeX, cursorY + ch / 2, dir, false);
      cursorY += ch + V_GAP;
    }
  };

  const placeVertical = (id: string, centerX: number, parentBottomY: number, isFromRoot: boolean) => {
    const n = nodes[id];
    if (!n) return;
    const cy = isFromRoot ? parentBottomY : parentBottomY + TOP_DOWN_V_GAP + n.height / 2;
    if (inputMap.autoLayout || !n.manualPos) {
      n.x = centerX;
      n.y = cy;
    } else {
      n.x = n.manualPos.x;
      n.y = n.manualPos.y;
    }
    if (n.collapsed) return;
    const children = n.childIds.filter((cid) => nodes[cid]);
    if (children.length === 0) return;

    const totalW = children.reduce(
      (acc, cid, idx) => acc + (subtreeSpan.get(cid) ?? nodes[cid].width) + (idx > 0 ? TOP_DOWN_H_GAP : 0),
      0
    );
    let cursorX = n.x - totalW / 2;
    const myBottom = n.y + n.height / 2;
    for (const cid of children) {
      const cw = subtreeSpan.get(cid) ?? nodes[cid].width;
      placeVertical(cid, cursorX + cw / 2, myBottom, false);
      cursorX += cw + TOP_DOWN_H_GAP;
    }
  };

  // Position root
  const rootNode = nodes[inputMap.rootId];
  if (inputMap.autoLayout || !rootNode.manualPos) {
    rootNode.x = inputMap.originX;
    rootNode.y = inputMap.originY;
  } else {
    rootNode.x = rootNode.manualPos.x;
    rootNode.y = rootNode.manualPos.y;
  }

  if (!rootNode.collapsed) {
    if (inputMap.direction === 'vertical') {
      calcWidthSpan(rootNode.id);
      const children = rootNode.childIds.filter((cid) => nodes[cid]);
      const totalW = children.reduce(
        (acc, cid, idx) => acc + (subtreeSpan.get(cid) ?? nodes[cid].width) + (idx > 0 ? TOP_DOWN_H_GAP : 0),
        0
      );
      let cursorX = rootNode.x - totalW / 2;
      const rootBottom = rootNode.y + rootNode.height / 2;
      for (const cid of children) {
        const cw = subtreeSpan.get(cid) ?? nodes[cid].width;
        placeVertical(cid, cursorX + cw / 2, rootBottom, false);
        cursorX += cw + TOP_DOWN_H_GAP;
      }
    } else {
      const rightKids = rootChildren.filter((cid) => (rootAssignments.get(cid) ?? 'right') === 'right');
      const leftKids = rootChildren.filter((cid) => rootAssignments.get(cid) === 'left');

      for (const cid of [...rightKids, ...leftKids]) calcHeightSpan(cid);

      // Place right side
      const totalRightH = rightKids.reduce(
        (acc, cid, i) => acc + (subtreeSpan.get(cid) ?? nodes[cid].height) + (i > 0 ? V_BRANCH_GAP : 0),
        0
      );
      let rCursor = rootNode.y - totalRightH / 2;
      for (const cid of rightKids) {
        const h = subtreeSpan.get(cid) ?? nodes[cid].height;
        placeHorizontal(cid, rootNode.x + rootNode.width / 2, rCursor + h / 2, 1, true);
        rCursor += h + V_BRANCH_GAP;
      }

      // Place left side
      const totalLeftH = leftKids.reduce(
        (acc, cid, i) => acc + (subtreeSpan.get(cid) ?? nodes[cid].height) + (i > 0 ? V_BRANCH_GAP : 0),
        0
      );
      let lCursor = rootNode.y - totalLeftH / 2;
      for (const cid of leftKids) {
        const h = subtreeSpan.get(cid) ?? nodes[cid].height;
        placeHorizontal(cid, rootNode.x - rootNode.width / 2, lCursor + h / 2, -1, true);
        lCursor += h + V_BRANCH_GAP;
      }
    }
  }

  // Build visible edges
  const edges: LayoutEdge[] = [];
  const visitEdges = (parentId: string) => {
    const parent = nodes[parentId];
    if (!parent || parent.collapsed) return;
    const pDepth = nodeDepths[parentId] ?? 0;

    for (const cid of parent.childIds) {
      const child = nodes[cid];
      if (!child) continue;
      const side = nodeSides[cid] === 'left' ? 'left' : nodeSides[cid] === 'down' ? 'down' : 'right';

      let fromX = parent.x;
      let fromY = parent.y;
      let toX = child.x;
      let toY = child.y;

      const pShape = getEffectiveNodeShape({ ...inputMap, nodes }, parent);
      const cShape = getEffectiveNodeShape({ ...inputMap, nodes }, child);

      if (side === 'down') {
        fromX = parent.x;
        fromY = parent.y + parent.height / 2;
        toX = child.x;
        toY = child.y - child.height / 2;
      } else if (side === 'right') {
        fromX = parent.x + parent.width / 2;
        fromY = pShape === 'none' ? parent.y + parent.height / 2 - 2 : parent.y;
        toX = child.x - child.width / 2;
        toY = cShape === 'none' ? child.y + child.height / 2 - 2 : child.y;
      } else {
        fromX = parent.x - parent.width / 2;
        fromY = pShape === 'none' ? parent.y + parent.height / 2 - 2 : parent.y;
        toX = child.x + child.width / 2;
        toY = cShape === 'none' ? child.y + child.height / 2 - 2 : child.y;
      }

      // When manual mode moves a child across its parent, adapt endpoints smartly
      let visualSide: 'left' | 'right' | 'down' = side;
      if (!inputMap.autoLayout && side !== 'down') {
        if (child.x < parent.x - parent.width * 0.2 && side === 'right') {
          fromX = parent.x - parent.width / 2;
          toX = child.x + child.width / 2;
          visualSide = 'left';
        } else if (child.x > parent.x + parent.width * 0.2 && side === 'left') {
          fromX = parent.x + parent.width / 2;
          toX = child.x - child.width / 2;
          visualSide = 'right';
        }
      }

      const path = buildBranchPath(fromX, fromY, toX, toY, visualSide, inputMap.lineStyle, cShape === 'none' ? child.width : 0);

      edges.push({
        id: `${parentId}->${cid}`,
        parentId,
        childId: cid,
        color: child.color,
        depth: pDepth,
        side,
        path,
        fromX,
        fromY,
        toX,
        toY,
      });

      visitEdges(cid);
    }
  };

  visitEdges(rootNode.id);

  return {
    map: { ...inputMap, nodes },
    edges,
    nodeSides,
    nodeDepths,
  };
}

/**
 * Generates Miro-authentic branch SVG paths:
 * - curved: silky cubic Bézier S-curves
 * - angled: clean rounded-corner orthogonal elbows (like Miro's "zigzag" / Agile theme)
 */
export function buildBranchPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  side: 'left' | 'right' | 'down',
  style: LineStyle,
  underlineWidth = 0
): string {
  let base: string;

  if (style === 'curved') {
    if (side === 'down') {
      const dy = y2 - y1;
      const tension = Math.max(24, Math.abs(dy) * 0.55);
      base = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${(y1 + tension).toFixed(1)}, ${x2.toFixed(1)} ${(y2 - tension).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    } else {
      const dx = x2 - x1;
      const dist = Math.abs(dx);
      const cp1 = Math.max(28, dist * 0.52) * (dx >= 0 ? 1 : -1);
      const cp2 = Math.max(28, dist * 0.48) * (dx >= 0 ? -1 : 1);
      base = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + cp1).toFixed(1)} ${y1.toFixed(1)}, ${(x2 + cp2).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }
  } else {
    // Rounded-corner orthogonal elbow path (classic Miro angled style)
    if (side === 'down') {
      const midY = y1 + (y2 - y1) * 0.46;
      const dx = x2 - x1;
      if (Math.abs(dx) < 2) {
        base = `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      } else {
        const r = Math.min(14, Math.abs(dx) / 2, Math.abs(midY - y1), Math.abs(y2 - midY));
        const sx = dx > 0 ? 1 : -1;
        base = [
          `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
          `L ${x1.toFixed(1)} ${(midY - r).toFixed(1)}`,
          `Q ${x1.toFixed(1)} ${midY.toFixed(1)}, ${(x1 + sx * r).toFixed(1)} ${midY.toFixed(1)}`,
          `L ${(x2 - sx * r).toFixed(1)} ${midY.toFixed(1)}`,
          `Q ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${(midY + r).toFixed(1)}`,
          `L ${x2.toFixed(1)} ${y2.toFixed(1)}`,
        ].join(' ');
      }
    } else {
      const dir = x2 >= x1 ? 1 : -1;
      const midX = x1 + dir * Math.min(34, Math.abs(x2 - x1) * 0.45);
      const dy = y2 - y1;
      if (Math.abs(dy) < 2) {
        base = `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      } else {
        const r = Math.min(14, Math.abs(dy) / 2, Math.abs(midX - x1), Math.abs(x2 - midX));
        const sy = dy > 0 ? 1 : -1;
        base = [
          `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
          `L ${(midX - dir * r).toFixed(1)} ${y1.toFixed(1)}`,
          `Q ${midX.toFixed(1)} ${y1.toFixed(1)}, ${midX.toFixed(1)} ${(y1 + sy * r).toFixed(1)}`,
          `L ${midX.toFixed(1)} ${(y2 - sy * r).toFixed(1)}`,
          `Q ${midX.toFixed(1)} ${y2.toFixed(1)}, ${(midX + dir * r).toFixed(1)} ${y2.toFixed(1)}`,
          `L ${x2.toFixed(1)} ${y2.toFixed(1)}`,
        ].join(' ');
      }
    }
  }

  // In minimal/text-only mode, continue the branch smoothly underneath the label!
  if (underlineWidth > 0 && side !== 'down') {
    const endX = side === 'right' ? x2 + underlineWidth : x2 - underlineWidth;
    base += ` L ${endX.toFixed(1)} ${y2.toFixed(1)}`;
  }

  return base;
}

/**
 * Spatial keyboard navigation: find the best neighboring visible node in direction.
 */
export function findNeighborNode(
  map: MindMap,
  currentId: string,
  dir: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'
): string | null {
  const curr = map.nodes[currentId];
  if (!curr) return null;

  const visibleIds = Object.keys(map.nodes).filter((id) => id !== currentId && isNodeVisible(map, id));

  let bestId: string | null = null;
  let bestScore = Infinity;

  for (const id of visibleIds) {
    const cand = map.nodes[id];
    const dx = cand.x - curr.x;
    const dy = cand.y - curr.y;

    let inCone = false;
    let primary = 0;
    let secondary = 0;

    if (dir === 'ArrowRight' && dx > 12) {
      inCone = Math.abs(dy) <= Math.abs(dx) * 2.2;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (dir === 'ArrowLeft' && dx < -12) {
      inCone = Math.abs(dy) <= Math.abs(dx) * 2.2;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (dir === 'ArrowDown' && dy > 10) {
      inCone = Math.abs(dx) <= Math.abs(dy) * 2.8;
      primary = dy;
      secondary = Math.abs(dx);
    } else if (dir === 'ArrowUp' && dy < -10) {
      inCone = Math.abs(dx) <= Math.abs(dy) * 2.8;
      primary = -dy;
      secondary = Math.abs(dx);
    }

    if (!inCone) continue;

    // Slight bonus for direct parent/child/sibling relationships
    const isDirect =
      cand.id === curr.parentId ||
      cand.parentId === curr.id ||
      (curr.parentId && cand.parentId === curr.parentId);
    const score = primary + secondary * 1.8 - (isDirect ? 40 : 0);

    if (score < bestScore) {
      bestScore = score;
      bestId = id;
    }
  }

  return bestId;
}

/**
 * Compute world-space bounding box of all content on a board.
 */
export function computeBoardBounds(
  layouts: Record<string, LayoutResult>,
  items: Record<string, { x: number; y: number; width: number; height: number; kind?: string }>,
  connectors?: Record<string, { fromPoint: { x: number; y: number }; toPoint: { x: number; y: number }; fromId?: string; toId?: string }>,
  strokes?: Record<string, { points: { x: number; y: number }[]; width?: number }>
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const layout of Object.values(layouts)) {
    for (const node of Object.values(layout.map.nodes)) {
      if (!isNodeVisible(layout.map, node.id)) continue;
      minX = Math.min(minX, node.x - node.width / 2);
      maxX = Math.max(maxX, node.x + node.width / 2);
      minY = Math.min(minY, node.y - node.height / 2);
      maxY = Math.max(maxY, node.y + node.height / 2);
    }
  }

  for (const item of Object.values(items)) {
    minX = Math.min(minX, item.x);
    minY = Math.min(minY, item.kind === 'frame' ? item.y - 28 : item.y);
    maxX = Math.max(maxX, item.x + item.width);
    maxY = Math.max(maxY, item.y + item.height);
  }

  if (connectors) {
    for (const c of Object.values(connectors)) {
      if (!c.fromId) {
        minX = Math.min(minX, c.fromPoint.x);
        minY = Math.min(minY, c.fromPoint.y);
        maxX = Math.max(maxX, c.fromPoint.x);
        maxY = Math.max(maxY, c.fromPoint.y);
      }
      if (!c.toId) {
        minX = Math.min(minX, c.toPoint.x);
        minY = Math.min(minY, c.toPoint.y);
        maxX = Math.max(maxX, c.toPoint.x);
        maxY = Math.max(maxY, c.toPoint.y);
      }
    }
  }

  if (strokes) {
    for (const s of Object.values(strokes)) {
      const pad = (s.width ?? 2) / 2;
      for (const p of s.points) {
        minX = Math.min(minX, p.x - pad);
        minY = Math.min(minY, p.y - pad);
        maxX = Math.max(maxX, p.x + pad);
        maxY = Math.max(maxY, p.y + pad);
      }
    }
  }

  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

export function getSuggestedDirectionFromParent(
  direction: LayoutDirection,
  parentNode: MindMapNode
): string {
  if (direction === 'vertical') return 'down';
  if (direction === 'right') return 'right';
  return parentNode.side ?? 'right';
}
