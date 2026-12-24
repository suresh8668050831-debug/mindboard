import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MAP_THEME_META,
  MAX_ZOOM,
  MIN_ZOOM,
  MIRO_BRANCH_COLORS,
} from '../constants/palette';
import { createStarterBoards, TEMPLATES, type TemplateDefinition } from '../data/templates';
import type {
  BoardData,
  CanvasItem,
  ConnectorItem,
  DrawingStroke,
  FrameItem,
  GridStyle,
  LayoutDirection,
  LineStyle,
  MapThemeId,
  MindMap,
  MindMapNode,
  NodeShape,
  Point,
  SelectionState,
  ShapeItem,
  ShapeKind,
  StickyNote,
  TextItem,
  Viewport,
} from '../types/board';
import { clamp, createId } from '../utils/id';
import {
  computeBoardBounds,
  computeMindMapLayout,
  getNodeDepth,
  getSubtreeIds,
  isDescendant,
  type LayoutResult,
} from '../utils/layout';

const STORAGE_KEY = 'mindboard_boards_v1';
const ACTIVE_BOARD_KEY = 'mindboard_active_board_v1';
const MAX_HISTORY = 80;

interface StoreHistoryState {
  boards: BoardData[];
  activeBoardId: string;
  past: BoardData[];
  future: BoardData[];
}

function normalizeBoard(raw: Partial<BoardData>): BoardData {
  const validGrid = raw.gridStyle === 'dots' || raw.gridStyle === 'none' ? raw.gridStyle : 'grid';
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : createId('board'),
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : 'Untitled Mind Map',
    emoji: typeof raw.emoji === 'string' && raw.emoji ? raw.emoji : '🧠',
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
    gridStyle: validGrid,
    backgroundColor: typeof raw.backgroundColor === 'string' && raw.backgroundColor ? raw.backgroundColor : '#F2F2F2',
    mindMaps: raw.mindMaps && typeof raw.mindMaps === 'object' && !Array.isArray(raw.mindMaps) ? raw.mindMaps : {},
    items: raw.items && typeof raw.items === 'object' && !Array.isArray(raw.items) ? raw.items : {},
    connectors: raw.connectors && typeof raw.connectors === 'object' && !Array.isArray(raw.connectors) ? raw.connectors : {},
    strokes: raw.strokes && typeof raw.strokes === 'object' && !Array.isArray(raw.strokes) ? raw.strokes : {},
  };
}

function loadInitialState(): StoreHistoryState {
  let boards: BoardData[] | null = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.id) {
        boards = parsed
          .filter((b) => b && typeof b === 'object')
          .map((b) => normalizeBoard(b as Partial<BoardData>));
      }
    }
  } catch {
    // ignore storage errors
  }

  if (!boards || boards.length === 0) {
    boards = createStarterBoards();
  }

  let activeBoardId = boards[0].id;
  try {
    const saved = localStorage.getItem(ACTIVE_BOARD_KEY);
    if (saved && boards.some((b) => b.id === saved)) {
      activeBoardId = saved;
    }
  } catch {
    // ignore
  }

  return { boards, activeBoardId, past: [], future: [] };
}

function cloneBoard(b: BoardData): BoardData {
  return JSON.parse(JSON.stringify(b)) as BoardData;
}

export function useBoardStore() {
  const [history, setHistory] = useState<StoreHistoryState>(() => loadInitialState());
  const { boards, activeBoardId, past, future } = history;

  const [selection, setSelection] = useState<SelectionState>({
    nodeIds: [],
    itemIds: [],
    connectorId: null,
    activeMapId: null,
  });

  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  const [viewport, setViewport] = useState<Viewport>(() => ({
    x: typeof window !== 'undefined' ? window.innerWidth / 2 : 720,
    y: typeof window !== 'undefined' ? window.innerHeight / 2 : 450,
    zoom: 0.9,
  }));
  const [viewportTransition, setViewportTransition] = useState(false);

  const board = useMemo(
    () => boards.find((b) => b.id === activeBoardId) ?? boards[0],
    [boards, activeBoardId]
  );

  // Persist boards to localStorage cleanly (debounced)
  const saveTimer = useRef<number | null>(null);
  useEffect(() => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(boards));
        localStorage.setItem(ACTIVE_BOARD_KEY, activeBoardId);
      } catch {
        // quota exceeded fallback
      }
    }, 250);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [boards, activeBoardId]);

  // Compute layouts for every mind map on the active board
  const layouts = useMemo<Record<string, LayoutResult>>(() => {
    const out: Record<string, LayoutResult> = {};
    for (const [id, map] of Object.entries(board.mindMaps)) {
      out[id] = computeMindMapLayout(map);
    }
    return out;
  }, [board.mindMaps]);

  // Pure atomic mutation with optional undo history snapshot (StrictMode-safe!)
  const mutateBoard = useCallback(
    (updater: (draft: BoardData) => void, recordHistory = true) => {
      setHistory((prev) => {
        const targetId = prev.boards.some((b) => b.id === prev.activeBoardId)
          ? prev.activeBoardId
          : prev.boards[0]?.id;
        if (!targetId) return prev;
        const idx = prev.boards.findIndex((b) => b.id === targetId);
        if (idx < 0) return prev;

        const curr = prev.boards[idx];
        const draft = cloneBoard(curr);
        updater(draft);
        draft.updatedAt = Date.now();

        const nextBoards = prev.boards.slice();
        nextBoards[idx] = draft;

        return {
          boards: nextBoards,
          activeBoardId: targetId,
          past: recordHistory ? [...prev.past.slice(-(MAX_HISTORY - 1)), cloneBoard(curr)] : prev.past,
          future: recordHistory ? [] : prev.future,
        };
      });
    },
    []
  );

  const undo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      const idx = prev.boards.findIndex((b) => b.id === prev.activeBoardId);
      if (idx < 0) return prev;
      const curr = prev.boards[idx];
      const nextBoards = prev.boards.slice();
      nextBoards[idx] = cloneBoard(previous);
      return {
        boards: nextBoards,
        activeBoardId: prev.activeBoardId,
        past: prev.past.slice(0, -1),
        future: [cloneBoard(curr), ...prev.future.slice(0, MAX_HISTORY - 1)],
      };
    });
    setEditingNodeId(null);
    setEditingItemId(null);
  }, []);

  const redo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      const idx = prev.boards.findIndex((b) => b.id === prev.activeBoardId);
      if (idx < 0) return prev;
      const curr = prev.boards[idx];
      const nextBoards = prev.boards.slice();
      nextBoards[idx] = cloneBoard(next);
      return {
        boards: nextBoards,
        activeBoardId: prev.activeBoardId,
        past: [...prev.past.slice(-(MAX_HISTORY - 1)), cloneBoard(curr)],
        future: prev.future.slice(1),
      };
    });
    setEditingNodeId(null);
    setEditingItemId(null);
  }, []);

  const clearSelection = useCallback(() => {
    setSelection({ nodeIds: [], itemIds: [], connectorId: null, activeMapId: null });
    setEditingNodeId(null);
    setEditingItemId(null);
  }, []);

  const selectNode = useCallback((mapId: string, nodeId: string, additive = false) => {
    setEditingItemId(null);
    setSelection((prev) => {
      if (additive && prev.activeMapId === mapId) {
        const exists = prev.nodeIds.includes(nodeId);
        return {
          nodeIds: exists ? prev.nodeIds.filter((id) => id !== nodeId) : [...prev.nodeIds, nodeId],
          itemIds: [],
          connectorId: null,
          activeMapId: mapId,
        };
      }
      return { nodeIds: [nodeId], itemIds: [], connectorId: null, activeMapId: mapId };
    });
  }, []);

  const selectItem = useCallback((itemId: string, additive = false) => {
    setEditingNodeId(null);
    setSelection((prev) => ({
      nodeIds: [],
      itemIds: additive
        ? prev.itemIds.includes(itemId)
          ? prev.itemIds.filter((id) => id !== itemId)
          : [...prev.itemIds, itemId]
        : [itemId],
      connectorId: null,
      activeMapId: null,
    }));
  }, []);

  const selectConnector = useCallback((connectorId: string) => {
    setEditingNodeId(null);
    setEditingItemId(null);
    setSelection({ nodeIds: [], itemIds: [], connectorId, activeMapId: null });
  }, []);

  // Viewport animation helpers
  const animateViewportTo = useCallback((target: Viewport) => {
    setViewportTransition(true);
    setViewport({
      x: target.x,
      y: target.y,
      zoom: clamp(target.zoom, MIN_ZOOM, MAX_ZOOM),
    });
    window.setTimeout(() => setViewportTransition(false), 280);
  }, []);

  const fitToContent = useCallback(
    (containerW: number, containerH: number, padding = 108) => {
      const bounds = computeBoardBounds(layouts, board.items, board.connectors, board.strokes);
      if (!bounds) {
        animateViewportTo({ x: containerW / 2, y: containerH / 2, zoom: 1 });
        return;
      }
      const leftPad = Math.max(padding, 118);
      const rightPad = Math.max(padding * 0.85, 64);
      const topPad = Math.max(padding * 0.85, 88);
      const bottomPad = Math.max(padding * 0.75, 76);
      const bw = Math.max(120, bounds.maxX - bounds.minX);
      const bh = Math.max(120, bounds.maxY - bounds.minY);
      const scaleX = (containerW - leftPad - rightPad) / bw;
      const scaleY = (containerH - topPad - bottomPad) / bh;
      const zoom = clamp(Math.min(scaleX, scaleY, 1.15), 0.2, 2.0);
      const cx = (bounds.minX + bounds.maxX) / 2;
      const cy = (bounds.minY + bounds.maxY) / 2;
      const targetCenterX = leftPad + (containerW - leftPad - rightPad) / 2;
      const targetCenterY = topPad + (containerH - topPad - bottomPad) / 2;
      animateViewportTo({
        x: targetCenterX - cx * zoom,
        y: targetCenterY - cy * zoom,
        zoom,
      });
    },
    [layouts, board.items, board.connectors, board.strokes, animateViewportTo]
  );

  const focusNode = useCallback(
    (mapId: string, nodeId: string, containerW: number, containerH: number, minZoom = 0.85) => {
      const rawMap = board.mindMaps[mapId];
      const rawNode = rawMap?.nodes[nodeId];
      if (!rawMap || !rawNode) return;

      // Expand any collapsed ancestors so the target node becomes visible
      let hasCollapsedAncestor = false;
      const ancestorIds: string[] = [];
      let curr = rawNode;
      const seen = new Set<string>();
      while (curr.parentId && !seen.has(curr.id)) {
        seen.add(curr.id);
        const parent = rawMap.nodes[curr.parentId];
        if (!parent) break;
        if (parent.collapsed) {
          hasCollapsedAncestor = true;
          ancestorIds.push(parent.id);
        }
        curr = parent;
      }

      let targetNode = layouts[mapId]?.map.nodes[nodeId];
      if (hasCollapsedAncestor) {
        mutateBoard((draft) => {
          const m = draft.mindMaps[mapId];
          if (!m) return;
          for (const aid of ancestorIds) {
            if (m.nodes[aid]) m.nodes[aid].collapsed = false;
          }
        }, false);
        const expandedMap = cloneBoard(board).mindMaps[mapId];
        if (expandedMap) {
          for (const aid of ancestorIds) {
            if (expandedMap.nodes[aid]) expandedMap.nodes[aid].collapsed = false;
          }
          targetNode = computeMindMapLayout(expandedMap).map.nodes[nodeId];
        }
      }

      if (!targetNode) return;
      const zoom = clamp(Math.max(viewport.zoom, minZoom), 0.35, 1.8);
      selectNode(mapId, nodeId);
      animateViewportTo({
        x: containerW / 2 - targetNode.x * zoom,
        y: containerH / 2 - targetNode.y * zoom,
        zoom,
      });
    },
    [board, layouts, mutateBoard, viewport.zoom, selectNode, animateViewportTo]
  );

  const focusRect = useCallback(
    (rect: { x: number; y: number; width: number; height: number }, containerW: number, containerH: number, pad = 64) => {
      const scaleX = (containerW - pad * 2) / Math.max(100, rect.width);
      const scaleY = (containerH - pad * 2) / Math.max(100, rect.height);
      const zoom = clamp(Math.min(scaleX, scaleY, 1.6), 0.2, 2.5);
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2;
      animateViewportTo({
        x: containerW / 2 - cx * zoom,
        y: containerH / 2 - cy * zoom,
        zoom,
      });
    },
    [animateViewportTo]
  );

  const zoomBy = useCallback((factor: number, centerX?: number, centerY?: number) => {
    setViewport((prev) => {
      const nextZoom = clamp(prev.zoom * factor, MIN_ZOOM, MAX_ZOOM);
      const cx = centerX ?? window.innerWidth / 2;
      const cy = centerY ?? window.innerHeight / 2;
      const wx = (cx - prev.x) / prev.zoom;
      const wy = (cy - prev.y) / prev.zoom;
      return {
        x: cx - wx * nextZoom,
        y: cy - wy * nextZoom,
        zoom: nextZoom,
      };
    });
  }, []);

  const setZoomLevel = useCallback((zoom: number, containerW?: number, containerH?: number) => {
    const clamped = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
    setViewportTransition(true);
    setViewport((prev) => {
      const cx = (containerW ?? window.innerWidth) / 2;
      const cy = (containerH ?? window.innerHeight) / 2;
      const wx = (cx - prev.x) / prev.zoom;
      const wy = (cy - prev.y) / prev.zoom;
      return {
        x: cx - wx * clamped,
        y: cy - wy * clamped,
        zoom: clamped,
      };
    });
    window.setTimeout(() => setViewportTransition(false), 220);
  }, []);

  // ==========================
  // Mind Map Actions
  // ==========================

  const createNewMindMap = useCallback(
    (worldX: number, worldY: number, initialText = 'Central Idea'): string => {
      const mapId = createId('map');
      const rootId = createId('n');
      mutateBoard((draft) => {
        draft.mindMaps[mapId] = {
          id: mapId,
          rootId,
          title: initialText,
          originX: worldX,
          originY: worldY,
          direction: 'bidirectional',
          lineStyle: 'curved',
          theme: 'vibrant',
          nodeShape: 'pill',
          autoLayout: true,
          nodes: {
            [rootId]: {
              id: rootId,
              mapId,
              parentId: null,
              text: initialText,
              childIds: [],
              x: worldX,
              y: worldY,
              width: 160,
              height: 54,
              color: '#2C2E33',
            },
          },
        };
      });
      setSelection({ nodeIds: [rootId], itemIds: [], connectorId: null, activeMapId: mapId });
      setEditingNodeId(rootId);
      return rootId;
    },
    [mutateBoard]
  );

  const insertTemplateMap = useCallback(
    (template: TemplateDefinition, worldX: number, worldY: number) => {
      const map = template.createMap(worldX, worldY);
      mutateBoard((draft) => {
        draft.mindMaps[map.id] = map;
      });
      setSelection({ nodeIds: [map.rootId], itemIds: [], connectorId: null, activeMapId: map.id });
    },
    [mutateBoard]
  );

  const addChildNode = useCallback(
    (mapId: string, parentId: string, sideOverride?: 'left' | 'right', autoEdit = true): string | null => {
      const parentCheck = board.mindMaps[mapId]?.nodes[parentId];
      if (!board.mindMaps[mapId] || !parentCheck) return null;
      const newId = createId('n');
      mutateBoard((draft) => {
        const map = draft.mindMaps[mapId];
        const parent = map?.nodes[parentId];
        if (!map || !parent) return;

        // Expand parent if collapsed
        parent.collapsed = false;
        const isRoot = parent.parentId === null;

        let color = parent.color;
        let side = sideOverride;

        if (isRoot) {
          const usedColors = new Set(parent.childIds.map((cid) => map.nodes[cid]?.color));
          color =
            MIRO_BRANCH_COLORS.find((c) => !usedColors.has(c)) ??
            MIRO_BRANCH_COLORS[parent.childIds.length % MIRO_BRANCH_COLORS.length];

          if (!side && map.direction === 'bidirectional') {
            const rightCount = parent.childIds.filter((cid) => map.nodes[cid]?.side !== 'left').length;
            const leftCount = parent.childIds.filter((cid) => map.nodes[cid]?.side === 'left').length;
            side = rightCount <= leftCount ? 'right' : 'left';
          }
        } else {
          side = parent.side;
        }

        const newNode: MindMapNode = {
          id: newId,
          mapId,
          parentId,
          text: isRoot ? 'Main topic' : 'Subtopic',
          childIds: [],
          side,
          x: parent.x + (side === 'left' ? -180 : 180),
          y: parent.y,
          width: 110,
          height: 38,
          color,
        };
        if (!map.autoLayout) {
          newNode.manualPos = {
            x: parent.x + (side === 'left' ? -190 : 190),
            y: parent.y + parent.childIds.length * 54,
          };
        }

        map.nodes[newId] = newNode;
        parent.childIds.push(newId);
      });
      setSelection({ nodeIds: [newId], itemIds: [], connectorId: null, activeMapId: mapId });
      if (autoEdit) setEditingNodeId(newId);
      return newId;
    },
    [board.mindMaps, mutateBoard]
  );

  const addSiblingNode = useCallback(
    (mapId: string, nodeId: string, position: 'before' | 'after' = 'after', autoEdit = true): string | null => {
      const mapCheck = board.mindMaps[mapId];
      const nodeCheck = mapCheck?.nodes[nodeId];
      if (!mapCheck || !nodeCheck) return null;
      if (!nodeCheck.parentId) {
        // Root node: Enter creates a child
        return addChildNode(mapId, nodeId, undefined, autoEdit);
      }
      const newId = createId('n');
      mutateBoard((draft) => {
        const map = draft.mindMaps[mapId];
        const node = map?.nodes[nodeId];
        const parent = node?.parentId ? map.nodes[node.parentId] : null;
        if (!map || !node || !parent) return;

        const isLevel1 = parent.parentId === null;
        let color = node.color;
        if (isLevel1) {
          const usedColors = new Set(parent.childIds.map((cid) => map.nodes[cid]?.color));
          color =
            MIRO_BRANCH_COLORS.find((c) => !usedColors.has(c)) ??
            MIRO_BRANCH_COLORS[parent.childIds.length % MIRO_BRANCH_COLORS.length];
        }

        const newNode: MindMapNode = {
          id: newId,
          mapId,
          parentId: parent.id,
          text: isLevel1 ? 'Main topic' : 'Subtopic',
          childIds: [],
          side: node.side,
          x: node.x,
          y: node.y + 52,
          width: 110,
          height: 38,
          color,
        };
        if (!map.autoLayout && node.manualPos) {
          newNode.manualPos = { x: node.manualPos.x, y: node.manualPos.y + 56 };
        }
        map.nodes[newId] = newNode;
        const idx = parent.childIds.indexOf(nodeId);
        const insertAt = position === 'before' ? Math.max(0, idx) : idx + 1;
        parent.childIds.splice(insertAt, 0, newId);
      });
      setSelection({ nodeIds: [newId], itemIds: [], connectorId: null, activeMapId: mapId });
      if (autoEdit) setEditingNodeId(newId);
      return newId;
    },
    [board.mindMaps, addChildNode, mutateBoard]
  );

  const updateNode = useCallback(
    (mapId: string, nodeId: string, patch: Partial<MindMapNode>, applyToSubtree = false, recordHistory = true) => {
      mutateBoard((draft) => {
        const map = draft.mindMaps[mapId];
        if (!map || !map.nodes[nodeId]) return;
        const targetIds = applyToSubtree ? getSubtreeIds(map, nodeId) : [nodeId];
        for (const id of targetIds) {
          const n = map.nodes[id];
          if (!n) continue;
          Object.assign(n, patch);
          if (id === map.rootId && patch.text !== undefined) {
            map.title = patch.text;
          }
        }
      }, recordHistory);
    },
    [mutateBoard]
  );

  const updateSelectedNodes = useCallback(
    (patch: Partial<MindMapNode>, applyColorToSubtree = false) => {
      if (!selection.activeMapId || selection.nodeIds.length === 0) return;
      const mapId = selection.activeMapId;
      mutateBoard((draft) => {
        const map = draft.mindMaps[mapId];
        if (!map) return;
        for (const nodeId of selection.nodeIds) {
          if (!map.nodes[nodeId]) continue;
          const ids = applyColorToSubtree ? getSubtreeIds(map, nodeId) : [nodeId];
          for (const id of ids) {
            Object.assign(map.nodes[id], patch);
            if (id === map.rootId && patch.text !== undefined) {
              map.title = patch.text;
            }
          }
        }
      });
    },
    [selection, mutateBoard]
  );

  const toggleCollapseNode = useCallback(
    (mapId: string, nodeId: string) => {
      mutateBoard((draft) => {
        const node = draft.mindMaps[mapId]?.nodes[nodeId];
        if (!node || node.childIds.length === 0) return;
        node.collapsed = !node.collapsed;
      });
    },
    [mutateBoard]
  );

  const reparentNode = useCallback(
    (mapId: string, nodeId: string, newParentId: string, sideOverride?: 'left' | 'right') => {
      if (nodeId === newParentId) return;
      mutateBoard((draft) => {
        const map = draft.mindMaps[mapId];
        if (!map) return;
        const node = map.nodes[nodeId];
        const newParent = map.nodes[newParentId];
        if (!node || !newParent || !node.parentId) return; // cannot reparent root
        if (isDescendant(map, nodeId, newParentId)) return; // prevent cycle
        if (node.parentId === newParentId && (!sideOverride || node.side === sideOverride)) return;

        const oldParent = map.nodes[node.parentId];
        if (oldParent) {
          oldParent.childIds = oldParent.childIds.filter((id) => id !== nodeId);
        }
        node.parentId = newParentId;
        newParent.collapsed = false;
        newParent.childIds.push(nodeId);

        const subIds = getSubtreeIds(map, nodeId);
        if (newParentId === map.rootId) {
          const nextSide = sideOverride ?? node.side;
          if (nextSide) {
            for (const sid of subIds) map.nodes[sid].side = nextSide;
          }
        } else {
          // Inherit new parent's branch color & side
          for (const sid of subIds) {
            map.nodes[sid].side = newParent.side;
            map.nodes[sid].color = newParent.color;
          }
        }
        delete node.manualPos;
      });
    },
    [mutateBoard]
  );

  const flipNodeSide = useCallback(
    (mapId: string, nodeId: string, side: 'left' | 'right') => {
      mutateBoard((draft) => {
        const map = draft.mindMaps[mapId];
        const node = map?.nodes[nodeId];
        if (!map || !node || node.parentId !== map.rootId) return;
        const subIds = getSubtreeIds(map, nodeId);
        for (const sid of subIds) {
          map.nodes[sid].side = side;
        }
      });
    },
    [mutateBoard]
  );

  const moveMindMapOrigin = useCallback(
    (mapId: string, x: number, y: number, recordHistory = false) => {
      mutateBoard((draft) => {
        const map = draft.mindMaps[mapId];
        if (!map) return;
        const dx = x - map.originX;
        const dy = y - map.originY;
        map.originX = x;
        map.originY = y;
        if (!map.autoLayout) {
          for (const n of Object.values(map.nodes)) {
            if (n.manualPos) {
              n.manualPos = { x: n.manualPos.x + dx, y: n.manualPos.y + dy };
            }
          }
        }
      }, recordHistory);
    },
    [mutateBoard]
  );

  const setNodeManualPos = useCallback(
    (mapId: string, nodeId: string, x: number, y: number, recordHistory = false) => {
      mutateBoard((draft) => {
        const map = draft.mindMaps[mapId];
        const node = map?.nodes[nodeId];
        if (!map || !node) return;
        if (map.autoLayout) {
          // If dragging in manual isn't active yet, switch only via toggle or root drag
          map.autoLayout = false;
          // Snapshot current layout positions so nothing jumps!
          const currentLayout = layouts[mapId];
          if (currentLayout) {
            for (const [id, ln] of Object.entries(currentLayout.map.nodes)) {
              if (map.nodes[id] && !map.nodes[id].manualPos) {
                map.nodes[id].manualPos = { x: ln.x, y: ln.y };
              }
            }
          }
        }
        node.manualPos = { x, y };
      }, recordHistory);
    },
    [mutateBoard, layouts]
  );

  const updateMapSettings = useCallback(
    (
      mapId: string,
      patch: Partial<Pick<MindMap, 'direction' | 'lineStyle' | 'theme' | 'nodeShape' | 'autoLayout'>>
    ) => {
      mutateBoard((draft) => {
        const map = draft.mindMaps[mapId];
        if (!map) return;
        if (patch.autoLayout === true) {
          // Clear manual positions to snap smoothly back into tidy auto-layout
          for (const n of Object.values(map.nodes)) delete n.manualPos;
        } else if (patch.autoLayout === false) {
          const currentLayout = layouts[mapId];
          if (currentLayout) {
            for (const [id, ln] of Object.entries(currentLayout.map.nodes)) {
              map.nodes[id].manualPos = { x: ln.x, y: ln.y };
            }
          }
        }
        Object.assign(map, patch);

        if (patch.theme) {
          const meta = MAP_THEME_META[patch.theme];
          map.nodeShape = meta.defaultShape;
          map.lineStyle = meta.defaultLine;
          // Clear individual fill overrides so theme applies uniformly
          const root = map.nodes[map.rootId];
          if (patch.theme === 'monochrome') {
            if (root) {
              root.color = '#2C3E8F';
              delete root.fillColor;
              delete root.textColor;
            }
            const visitMono = (id: string, depth: number) => {
              const n = map.nodes[id];
              if (!n) return;
              if (depth > 0) {
                n.color = depth === 1 ? '#4262FF' : '#86B8FF';
                delete n.fillColor;
                delete n.textColor;
              }
              n.childIds.forEach((cid) => visitMono(cid, depth + 1));
            };
            if (root) visitMono(root.id, 0);
          } else {
            if (root) {
              root.color = patch.theme === 'outlined' ? '#AAA3FF' : '#2C2E33';
              delete root.fillColor;
              delete root.textColor;
            }
            if (root) {
              root.childIds.forEach((cid, idx) => {
                const col = MIRO_BRANCH_COLORS[idx % MIRO_BRANCH_COLORS.length];
                for (const sid of getSubtreeIds(map, cid)) {
                  map.nodes[sid].color = col;
                  delete map.nodes[sid].fillColor;
                  delete map.nodes[sid].textColor;
                }
              });
            }
          }
        }
      });
    },
    [mutateBoard, layouts]
  );

  const relayoutMap = useCallback(
    (mapId: string) => {
      mutateBoard((draft) => {
        const map = draft.mindMaps[mapId];
        if (!map) return;
        map.autoLayout = true;
        for (const n of Object.values(map.nodes)) delete n.manualPos;
      });
    },
    [mutateBoard]
  );

  const randomizeMapColors = useCallback(
    (mapId: string) => {
      mutateBoard((draft) => {
        const map = draft.mindMaps[mapId];
        const root = map?.nodes[map.rootId];
        if (!map || !root) return;
        const shuffled = [...MIRO_BRANCH_COLORS].sort(() => Math.random() - 0.5);
        root.childIds.forEach((cid, idx) => {
          const color = shuffled[idx % shuffled.length];
          for (const sid of getSubtreeIds(map, cid)) {
            map.nodes[sid].color = color;
            delete map.nodes[sid].fillColor;
            delete map.nodes[sid].textColor;
          }
        });
      });
    },
    [mutateBoard]
  );

  const convertNodeToSticky = useCallback(
    (mapId: string, nodeId: string) => {
      const layout = layouts[mapId];
      const node = layout?.map.nodes[nodeId];
      if (!node) return;
      const itemId = createId('item');
      mutateBoard((draft) => {
        draft.items[itemId] = {
          id: itemId,
          kind: 'sticky',
          x: node.x - 85,
          y: node.y + node.height / 2 + 24,
          width: 170,
          height: 170,
          text: node.text,
          color: '#FFF275',
          fontSize: 15,
        };
      });
      selectItem(itemId);
    },
    [layouts, mutateBoard, selectItem]
  );

  const deleteSelection = useCallback((): { deleted: boolean; blockedByLock: boolean } => {
    if (
      selection.nodeIds.length === 0 &&
      selection.itemIds.length === 0 &&
      !selection.connectorId
    ) {
      return { deleted: false, blockedByLock: false };
    }

    let blockedByLock = false;
    let deletedAny = false;

    const deletableItemIds = selection.itemIds.filter((id) => {
      const it = board.items[id];
      if (!it) return false;
      if (it.locked) {
        blockedByLock = true;
        return false;
      }
      return true;
    });

    const deletableNodeIds = selection.activeMapId
      ? selection.nodeIds.filter((id) => {
          const n = board.mindMaps[selection.activeMapId!]?.nodes[id];
          if (!n) return false;
          if (n.locked) {
            blockedByLock = true;
            return false;
          }
          return true;
        })
      : [];

    if (!selection.connectorId && deletableItemIds.length === 0 && deletableNodeIds.length === 0) {
      return { deleted: false, blockedByLock };
    }

    deletedAny = true;
    mutateBoard((draft) => {
      if (selection.connectorId) {
        delete draft.connectors[selection.connectorId];
      }
      for (const itemId of deletableItemIds) {
        delete draft.items[itemId];
        // Clean attached connectors
        for (const [cid, conn] of Object.entries(draft.connectors)) {
          if (conn.fromId === itemId || conn.toId === itemId) {
            delete draft.connectors[cid];
          }
        }
      }
      if (selection.activeMapId && deletableNodeIds.length > 0) {
        const map = draft.mindMaps[selection.activeMapId];
        if (map) {
          for (const nodeId of deletableNodeIds) {
            if (!map.nodes[nodeId]) continue;
            if (nodeId === map.rootId) {
              delete draft.mindMaps[map.id];
              break;
            }
            const parentId = map.nodes[nodeId].parentId;
            if (parentId && map.nodes[parentId]) {
              map.nodes[parentId].childIds = map.nodes[parentId].childIds.filter((id) => id !== nodeId);
            }
            for (const sid of getSubtreeIds(map, nodeId)) {
              delete map.nodes[sid];
            }
          }
        }
      }
    });
    clearSelection();
    return { deleted: deletedAny, blockedByLock };
  }, [selection, board.items, board.mindMaps, mutateBoard, clearSelection]);

  const duplicateSelection = useCallback(() => {
    if (selection.itemIds.length > 0) {
      const newIds: string[] = [];
      mutateBoard((draft) => {
        for (const itemId of selection.itemIds) {
          const item = draft.items[itemId];
          if (!item) continue;
          const nid = createId('item');
          draft.items[nid] = {
            ...JSON.parse(JSON.stringify(item)),
            id: nid,
            x: item.x + 28,
            y: item.y + 28,
          };
          newIds.push(nid);
        }
      });
      if (newIds.length) setSelection({ nodeIds: [], itemIds: newIds, connectorId: null, activeMapId: null });
      return;
    }

    if (selection.activeMapId && selection.nodeIds.length === 1) {
      const mapId = selection.activeMapId;
      const nodeId = selection.nodeIds[0];
      const mapCheck = board.mindMaps[mapId];
      const nodeCheck = mapCheck?.nodes[nodeId];
      if (!nodeCheck) return;
      if (!nodeCheck.parentId) {
        // Duplicate whole mind map slightly offset
        const srcCheck = board.mindMaps[mapId];
        const newMapId = createId('map');
        const idMap = new Map<string, string>();
        for (const oid of Object.keys(srcCheck.nodes)) idMap.set(oid, createId('n'));
        const newRoot = idMap.get(srcCheck.rootId)!;
        mutateBoard((draft) => {
          const src = draft.mindMaps[mapId];
          if (!src) return;
          const newNodes: Record<string, MindMapNode> = {};
          for (const [oid, n] of Object.entries(src.nodes)) {
            const nid = idMap.get(oid);
            if (!nid) continue;
            newNodes[nid] = {
              ...n,
              id: nid,
              mapId: newMapId,
              parentId: n.parentId ? idMap.get(n.parentId) ?? null : null,
              childIds: n.childIds.map((c) => idMap.get(c)!).filter(Boolean),
            };
          }
          draft.mindMaps[newMapId] = {
            ...src,
            id: newMapId,
            rootId: newRoot,
            originX: src.originX + 120,
            originY: src.originY + 120,
            nodes: newNodes,
          };
        });
        setSelection({ nodeIds: [newRoot], itemIds: [], connectorId: null, activeMapId: newMapId });
        return;
      }

      // Duplicate subtree as sibling
      const newRootId = createId('n');
      mutateBoard((draft) => {
        const map = draft.mindMaps[mapId];
        const src = map?.nodes[nodeId];
        const parent = src?.parentId ? map.nodes[src.parentId] : null;
        if (!map || !src || !parent) return;

        const cloneSub = (oid: string, parentId: string, forcedId?: string): string => {
          const s = map.nodes[oid];
          const nid = forcedId ?? createId('n');
          const cids: string[] = [];
          map.nodes[nid] = {
            ...s,
            id: nid,
            parentId,
            childIds: cids,
            manualPos: s.manualPos ? { x: s.manualPos.x + 30, y: s.manualPos.y + 56 } : undefined,
          };
          for (const ch of s.childIds) cids.push(cloneSub(ch, nid));
          return nid;
        };
        cloneSub(nodeId, parent.id, newRootId);
        const idx = parent.childIds.indexOf(nodeId);
        parent.childIds.splice(idx + 1, 0, newRootId);
      });
      setSelection({ nodeIds: [newRootId], itemIds: [], connectorId: null, activeMapId: mapId });
    }
  }, [selection, board.mindMaps, mutateBoard]);

  // ==========================
  // Canvas Items (Sticky, Shape, Text, Frame, Connector, Pen)
  // ==========================

  const addSticky = useCallback(
    (x: number, y: number, color = '#FFF275'): string => {
      const id = createId('item');
      mutateBoard((draft) => {
        const item: StickyNote = {
          id,
          kind: 'sticky',
          x: x - 88,
          y: y - 88,
          width: 176,
          height: 176,
          text: '',
          color,
          fontSize: 16,
        };
        draft.items[id] = item;
      });
      selectItem(id);
      setEditingItemId(id);
      return id;
    },
    [mutateBoard, selectItem]
  );

  const addShape = useCallback(
    (x: number, y: number, shape: ShapeKind = 'rounded'): string => {
      const id = createId('item');
      const w = shape === 'ellipse' ? 140 : shape === 'diamond' ? 150 : 180;
      const h = shape === 'ellipse' ? 140 : shape === 'diamond' ? 130 : 104;
      mutateBoard((draft) => {
        const item: ShapeItem = {
          id,
          kind: 'shape',
          shape,
          x: x - w / 2,
          y: y - h / 2,
          width: w,
          height: h,
          text: '',
          fillColor: '#FFFFFF',
          strokeColor: '#2C2E33',
          textColor: '#1F2329',
          fontSize: 15,
          strokeWidth: 2,
        };
        draft.items[id] = item;
      });
      selectItem(id);
      setEditingItemId(id);
      return id;
    },
    [mutateBoard, selectItem]
  );

  const addText = useCallback(
    (x: number, y: number): string => {
      const id = createId('item');
      mutateBoard((draft) => {
        const item: TextItem = {
          id,
          kind: 'text',
          x: x - 90,
          y: y - 16,
          width: 220,
          height: 36,
          text: 'Text',
          color: '#1F2329',
          fontSize: 20,
          bold: false,
          align: 'left',
        };
        draft.items[id] = item;
      });
      selectItem(id);
      setEditingItemId(id);
      return id;
    },
    [mutateBoard, selectItem]
  );

  const addFrame = useCallback(
    (x: number, y: number, width = 760, height = 480): string => {
      const id = createId('item');
      const count = Object.values(board.items).filter((i) => i.kind === 'frame').length;
      mutateBoard((draft) => {
        const item: FrameItem = {
          id,
          kind: 'frame',
          title: `Frame ${count + 1}`,
          x,
          y,
          width,
          height,
          backgroundColor: '#FFFFFF',
        };
        draft.items[id] = item;
      });
      selectItem(id);
      return id;
    },
    [board.items, mutateBoard, selectItem]
  );

  const updateItem = useCallback(
    (itemId: string, patch: Partial<CanvasItem>, recordHistory = true) => {
      mutateBoard((draft) => {
        const item = draft.items[itemId];
        if (!item) return;
        Object.assign(item, patch);
      }, recordHistory);
    },
    [mutateBoard]
  );

  const addConnector = useCallback(
    (fromPoint: Point, toPoint: Point, fromId?: string, toId?: string): string => {
      const id = createId('conn');
      mutateBoard((draft) => {
        const c: ConnectorItem = {
          id,
          fromId,
          toId,
          fromPoint,
          toPoint,
          color: '#2C2E33',
          strokeWidth: 2,
          style: 'curved',
          arrowEnd: true,
        };
        draft.connectors[id] = c;
      });
      selectConnector(id);
      return id;
    },
    [mutateBoard, selectConnector]
  );

  const updateConnector = useCallback(
    (id: string, patch: Partial<ConnectorItem>) => {
      mutateBoard((draft) => {
        if (!draft.connectors[id]) return;
        Object.assign(draft.connectors[id], patch);
      });
    },
    [mutateBoard]
  );

  const addStroke = useCallback(
    (stroke: Omit<DrawingStroke, 'id'>) => {
      if (stroke.points.length < 2) return;
      const id = createId('stroke');
      mutateBoard((draft) => {
        draft.strokes[id] = { id, ...stroke };
      });
    },
    [mutateBoard]
  );

  const clearStrokes = useCallback(() => {
    mutateBoard((draft) => {
      draft.strokes = {};
    });
  }, [mutateBoard]);

  // ==========================
  // Board Management
  // ==========================

  const updateBoardMeta = useCallback(
    (patch: Partial<Pick<BoardData, 'title' | 'emoji' | 'gridStyle' | 'backgroundColor'>>) => {
      mutateBoard((draft) => {
        Object.assign(draft, patch);
      }, false);
    },
    [mutateBoard]
  );

  const setGridStyle = useCallback(
    (gridStyle: GridStyle) => updateBoardMeta({ gridStyle }),
    [updateBoardMeta]
  );

  const createBoardFromTemplate = useCallback((template: TemplateDefinition) => {
    const newBoard = template.createBoard();
    setHistory((prev) => ({
      boards: [newBoard, ...prev.boards],
      activeBoardId: newBoard.id,
      past: [],
      future: [],
    }));
    clearSelection();
  }, [clearSelection]);

  const switchBoard = useCallback((boardId: string) => {
    setHistory((prev) => {
      if (boardId === prev.activeBoardId || !prev.boards.some((b) => b.id === boardId)) return prev;
      return { ...prev, activeBoardId: boardId, past: [], future: [] };
    });
    clearSelection();
  }, [clearSelection]);

  const duplicateBoard = useCallback((boardId: string) => {
    setHistory((prev) => {
      const src = prev.boards.find((b) => b.id === boardId);
      if (!src) return prev;
      const copy = cloneBoard(src);
      copy.id = createId('board');
      copy.title = `${src.title} (Copy)`;
      copy.updatedAt = Date.now();
      return {
        boards: [copy, ...prev.boards],
        activeBoardId: copy.id,
        past: [],
        future: [],
      };
    });
    clearSelection();
  }, [clearSelection]);

  const deleteBoard = useCallback((boardId: string) => {
    setHistory((prev) => {
      if (prev.boards.length <= 1) {
        const fresh = TEMPLATES[0].createBoard();
        return { boards: [fresh], activeBoardId: fresh.id, past: [], future: [] };
      }
      const remaining = prev.boards.filter((b) => b.id !== boardId);
      return {
        boards: remaining,
        activeBoardId: prev.activeBoardId === boardId ? remaining[0].id : prev.activeBoardId,
        past: [],
        future: [],
      };
    });
    clearSelection();
  }, [clearSelection]);

  const importBoardData = useCallback((data: BoardData) => {
    const imported = normalizeBoard(cloneBoard(data));
    imported.id = createId('board');
    imported.updatedAt = Date.now();
    setHistory((prev) => ({
      boards: [imported, ...prev.boards],
      activeBoardId: imported.id,
      past: [],
      future: [],
    }));
    clearSelection();
  }, [clearSelection]);

  const resetActiveBoard = useCallback(() => {
    mutateBoard((draft) => {
      const fresh = TEMPLATES[0].createBoard();
      draft.title = fresh.title;
      draft.emoji = fresh.emoji;
      draft.mindMaps = fresh.mindMaps;
      draft.items = {};
      draft.connectors = {};
      draft.strokes = {};
    });
    clearSelection();
  }, [mutateBoard, clearSelection]);

  // Helper to get selected node
  const selectedNode: MindMapNode | null = useMemo(() => {
    if (!selection.activeMapId || selection.nodeIds.length !== 1) return null;
    const layout = layouts[selection.activeMapId];
    return layout?.map.nodes[selection.nodeIds[0]] ?? null;
  }, [selection, layouts]);

  const selectedMap: MindMap | null = useMemo(() => {
    if (!selection.activeMapId) return null;
    return layouts[selection.activeMapId]?.map ?? null;
  }, [selection, layouts]);

  const selectedItem: CanvasItem | null = useMemo(() => {
    if (selection.itemIds.length !== 1) return null;
    return board.items[selection.itemIds[0]] ?? null;
  }, [selection, board.items]);

  const selectedConnector: ConnectorItem | null = useMemo(() => {
    if (!selection.connectorId) return null;
    return board.connectors[selection.connectorId] ?? null;
  }, [selection, board.connectors]);

  const snapshotHistory = useCallback(() => {
    setHistory((prev) => {
      const curr = prev.boards.find((b) => b.id === prev.activeBoardId);
      if (!curr) return prev;
      return {
        ...prev,
        past: [...prev.past.slice(-(MAX_HISTORY - 1)), cloneBoard(curr)],
        future: [],
      };
    });
  }, []);

  return {
    boards,
    board,
    activeBoardId,
    layouts,
    selection,
    setSelection,
    selectedNode,
    selectedMap,
    selectedItem,
    selectedConnector,
    editingNodeId,
    setEditingNodeId,
    editingItemId,
    setEditingItemId,
    viewport,
    setViewport,
    viewportTransition,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    undo,
    redo,
    snapshotHistory,
    clearSelection,
    selectNode,
    selectItem,
    selectConnector,
    fitToContent,
    focusNode,
    focusRect,
    zoomBy,
    setZoomLevel,
    animateViewportTo,
    createNewMindMap,
    insertTemplateMap,
    addChildNode,
    addSiblingNode,
    updateNode,
    updateSelectedNodes,
    toggleCollapseNode,
    reparentNode,
    flipNodeSide,
    moveMindMapOrigin,
    setNodeManualPos,
    updateMapSettings,
    relayoutMap,
    randomizeMapColors,
    convertNodeToSticky,
    deleteSelection,
    duplicateSelection,
    addSticky,
    addShape,
    addText,
    addFrame,
    updateItem,
    addConnector,
    updateConnector,
    addStroke,
    clearStrokes,
    updateBoardMeta,
    setGridStyle,
    createBoardFromTemplate,
    switchBoard,
    duplicateBoard,
    deleteBoard,
    importBoardData,
    resetActiveBoard,
    getNodeDepth,
  };
}

export type BoardStore = ReturnType<typeof useBoardStore>;
export type { LayoutDirection, LineStyle, MapThemeId, NodeShape };
