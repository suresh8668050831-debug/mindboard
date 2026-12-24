import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BoardStore } from '../store/useBoardStore';
import type {
  CanvasItem,
  ConnectorItem,
  MindMapNode,
  Point,
  ScrollMode,
  ShapeKind,
  ToolType,
} from '../types/board';
import { clamp } from '../utils/id';
import { isDescendant, isNodeVisible } from '../utils/layout';
import { CanvasItemView } from './CanvasItemViews';
import { MindMapNodeView } from './MindMapNodeView';

interface BoardCanvasProps {
  store: BoardStore;
  activeTool: ToolType;
  setActiveTool: (tool: ToolType) => void;
  stickyColor: string;
  shapeKind: ShapeKind;
  penColor: string;
  penWidth: number;
  scrollMode: ScrollMode;
  presentationMode: boolean;
  onOpenNote: (mapId: string, nodeId: string) => void;
  onOpenLink: (mapId: string, nodeId: string) => void;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

function buildSmoothStrokePath(points: Point[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y} L ${points[0].x + 0.5} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i].x + points[i + 1].x) / 2;
    const my = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)}, ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

function getConnectorEndpoints(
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

function buildConnectorPath(from: Point, to: Point, style: ConnectorItem['style']): string {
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

export const BoardCanvas: React.FC<BoardCanvasProps> = ({
  store,
  activeTool,
  setActiveTool,
  stickyColor,
  shapeKind,
  penColor,
  penWidth,
  scrollMode,
  presentationMode,
  onOpenNote,
  onOpenLink,
  containerRef,
}) => {
  const { board, layouts, selection, viewport, viewportTransition } = store;

  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [activeStroke, setActiveStroke] = useState<Point[] | null>(null);
  const [draftConnector, setDraftConnector] = useState<{ from: Point; to: Point; fromId?: string } | null>(null);

  // Node drag / reparent state
  const [dragNodeState, setDragNodeState] = useState<{
    mapId: string;
    nodeId: string;
    isRoot: boolean;
    pointerX: number;
    pointerY: number;
    dropTargetId: string | null;
    dropSide?: 'left' | 'right';
    isManualDrag: boolean;
  } | null>(null);

  const interactionRef = useRef<{
    type: 'pan' | 'marquee' | 'node' | 'item' | 'resize' | 'pen' | 'connector' | null;
    startScreenX: number;
    startScreenY: number;
    startWorldX: number;
    startWorldY: number;
    startViewportX: number;
    startViewportY: number;
    mapId?: string;
    nodeId?: string;
    isRoot?: boolean;
    origOriginX?: number;
    origOriginY?: number;
    origNodeX?: number;
    origNodeY?: number;
    itemId?: string;
    origItemX?: number;
    origItemY?: number;
    origItemW?: number;
    origItemH?: number;
    moved: boolean;
    historyRecorded: boolean;
    fromId?: string;
    penPoints?: Point[];
    dropTargetId?: string | null;
    dropSide?: 'left' | 'right';
  }>({
    type: null,
    startScreenX: 0,
    startScreenY: 0,
    startWorldX: 0,
    startWorldY: 0,
    startViewportX: 0,
    startViewportY: 0,
    moved: false,
    historyRecorded: false,
  });

  const screenToWorld = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = containerRef.current?.getBoundingClientRect();
      const sx = clientX - (rect?.left ?? 0);
      const sy = clientY - (rect?.top ?? 0);
      return {
        x: (sx - viewport.x) / viewport.zoom,
        y: (sy - viewport.y) / viewport.zoom,
      };
    },
    [viewport, containerRef]
  );

  // Track Spacebar for temporary Hand pan tool
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) &&
        !(document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) &&
        !(document.activeElement as HTMLElement | null)?.isContentEditable
      ) {
        if (!store.editingNodeId && !store.editingItemId) {
          e.preventDefault();
          setSpacePressed(true);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [store.editingNodeId, store.editingItemId]);

  // Smooth Wheel Zoom / Pan
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      const shouldZoom =
        e.ctrlKey ||
        e.metaKey ||
        (scrollMode === 'zoom' && Math.abs(e.deltaX) === 0);

      if (shouldZoom) {
        const delta = -e.deltaY;
        const zoomFactor = Math.exp(delta * (e.ctrlKey ? 0.008 : 0.0018));
        store.setViewport((prev) => {
          const nextZoom = clamp(prev.zoom * zoomFactor, 0.1, 4.0);
          const wx = (sx - prev.x) / prev.zoom;
          const wy = (sy - prev.y) / prev.zoom;
          return {
            x: sx - wx * nextZoom,
            y: sy - wy * nextZoom,
            zoom: nextZoom,
          };
        });
      } else {
        store.setViewport((prev) => ({
          ...prev,
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [containerRef, scrollMode, store]);

  // Hit-test a mind map node near world point (for drag-to-reparent)
  const findDropTarget = useCallback(
    (mapId: string, draggedNodeId: string, wx: number, wy: number): { targetId: string | null; side?: 'left' | 'right' } => {
      const layout = layouts[mapId];
      if (!layout) return { targetId: null };
      const map = layout.map;
      const root = map.nodes[map.rootId];
      const pad = 22;

      for (const node of Object.values(map.nodes)) {
        if (node.id === draggedNodeId) continue;
        if (!isNodeVisible(map, node.id)) continue;
        if (isDescendant(map, draggedNodeId, node.id)) continue;
        if (
          wx >= node.x - node.width / 2 - pad &&
          wx <= node.x + node.width / 2 + pad &&
          wy >= node.y - node.height / 2 - pad &&
          wy <= node.y + node.height / 2 + pad
        ) {
          const side = node.id === root?.id && map.direction === 'bidirectional'
            ? wx < root.x ? 'left' : 'right'
            : undefined;
          return { targetId: node.id, side };
        }
      }
      return { targetId: null };
    },
    [layouts]
  );

  // Canvas background pointer down
  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if (e.button === 1 || e.button === 2 || spacePressed || activeTool === 'hand') {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setIsPanning(true);
      interactionRef.current = {
        type: 'pan',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startWorldX: 0,
        startWorldY: 0,
        startViewportX: viewport.x,
        startViewportY: viewport.y,
        moved: false,
        historyRecorded: false,
      };
      return;
    }

    if (presentationMode) {
      // Allow clicking blank space to pan in presentation mode
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setIsPanning(true);
      interactionRef.current = {
        type: 'pan',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startWorldX: 0,
        startWorldY: 0,
        startViewportX: viewport.x,
        startViewportY: viewport.y,
        moved: false,
        historyRecorded: false,
      };
      return;
    }

    const w = screenToWorld(e.clientX, e.clientY);

    if (activeTool === 'mindmap') {
      e.preventDefault();
      store.createNewMindMap(w.x, w.y, 'Central Idea');
      setActiveTool('select');
      return;
    }
    if (activeTool === 'sticky') {
      e.preventDefault();
      store.addSticky(w.x, w.y, stickyColor);
      setActiveTool('select');
      return;
    }
    if (activeTool === 'shape') {
      e.preventDefault();
      store.addShape(w.x, w.y, shapeKind);
      setActiveTool('select');
      return;
    }
    if (activeTool === 'text') {
      e.preventDefault();
      store.addText(w.x, w.y);
      setActiveTool('select');
      return;
    }
    if (activeTool === 'frame') {
      e.preventDefault();
      store.addFrame(w.x - 360, w.y - 220, 720, 440);
      setActiveTool('select');
      return;
    }
    if (activeTool === 'pen') {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setActiveStroke([w]);
      interactionRef.current = {
        type: 'pen',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startWorldX: w.x,
        startWorldY: w.y,
        startViewportX: viewport.x,
        startViewportY: viewport.y,
        moved: false,
        historyRecorded: false,
        penPoints: [w],
      };
      return;
    }
    if (activeTool === 'connector') {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setDraftConnector({ from: w, to: w });
      interactionRef.current = {
        type: 'connector',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startWorldX: w.x,
        startWorldY: w.y,
        startViewportX: viewport.x,
        startViewportY: viewport.y,
        moved: false,
        historyRecorded: false,
      };
      return;
    }

    // Default Select tool: start marquee box selection
    store.clearSelection();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    interactionRef.current = {
      type: 'marquee',
      startScreenX: e.clientX,
      startScreenY: e.clientY,
      startWorldX: w.x,
      startWorldY: w.y,
      startViewportX: viewport.x,
      startViewportY: viewport.y,
      moved: false,
      historyRecorded: false,
    };
  };

  // Node pointer down
  const handleNodePointerDown = useCallback(
    (e: React.PointerEvent, mapId: string, node: MindMapNode) => {
      if (e.button === 1 || spacePressed || activeTool === 'hand') {
        return; // Let canvas handle pan
      }
      if (store.editingNodeId === node.id) {
        e.stopPropagation();
        return;
      }
      e.stopPropagation();

      if (presentationMode) {
        store.selectNode(mapId, node.id);
        return;
      }

      if (activeTool === 'connector') {
        const w = screenToWorld(e.clientX, e.clientY);
        containerRef.current?.setPointerCapture(e.pointerId);
        setDraftConnector({ from: { x: node.x, y: node.y }, to: w });
        interactionRef.current = {
          type: 'connector',
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          startWorldX: node.x,
          startWorldY: node.y,
          startViewportX: viewport.x,
          startViewportY: viewport.y,
          moved: false,
          historyRecorded: false,
        };
        return;
      }

      const additive = e.shiftKey || e.metaKey || e.ctrlKey;
      store.selectNode(mapId, node.id, additive);
      if (node.locked) return;

      const map = layouts[mapId]?.map;
      if (!map) return;

      const w = screenToWorld(e.clientX, e.clientY);
      // Do NOT call setPointerCapture here — wait until drag threshold is crossed
      // so native click and dblclick events always reach the target node!
      interactionRef.current = {
        type: 'node',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startWorldX: w.x,
        startWorldY: w.y,
        startViewportX: viewport.x,
        startViewportY: viewport.y,
        mapId,
        nodeId: node.id,
        isRoot: node.id === map.rootId,
        origOriginX: map.originX,
        origOriginY: map.originY,
        origNodeX: node.x,
        origNodeY: node.y,
        moved: false,
        historyRecorded: false,
        dropTargetId: null,
      };
    },
    [spacePressed, activeTool, store, presentationMode, screenToWorld, viewport, layouts, containerRef]
  );

  const handleItemPointerDown = useCallback(
    (e: React.PointerEvent, item: CanvasItem) => {
      if (e.button === 1 || spacePressed || activeTool === 'hand') return;
      if (store.editingItemId === item.id) {
        e.stopPropagation();
        return;
      }
      e.stopPropagation();
      if (presentationMode) return;

      if (activeTool === 'connector') {
        const w = screenToWorld(e.clientX, e.clientY);
        const center = { x: item.x + item.width / 2, y: item.y + item.height / 2 };
        containerRef.current?.setPointerCapture(e.pointerId);
        setDraftConnector({ from: center, to: w, fromId: item.id });
        interactionRef.current = {
          type: 'connector',
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          startWorldX: center.x,
          startWorldY: center.y,
          startViewportX: viewport.x,
          startViewportY: viewport.y,
          fromId: item.id,
          moved: false,
          historyRecorded: false,
        };
        return;
      }

      store.selectItem(item.id, e.shiftKey);
      if (item.locked) return;

      const w = screenToWorld(e.clientX, e.clientY);
      // Wait until drag threshold is crossed before capturing pointer so dblclick works natively!
      interactionRef.current = {
        type: 'item',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startWorldX: w.x,
        startWorldY: w.y,
        startViewportX: viewport.x,
        startViewportY: viewport.y,
        itemId: item.id,
        origItemX: item.x,
        origItemY: item.y,
        moved: false,
        historyRecorded: false,
      };
    },
    [spacePressed, activeTool, store, presentationMode, screenToWorld, viewport, containerRef]
  );

  const handleResizePointerDown = useCallback(
    (e: React.PointerEvent, item: CanvasItem) => {
      const w = screenToWorld(e.clientX, e.clientY);
      containerRef.current?.setPointerCapture(e.pointerId);
      interactionRef.current = {
        type: 'resize',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startWorldX: w.x,
        startWorldY: w.y,
        startViewportX: viewport.x,
        startViewportY: viewport.y,
        itemId: item.id,
        origItemW: item.width,
        origItemH: item.height,
        moved: false,
        historyRecorded: false,
      };
    },
    [screenToWorld, viewport, containerRef]
  );

  const handlePointerMove = (e: React.PointerEvent) => {
    const inter = interactionRef.current;
    if (!inter.type) return;

    const dxScreen = e.clientX - inter.startScreenX;
    const dyScreen = e.clientY - inter.startScreenY;
    if (!inter.moved && Math.hypot(dxScreen, dyScreen) < 3) return;
    if (!inter.moved && (inter.type === 'node' || inter.type === 'item')) {
      try {
        containerRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // ignore if pointer is no longer active
      }
    }
    inter.moved = true;

    if (inter.type === 'pan') {
      store.setViewport((prev) => ({
        ...prev,
        x: inter.startViewportX + dxScreen,
        y: inter.startViewportY + dyScreen,
      }));
      return;
    }

    const w = screenToWorld(e.clientX, e.clientY);
    const dxW = w.x - inter.startWorldX;
    const dyW = w.y - inter.startWorldY;

    if (inter.type === 'marquee') {
      setMarquee({
        x1: inter.startWorldX,
        y1: inter.startWorldY,
        x2: w.x,
        y2: w.y,
      });
      return;
    }

    if (inter.type === 'pen') {
      const pts = inter.penPoints ?? [];
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(w.x - last.x, w.y - last.y) > 2.5) {
        pts.push(w);
        inter.penPoints = pts;
        setActiveStroke([...pts]);
      }
      return;
    }

    if (inter.type === 'connector') {
      setDraftConnector({
        from: { x: inter.startWorldX, y: inter.startWorldY },
        to: w,
        fromId: inter.fromId,
      });
      return;
    }

    if (inter.type === 'item' && inter.itemId) {
      if (!inter.historyRecorded) {
        store.snapshotHistory();
        inter.historyRecorded = true;
      }
      store.updateItem(
        inter.itemId,
        {
          x: (inter.origItemX ?? 0) + dxW,
          y: (inter.origItemY ?? 0) + dyW,
        },
        false
      );
      return;
    }

    if (inter.type === 'resize' && inter.itemId) {
      if (!inter.historyRecorded) {
        store.snapshotHistory();
        inter.historyRecorded = true;
      }
      store.updateItem(
        inter.itemId,
        {
          width: Math.max(60, (inter.origItemW ?? 100) + dxW),
          height: Math.max(36, (inter.origItemH ?? 80) + dyW),
        },
        false
      );
      return;
    }

    if (inter.type === 'node' && inter.mapId && inter.nodeId) {
      const map = layouts[inter.mapId]?.map;
      if (!map) return;

      if (inter.isRoot) {
        if (!inter.historyRecorded) {
          store.snapshotHistory();
          inter.historyRecorded = true;
        }
        store.moveMindMapOrigin(
          inter.mapId,
          (inter.origOriginX ?? 0) + dxW,
          (inter.origOriginY ?? 0) + dyW,
          false
        );
        return;
      }

      const forceReparent = e.ctrlKey || e.metaKey;
      const shouldManualMove = !map.autoLayout && !forceReparent;

      if (shouldManualMove) {
        if (!inter.historyRecorded) {
          store.snapshotHistory();
          inter.historyRecorded = true;
        }
        store.setNodeManualPos(
          inter.mapId,
          inter.nodeId,
          (inter.origNodeX ?? 0) + dxW,
          (inter.origNodeY ?? 0) + dyW,
          false
        );
        setDragNodeState({
          mapId: inter.mapId,
          nodeId: inter.nodeId,
          isRoot: false,
          pointerX: w.x,
          pointerY: w.y,
          dropTargetId: null,
          isManualDrag: true,
        });
      } else {
        // Auto-layout drag-to-reparent OR flip level-1 branch side!
        const { targetId, side } = findDropTarget(inter.mapId, inter.nodeId, w.x, w.y);
        inter.dropTargetId = targetId;
        inter.dropSide = side;
        setDragNodeState({
          mapId: inter.mapId,
          nodeId: inter.nodeId,
          isRoot: false,
          pointerX: w.x,
          pointerY: w.y,
          dropTargetId: targetId,
          dropSide: side,
          isManualDrag: false,
        });
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const inter = interactionRef.current;
    if (!inter.type) return;

    if (inter.type === 'pan') setIsPanning(false);

    if (inter.type === 'marquee' && inter.moved) {
      const w = screenToWorld(e.clientX, e.clientY);
      const minX = Math.min(inter.startWorldX, w.x);
      const maxX = Math.max(inter.startWorldX, w.x);
      const minY = Math.min(inter.startWorldY, w.y);
      const maxY = Math.max(inter.startWorldY, w.y);

      // Select nodes inside marquee (from first matching map)
      const matchedNodeIds: string[] = [];
      let matchedMapId: string | null = null;
      for (const [mapId, layout] of Object.entries(layouts)) {
        for (const node of Object.values(layout.map.nodes)) {
          if (!isNodeVisible(layout.map, node.id)) continue;
          if (node.x >= minX && node.x <= maxX && node.y >= minY && node.y <= maxY) {
            if (!matchedMapId) matchedMapId = mapId;
            if (matchedMapId === mapId) matchedNodeIds.push(node.id);
          }
        }
      }
      const matchedItemIds = Object.values(board.items)
        .filter((it) => it.kind !== 'frame' && it.x >= minX && it.x + it.width <= maxX && it.y >= minY && it.y + it.height <= maxY)
        .map((it) => it.id);

      if (matchedNodeIds.length > 0) {
        store.setSelection({
          nodeIds: matchedNodeIds,
          itemIds: [],
          connectorId: null,
          activeMapId: matchedMapId,
        });
      } else if (matchedItemIds.length > 0) {
        store.setSelection({
          nodeIds: [],
          itemIds: matchedItemIds,
          connectorId: null,
          activeMapId: null,
        });
      }
      setMarquee(null);
    }

    if (inter.type === 'pen' && inter.penPoints && inter.penPoints.length > 1) {
      store.addStroke({
        points: inter.penPoints,
        color: penColor,
        width: penWidth,
        opacity: 0.92,
      });
      setActiveStroke(null);
    } else if (inter.type === 'pen') {
      setActiveStroke(null);
    }

    if (inter.type === 'connector' && inter.moved) {
      const w = screenToWorld(e.clientX, e.clientY);
      // Snap end to an item if released over one
      let toId: string | undefined;
      for (const it of Object.values(board.items)) {
        if (it.id === inter.fromId || it.kind === 'frame') continue;
        if (w.x >= it.x && w.x <= it.x + it.width && w.y >= it.y && w.y <= it.y + it.height) {
          toId = it.id;
          break;
        }
      }
      store.addConnector(
        { x: inter.startWorldX, y: inter.startWorldY },
        w,
        inter.fromId,
        toId
      );
      setActiveTool('select');
    }
    setDraftConnector(null);

    if (inter.type === 'node' && inter.mapId && inter.nodeId && !inter.isRoot && inter.moved) {
      const map = layouts[inter.mapId]?.map;
      if (map && !dragNodeState?.isManualDrag) {
        if (inter.dropTargetId) {
          store.reparentNode(inter.mapId, inter.nodeId, inter.dropTargetId, inter.dropSide);
        } else {
          // If dragging a level-1 node across the root in bidirectional mode, flip side!
          const node = map.nodes[inter.nodeId];
          const root = map.nodes[map.rootId];
          const w = screenToWorld(e.clientX, e.clientY);
          if (node && root && node.parentId === root.id && map.direction === 'bidirectional') {
            const newSide: 'left' | 'right' = w.x < root.x ? 'left' : 'right';
            if (newSide !== layoutSideFor(layoutSideMap, inter.nodeId)) {
              store.flipNodeSide(inter.mapId, inter.nodeId, newSide);
            }
          }
        }
      }
    }

    setDragNodeState(null);
    interactionRef.current = {
      type: null,
      startScreenX: 0,
      startScreenY: 0,
      startWorldX: 0,
      startWorldY: 0,
      startViewportX: 0,
      startViewportY: 0,
      moved: false,
      historyRecorded: false,
    };
  };

  // Helper lookup for sides
  const layoutSideMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const l of Object.values(layouts)) {
      Object.assign(m, l.nodeSides);
    }
    return m;
  }, [layouts]);

  const layoutSideFor = (m: Record<string, string>, id: string) => m[id] ?? 'right';

  const handleNodeDoubleClick = useCallback(
    (e: React.MouseEvent, mapId: string, node: MindMapNode) => {
      e.stopPropagation();
      if (presentationMode || node.locked) return;
      store.snapshotHistory();
      store.selectNode(mapId, node.id);
      store.setEditingNodeId(node.id);
    },
    [presentationMode, store]
  );

  const handleItemDoubleClick = useCallback(
    (e: React.MouseEvent, item: CanvasItem) => {
      e.stopPropagation();
      if (presentationMode || item.locked) return;
      store.snapshotHistory();
      store.selectItem(item.id);
      store.setEditingItemId(item.id);
    },
    [presentationMode, store]
  );

  const handleNodeEditKeyDown = useCallback(
    (e: React.KeyboardEvent, mapId: string, nodeId: string, _text: string) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        store.setEditingNodeId(null);
        store.addChildNode(mapId, nodeId, undefined, true);
      } else if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        store.setEditingNodeId(null);
        store.addSiblingNode(mapId, nodeId, 'after', true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        store.setEditingNodeId(null);
      }
    },
    [store]
  );

  // Dynamic background grid synchronized with viewport transform
  const gridStep = 40 * viewport.zoom;
  const gridStyleObj = useMemo<React.CSSProperties>(() => {
    const bg = board.backgroundColor || '#F2F2F2';
    if (board.gridStyle === 'none') return { backgroundColor: bg };
    const effectiveStep = gridStep < 14 ? gridStep * 4 : gridStep;
    const pos = `${viewport.x}px ${viewport.y}px`;
    if (board.gridStyle === 'dots') {
      return {
        backgroundColor: bg,
        backgroundImage: `radial-gradient(circle, rgba(31, 35, 41, 0.16) ${Math.max(1, 1.3 * Math.min(viewport.zoom, 1.4))}px, transparent 1px)`,
        backgroundSize: `${effectiveStep}px ${effectiveStep}px`,
        backgroundPosition: pos,
      };
    }
    return {
      backgroundColor: bg,
      backgroundImage:
        'linear-gradient(to right, rgba(31, 35, 41, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(31, 35, 41, 0.05) 1px, transparent 1px)',
      backgroundSize: `${effectiveStep}px ${effectiveStep}px`,
      backgroundPosition: pos,
    };
  }, [board.gridStyle, board.backgroundColor, gridStep, viewport.x, viewport.y, viewport.zoom]);

  const cursorClass =
    isPanning
      ? 'cursor-grabbing'
      : spacePressed || activeTool === 'hand'
        ? 'cursor-grab'
        : activeTool === 'pen' || activeTool === 'connector' || activeTool === 'frame' || activeTool === 'shape'
          ? 'cursor-crosshair'
          : activeTool === 'mindmap' || activeTool === 'sticky' || activeTool === 'text'
            ? 'cursor-cell'
            : 'cursor-default';

  const disableLayoutAnim = Boolean(dragNodeState);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden touch-none ${cursorClass}`}
      style={gridStyleObj}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Transformed world plane */}
      <div
        className="absolute left-0 top-0 origin-top-left will-change-transform"
        style={{
          transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
          transition: viewportTransition ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
        }}
      >
        {/* Frames (lowest layer) */}
        {Object.values(board.items)
          .filter((it) => it.kind === 'frame')
          .map((item) => (
            <CanvasItemView
              key={item.id}
              item={item}
              selected={selection.itemIds.includes(item.id)}
              editing={store.editingItemId === item.id}
              readOnly={presentationMode}
              onPointerDown={handleItemPointerDown}
              onResizePointerDown={handleResizePointerDown}
              onDoubleClick={handleItemDoubleClick}
              onCommitText={(id, text) => store.updateItem(id, { text } as Partial<CanvasItem>, false)}
              onRenameFrame={(id, title) => store.updateItem(id, { title } as Partial<CanvasItem>, true)}
              onCancelEdit={() => store.setEditingItemId(null)}
            />
          ))}

        {/* SVG Layer: Mind Map Branches + Connectors + Freehand Ink */}
        <svg
          className="absolute left-0 top-0 overflow-visible pointer-events-none"
          style={{ width: 1, height: 1, zIndex: 5 }}
        >
          <defs>
            <marker id="arrow-end" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto" markerUnits="strokeWidth">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#2C2E33" />
            </marker>
            <marker id="arrow-end-blue" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto" markerUnits="strokeWidth">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#4262FF" />
            </marker>
          </defs>

          {/* Mind map branch paths */}
          {Object.values(layouts).map((layout) =>
            layout.edges.map((edge) => {
              const sw = edge.depth === 0 ? 2.4 : edge.depth === 1 ? 2.0 : 1.7;
              const isSelectedEdge =
                selection.nodeIds.includes(edge.childId) || selection.nodeIds.includes(edge.parentId);
              return (
                <path
                  key={edge.id}
                  d={edge.path}
                  fill="none"
                  stroke={edge.color}
                  strokeWidth={isSelectedEdge ? sw + 0.8 : sw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={disableLayoutAnim ? '' : 'layout-animate-path'}
                />
              );
            })
          )}

          {/* Drag-to-reparent ghost tether */}
          {dragNodeState && !dragNodeState.isManualDrag && !dragNodeState.isRoot && (() => {
            const map = layouts[dragNodeState.mapId]?.map;
            const dragged = map?.nodes[dragNodeState.nodeId];
            if (!dragged) return null;
            const target = dragNodeState.dropTargetId ? map?.nodes[dragNodeState.dropTargetId] : null;
            return (
              <g>
                <line
                  x1={dragged.x}
                  y1={dragged.y}
                  x2={target ? target.x : dragNodeState.pointerX}
                  y2={target ? target.y : dragNodeState.pointerY}
                  stroke="#4262FF"
                  strokeWidth={2.5}
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                  opacity={0.8}
                />
                <circle
                  cx={dragNodeState.pointerX}
                  cy={dragNodeState.pointerY}
                  r={7}
                  fill="#4262FF"
                  opacity={0.9}
                />
              </g>
            );
          })()}

          {/* Manual connectors */}
          {Object.values(board.connectors).map((conn) => {
            const { from, to } = getConnectorEndpoints(conn, board.items);
            const d = buildConnectorPath(from, to, conn.style);
            const isSel = selection.connectorId === conn.id;
            return (
              <g key={conn.id} className="pointer-events-auto cursor-pointer">
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    store.selectConnector(conn.id);
                  }}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={isSel ? '#4262FF' : conn.color}
                  strokeWidth={isSel ? conn.strokeWidth + 1.2 : conn.strokeWidth}
                  strokeDasharray={conn.dashed ? '7 5' : undefined}
                  strokeLinecap="round"
                  markerEnd={conn.arrowEnd ? (isSel ? 'url(#arrow-end-blue)' : 'url(#arrow-end)') : undefined}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    store.selectConnector(conn.id);
                  }}
                />
              </g>
            );
          })}

          {/* Draft connector while drawing */}
          {draftConnector && (
            <path
              d={buildConnectorPath(draftConnector.from, draftConnector.to, 'curved')}
              fill="none"
              stroke="#4262FF"
              strokeWidth={2.2}
              strokeDasharray="6 4"
              markerEnd="url(#arrow-end-blue)"
            />
          )}

          {/* Freehand strokes */}
          {Object.values(board.strokes).map((stroke) => (
            <path
              key={stroke.id}
              d={buildSmoothStrokePath(stroke.points)}
              fill="none"
              stroke={stroke.color}
              strokeWidth={stroke.width}
              strokeOpacity={stroke.opacity}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* Active pen stroke */}
          {activeStroke && (
            <path
              d={buildSmoothStrokePath(activeStroke)}
              fill="none"
              stroke={penColor}
              strokeWidth={penWidth}
              strokeOpacity={0.92}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Marquee selection box */}
          {marquee && (
            <rect
              x={Math.min(marquee.x1, marquee.x2)}
              y={Math.min(marquee.y1, marquee.y2)}
              width={Math.abs(marquee.x2 - marquee.x1)}
              height={Math.abs(marquee.y2 - marquee.y1)}
              fill="rgba(66, 98, 255, 0.08)"
              stroke="#4262FF"
              strokeWidth={1.5 / viewport.zoom}
              rx={2}
            />
          )}
        </svg>

        {/* Canvas Items (Stickies, Shapes, Text) */}
        {Object.values(board.items)
          .filter((it) => it.kind !== 'frame')
          .map((item) => (
            <CanvasItemView
              key={item.id}
              item={item}
              selected={selection.itemIds.includes(item.id)}
              editing={store.editingItemId === item.id}
              readOnly={presentationMode}
              onPointerDown={handleItemPointerDown}
              onResizePointerDown={handleResizePointerDown}
              onDoubleClick={handleItemDoubleClick}
              onCommitText={(id, text) => store.updateItem(id, { text } as Partial<CanvasItem>, false)}
              onCancelEdit={() => store.setEditingItemId(null)}
            />
          ))}

        {/* Mind Map Nodes */}
        {Object.values(layouts).map((layout) =>
          Object.values(layout.map.nodes).map((node) => {
            if (!isNodeVisible(layout.map, node.id)) return null;
            return (
              <MindMapNodeView
                key={node.id}
                map={layout.map}
                node={node}
                depth={layout.nodeDepths[node.id] ?? 0}
                side={layout.nodeSides[node.id] ?? 'right'}
                selected={selection.nodeIds.includes(node.id)}
                editing={store.editingNodeId === node.id}
                isDropTarget={dragNodeState?.dropTargetId === node.id}
                isDragging={dragNodeState?.nodeId === node.id}
                disableAnimation={disableLayoutAnim}
                readOnly={presentationMode}
                onPointerDown={handleNodePointerDown}
                onDoubleClick={handleNodeDoubleClick}
                onCommitText={(mapId, nodeId, text) => store.updateNode(mapId, nodeId, { text }, false, false)}
                onCancelEdit={() => store.setEditingNodeId(null)}
                onEditKeyDown={handleNodeEditKeyDown}
                onAddChild={(mapId, parentId, side) => store.addChildNode(mapId, parentId, side, true)}
                onToggleCollapse={store.toggleCollapseNode}
                onOpenNote={onOpenNote}
                onOpenLink={onOpenLink}
              />
            );
          })
        )}
      </div>
    </div>
  );
};
