import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BoardCanvas } from './components/BoardCanvas';
import { BottomControls } from './components/BottomControls';
import { ContextToolbar } from './components/ContextToolbar';
import { LeftToolbar } from './components/LeftToolbar';
import { Modals, PresentationControls } from './components/Modals';
import { Minimap } from './components/Minimap';
import { SearchPopover } from './components/SearchPopover';
import { SideDrawer } from './components/SideDrawer';
import { TopBars } from './components/TopBars';
import { useBoardStore } from './store/useBoardStore';
import type { ActiveModal, FrameItem, ScrollMode, ShapeKind, ToolType } from './types/board';
import { findNeighborNode } from './utils/layout';

const TOOL_HINTS: Partial<Record<ToolType, string>> = {
  mindmap: 'Click anywhere on the canvas to place a new Mind Map',
  sticky: 'Click anywhere to drop a Sticky Note',
  shape: 'Click anywhere to place a Shape',
  text: 'Click anywhere to add a Text box',
  connector: 'Drag to draw a Connector arrow',
  pen: 'Click and drag to sketch freehand',
  frame: 'Click anywhere to place a Presentation Frame',
  hand: 'Drag to pan around the infinite canvas',
};

export function App() {
  const store = useBoardStore();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerSize, setContainerSize] = useState({ w: window.innerWidth, h: window.innerHeight });

  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [stickyColor, setStickyColor] = useState('#FFF275');
  const [shapeKind, setShapeKind] = useState<ShapeKind>('rounded');
  const [penColor, setPenColor] = useState('#1F2329');
  const [penWidth, setPenWidth] = useState(4);
  const [scrollMode, setScrollMode] = useState<ScrollMode>('zoom');

  const [showDrawer, setShowDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'outline' | 'frames' | 'boards'>('outline');
  const [showMinimap, setShowMinimap] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [modal, setModal] = useState<ActiveModal>({ type: null });
  const [toast, setToast] = useState<string | null>(null);

  const [presentationMode, setPresentationMode] = useState(false);
  const [presentIdx, setPresentIdx] = useState(0);

  const toastTimer = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2100);
  }, []);

  // Measure viewport & fit initial board cleanly on mount (never cancelled by re-render)
  const didInitialFit = useRef(false);
  const fitRef = useRef(store.fitToContent);
  fitRef.current = store.fitToContent;

  useEffect(() => {
    const updateSize = () => {
      setContainerSize({ w: window.innerWidth, h: window.innerHeight });
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const handleFitToContent = useCallback(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    store.fitToContent(rect?.width ?? window.innerWidth, rect?.height ?? window.innerHeight, 96);
  }, [store]);

  useEffect(() => {
    if (!didInitialFit.current) {
      didInitialFit.current = true;
      fitRef.current(window.innerWidth, window.innerHeight, 108);
      return;
    }
    const id = window.requestAnimationFrame(() => {
      fitRef.current(window.innerWidth, window.innerHeight, 108);
    });
    return () => window.cancelAnimationFrame(id);
  }, [store.activeBoardId]);

  // Presentation slides: frames if any, otherwise root + level-1 branches of first map
  const presentSlides = useMemo(() => {
    const frames = Object.values(store.board.items).filter((i): i is FrameItem => i.kind === 'frame');
    if (frames.length > 0) {
      return frames.map((f) => ({ kind: 'frame' as const, label: f.title, frame: f }));
    }
    const slides: Array<{ kind: 'overview' | 'node'; label: string; mapId?: string; nodeId?: string }> = [
      { kind: 'overview', label: store.board.title },
    ];
    for (const map of Object.values(store.board.mindMaps)) {
      const root = map.nodes[map.rootId];
      if (!root) continue;
      for (const cid of root.childIds) {
        const cn = map.nodes[cid];
        if (cn) slides.push({ kind: 'node', label: cn.text, mapId: map.id, nodeId: cn.id });
      }
    }
    return slides;
  }, [store.board]);

  const jumpToSlide = useCallback(
    (idx: number) => {
      const slide = presentSlides[idx];
      if (!slide) return;
      setPresentIdx(idx);
      if ('frame' in slide) {
        store.focusRect(slide.frame, containerSize.w, containerSize.h, 48);
      } else if (slide.kind === 'overview') {
        handleFitToContent();
      } else if (slide.mapId && slide.nodeId) {
        store.focusNode(slide.mapId, slide.nodeId, containerSize.w, containerSize.h, 1.05);
      }
    },
    [presentSlides, store, containerSize, handleFitToContent]
  );

  // Global Keyboard Shortcuts Engine (Miro mind map hotkeys!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      const isTyping =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        Boolean(activeEl?.isContentEditable) ||
        Boolean(store.editingNodeId) ||
        Boolean(store.editingItemId);

      // Search always available
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setShowSearch((v) => !v);
        return;
      }

      // Help menu
      if (e.key === 'F1') {
        e.preventDefault();
        setModal((m) => (m.type === 'shortcuts' ? { type: null } : { type: 'shortcuts' }));
        return;
      }

      // Presentation navigation
      if (presentationMode) {
        if (e.key === 'Escape') {
          setPresentationMode(false);
        } else if (e.key === 'ArrowRight' || e.key === ' ') {
          e.preventDefault();
          jumpToSlide(Math.min(presentSlides.length - 1, presentIdx + 1));
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          jumpToSlide(Math.max(0, presentIdx - 1));
        }
        return;
      }

      // Close modals on Escape
      if (e.key === 'Escape') {
        if (modal.type) {
          setModal({ type: null });
          return;
        }
        if (showSearch) {
          setShowSearch(false);
          return;
        }
        if (!isTyping) {
          setActiveTool('select');
          store.clearSelection();
        }
        return;
      }

      if (isTyping || modal.type) return;

      // Undo / Redo
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        store.redo();
        return;
      }

      // Duplicate
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        store.duplicateSelection();
        return;
      }

      // Zoom shortcuts
      if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        store.zoomBy(1.2);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        store.zoomBy(0.82);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        store.setZoomLevel(1);
        return;
      }
      if (e.shiftKey && (e.key === '!' || e.code === 'Digit1')) {
        e.preventDefault();
        handleFitToContent();
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        setModal({ type: 'shortcuts' });
        return;
      }

      // Collapse/expand selected node
      if ((e.ctrlKey || e.metaKey) && e.key === '.' && store.selectedNode && store.selectedMap) {
        e.preventDefault();
        store.toggleCollapseNode(store.selectedMap.id, store.selectedNode.id);
        return;
      }

      // Mind Map rapid keyboard authoring
      if (store.selectedNode && store.selectedMap) {
        if (e.key === 'Tab') {
          e.preventDefault();
          store.addChildNode(store.selectedMap.id, store.selectedNode.id, undefined, true);
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          store.addSiblingNode(store.selectedMap.id, store.selectedNode.id, 'after', true);
          return;
        }
        if (e.key === 'F2') {
          e.preventDefault();
          if (!store.selectedNode.locked) {
            store.setEditingNodeId(store.selectedNode.id);
          }
          return;
        }
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
          e.preventDefault();
          const neighborId = findNeighborNode(
            store.selectedMap,
            store.selectedNode.id,
            e.key as 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'
          );
          if (neighborId) store.selectNode(store.selectedMap.id, neighborId);
          return;
        }
      }

      // Edit selected canvas item (Sticky, Shape, Text, Frame) via Enter or F2
      if (store.selectedItem && !store.selectedItem.locked && (e.key === 'Enter' || e.key === 'F2')) {
        e.preventDefault();
        store.setEditingItemId(store.selectedItem.id);
        return;
      }

      // Delete selection
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (
          store.selection.nodeIds.length > 0 ||
          store.selection.itemIds.length > 0 ||
          store.selection.connectorId
        ) {
          e.preventDefault();
          const res = store.deleteSelection();
          if (res.blockedByLock && !res.deleted) {
            showToast('Unlock item before deleting');
          }
        }
        return;
      }

      // Single-letter tool shortcuts
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'v') setActiveTool('select');
        else if (k === 'h') setActiveTool('hand');
        else if (k === 't') setActiveTool('text');
        else if (k === 'n') setActiveTool('sticky');
        else if (k === 'm') setActiveTool('mindmap');
        else if (k === 's') setActiveTool('shape');
        else if (k === 'l') setActiveTool('connector');
        else if (k === 'p') setActiveTool('pen');
        else if (k === 'f') setActiveTool('frame');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [store, modal.type, showSearch, presentationMode, presentSlides.length, presentIdx, jumpToSlide, handleFitToContent]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#F2F2F2]">
      {/* Infinite Canvas */}
      <BoardCanvas
        store={store}
        activeTool={activeTool}
        setActiveTool={setActiveTool}
        stickyColor={stickyColor}
        shapeKind={shapeKind}
        penColor={penColor}
        penWidth={penWidth}
        scrollMode={scrollMode}
        presentationMode={presentationMode}
        onOpenNote={(mapId, nodeId) => setModal({ type: 'note', mapId, nodeId })}
        onOpenLink={(mapId, nodeId) => setModal({ type: 'link', mapId, nodeId })}
        containerRef={containerRef}
      />

      {!presentationMode && (
        <>
          <TopBars
            store={store}
            onOpenSearch={() => setShowSearch((v) => !v)}
            onOpenTemplates={() => setModal({ type: 'templates' })}
            onOpenExport={() => setModal({ type: 'export' })}
            onOpenBoards={() => setModal({ type: 'boards' })}
            onStartPresent={() => {
              store.clearSelection();
              setShowDrawer(false);
              setShowSearch(false);
              setPresentationMode(true);
              jumpToSlide(0);
            }}
            onToast={showToast}
          />

          <LeftToolbar
            activeTool={activeTool}
            setActiveTool={setActiveTool}
            stickyColor={stickyColor}
            setStickyColor={setStickyColor}
            shapeKind={shapeKind}
            setShapeKind={setShapeKind}
            penColor={penColor}
            setPenColor={setPenColor}
            penWidth={penWidth}
            setPenWidth={setPenWidth}
            canUndo={store.canUndo}
            canRedo={store.canRedo}
            onUndo={store.undo}
            onRedo={store.redo}
            onOpenTemplates={() => setModal({ type: 'templates' })}
            onClearStrokes={() => {
              store.clearStrokes();
              showToast('Cleared drawings');
            }}
            hasStrokes={Object.keys(store.board.strokes).length > 0}
          />

          <ContextToolbar
            store={store}
            onOpenLink={(mapId, nodeId) => setModal({ type: 'link', mapId, nodeId })}
            onOpenNote={(mapId, nodeId) => setModal({ type: 'note', mapId, nodeId })}
            onToast={showToast}
          />

          <BottomControls
            store={store}
            showDrawer={showDrawer}
            onToggleDrawer={() => {
              setDrawerTab('outline');
              setShowDrawer((v) => !v);
            }}
            showMinimap={showMinimap}
            onToggleMinimap={() => setShowMinimap((v) => !v)}
            scrollMode={scrollMode}
            setScrollMode={setScrollMode}
            onOpenShortcuts={() => setModal({ type: 'shortcuts' })}
            onFitToContent={handleFitToContent}
          />

          {showMinimap && <Minimap store={store} containerSize={containerSize} />}

          <SideDrawer
            store={store}
            open={showDrawer}
            initialTab={drawerTab}
            onClose={() => setShowDrawer(false)}
            onFocusNode={(mapId, nodeId) =>
              store.focusNode(mapId, nodeId, containerSize.w, containerSize.h, 0.9)
            }
            onFocusFrame={(frame) => store.focusRect(frame, containerSize.w, containerSize.h, 64)}
            onOpenTemplates={() => setModal({ type: 'templates' })}
          />

          <SearchPopover
            store={store}
            open={showSearch}
            onClose={() => setShowSearch(false)}
            onSelectNode={(mapId, nodeId) =>
              store.focusNode(mapId, nodeId, containerSize.w, containerSize.h, 1.0)
            }
            onSelectItem={(itemId) => {
              const it = store.board.items[itemId];
              if (!it) return;
              store.selectItem(itemId);
              store.focusRect(it, containerSize.w, containerSize.h, 120);
            }}
          />

          {/* Subtle active tool placement banner */}
          {TOOL_HINTS[activeTool] && (
            <div className="fixed top-[68px] left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-full bg-[#1F2329] text-white text-[12px] font-medium shadow-md pointer-events-none animate-pop-in">
              {TOOL_HINTS[activeTool]} · <span className="opacity-65">Esc to cancel</span>
            </div>
          )}
        </>
      )}

      {presentationMode && (
        <PresentationControls
          label={presentSlides[presentIdx]?.label ?? store.board.title}
          index={presentIdx}
          total={presentSlides.length}
          onPrev={() => jumpToSlide(Math.max(0, presentIdx - 1))}
          onNext={() => jumpToSlide(Math.min(presentSlides.length - 1, presentIdx + 1))}
          onExit={() => setPresentationMode(false)}
        />
      )}

      <Modals
        store={store}
        modal={modal}
        onClose={() => setModal({ type: null })}
        onToast={showToast}
        onAfterBoardChange={() => {
          // Handled cleanly via the activeBoardId effect using fitRef.current
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#1F2329] text-white text-[13px] font-medium shadow-lg pointer-events-none animate-pop-in">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
