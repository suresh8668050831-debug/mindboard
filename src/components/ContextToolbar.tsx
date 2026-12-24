import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeftRight,
  ArrowRight,
  ArrowDown,
  Bold,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  GitBranch,
  Italic,
  Link2,
  Lock,
  MoreHorizontal,
  Plus,
  Shuffle,
  Smile,
  StickyNote,
  Strikethrough,
  Trash2,
  Unlock,
  Wand2,
} from 'lucide-react';
import {
  MAP_THEME_META,
  MIRO_NODE_PALETTE,
  MIRO_SHAPE_FILLS,
  MIRO_STICKY_COLORS,
  MIRO_TEXT_COLORS,
  NODE_MARKER_EMOJIS,
} from '../constants/palette';
import type { BoardStore } from '../store/useBoardStore';
import type {
  LayoutDirection,
  LineStyle,
  MapThemeId,
  NodeShape,
  ShapeItem,
  StickyNote as StickyNoteType,
  TextItem,
} from '../types/board';
import { getConnectorEndpoints } from '../utils/connectors';
import { clamp } from '../utils/id';
import { getEffectiveFontSize, getEffectiveNodeShape } from '../utils/layout';

interface ContextToolbarProps {
  store: BoardStore;
  onOpenLink: (mapId: string, nodeId: string) => void;
  onOpenNote: (mapId: string, nodeId: string) => void;
  onToast: (msg: string) => void;
}

export const ContextToolbar: React.FC<ContextToolbarProps> = ({
  store,
  onOpenLink,
  onOpenNote,
  onToast,
}) => {
  const { selectedNode, selectedMap, selectedItem, selectedConnector, viewport } = store;
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const customColorHistoryRef = useRef(false);

  useEffect(() => {
    setOpenMenu(null);
    customColorHistoryRef.current = false;
  }, [selectedNode?.id, selectedItem?.id, selectedConnector?.id]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  if (store.editingNodeId || store.editingItemId) return null;

  // ==========================
  // Mind Map Node Context Toolbar (Miro-authentic layout!)
  // ==========================
  if (selectedNode && selectedMap) {
    const isRoot = selectedNode.id === selectedMap.rootId;
    const depth = store.getNodeDepth(selectedMap, selectedNode.id);
    const fontSize = getEffectiveFontSize(selectedNode, depth);
    const effectiveShape = getEffectiveNodeShape(selectedMap, selectedNode);

    const screenX = selectedNode.x * viewport.zoom + viewport.x;
    const screenY = (selectedNode.y - selectedNode.height / 2) * viewport.zoom + viewport.y;
    const vw = window.innerWidth;
    const halfPad = Math.min(290, vw / 2 - 12);
    const left = vw < 580 ? vw / 2 : clamp(screenX, halfPad, vw - halfPad);
    const top = screenY < 130 ? clamp((selectedNode.y + selectedNode.height / 2) * viewport.zoom + viewport.y + 18, 72, window.innerHeight - 90) : screenY - 58;

    const shapeBtnIcon = (sh: NodeShape) => {
      if (sh === 'pill') return <div className="w-4 h-2.5 rounded-full border-[1.8px] border-current" />;
      if (sh === 'rounded') return <div className="w-4 h-3 rounded-[4px] border-[1.8px] border-current" />;
      if (sh === 'rect') return <div className="w-4 h-3 rounded-[1px] border-[1.8px] border-current" />;
      return <span className="text-[11px] font-semibold">T</span>;
    };

    const toggleBtn = (active: boolean) =>
      `flex items-center justify-center w-8 h-8 rounded-lg transition-colors cursor-pointer ${
        active ? 'bg-[#E8ECFF] text-[#4262FF]' : 'text-[#1F2329] hover:bg-black/6'
      }`;

    return (
      <div
        ref={barRef}
        className="fixed z-40 -translate-x-1/2 flex flex-wrap sm:flex-nowrap items-center justify-center gap-0.5 h-auto sm:h-11 py-1 sm:py-0 px-1.5 rounded-xl ui-panel-lg animate-pop-in max-w-[calc(100vw-24px)]"
        style={{ left, top }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* 1. Node Shape selector */}
        <div className="relative">
          <button
            type="button"
            title="Node shape"
            onClick={() => setOpenMenu((m) => (m === 'shape' ? null : 'shape'))}
            className={toggleBtn(openMenu === 'shape')}
          >
            {shapeBtnIcon(effectiveShape)}
          </button>
          {openMenu === 'shape' && (
            <div className="absolute top-12 left-0 p-2 rounded-xl ui-panel-lg animate-pop-in w-48 flex flex-col gap-1">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#8C95A6] px-2 py-0.5">
                Map default shape
              </div>
              {([
                { id: 'pill', label: 'Pill' },
                { id: 'rounded', label: 'Rounded rect' },
                { id: 'rect', label: 'Rectangle' },
                { id: 'none', label: 'Text only (minimal)' },
              ] as { id: NodeShape; label: string }[]).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    store.updateMapSettings(selectedMap.id, { nodeShape: s.id });
                    setOpenMenu(null);
                  }}
                  className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] cursor-pointer ${
                    selectedMap.nodeShape === s.id
                      ? 'bg-[#E8ECFF] text-[#4262FF] font-medium'
                      : 'text-[#1F2329] hover:bg-[#F5F6F8]'
                  }`}
                >
                  <span className="w-5 flex justify-center">{shapeBtnIcon(s.id)}</span>
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 2. Layout, Line Style & Theme */}
        <div className="relative">
          <button
            type="button"
            title="Layout, lines & theme"
            onClick={() => setOpenMenu((m) => (m === 'layout' ? null : 'layout'))}
            className={toggleBtn(openMenu === 'layout')}
          >
            <GitBranch size={16} />
          </button>
          {openMenu === 'layout' && (
            <div className="absolute top-12 left-0 p-3 rounded-xl ui-panel-lg animate-pop-in w-64 space-y-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#8C95A6] mb-1.5">
                  Layout orientation
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    { id: 'bidirectional', label: 'Radial', icon: <ArrowLeftRight size={14} /> },
                    { id: 'right', label: 'Right', icon: <ArrowRight size={14} /> },
                    { id: 'vertical', label: 'Vertical', icon: <ArrowDown size={14} /> },
                  ] as { id: LayoutDirection; label: string; icon: React.ReactNode }[]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => store.updateMapSettings(selectedMap.id, { direction: opt.id })}
                      className={`flex flex-col items-center gap-1 py-2 px-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                        selectedMap.direction === opt.id
                          ? 'bg-[#E8ECFF] text-[#4262FF]'
                          : 'text-[#5A6270] hover:bg-[#F5F6F8]'
                      }`}
                    >
                      {opt.icon}
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#8C95A6] mb-1.5">
                  Line style
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {([
                    { id: 'curved', label: 'Curved' },
                    { id: 'angled', label: 'Angled elbow' },
                  ] as { id: LineStyle; label: string }[]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => store.updateMapSettings(selectedMap.id, { lineStyle: opt.id })}
                      className={`py-1.5 px-2 rounded-lg text-[12px] font-medium cursor-pointer transition-colors ${
                        selectedMap.lineStyle === opt.id
                          ? 'bg-[#E8ECFF] text-[#4262FF]'
                          : 'text-[#5A6270] hover:bg-[#F5F6F8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#8C95A6] mb-1.5">
                  Visual theme
                </div>
                <div className="flex flex-col gap-1">
                  {(Object.keys(MAP_THEME_META) as MapThemeId[]).map((tid) => {
                    const meta = MAP_THEME_META[tid];
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => store.updateMapSettings(selectedMap.id, { theme: tid })}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12px] cursor-pointer transition-colors ${
                          selectedMap.theme === tid
                            ? 'bg-[#E8ECFF] text-[#4262FF] font-medium'
                            : 'text-[#1F2329] hover:bg-[#F5F6F8]'
                        }`}
                      >
                        <span>{meta.label}</span>
                        <span className="flex -space-x-1">
                          {meta.swatch.map((sw, i) => (
                            <span
                              key={i}
                              className="w-3.5 h-3.5 rounded-full border border-white"
                              style={{ backgroundColor: sw }}
                            />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  store.randomizeMapColors(selectedMap.id);
                  onToast('Randomized branch colors');
                }}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-[#F5F6F8] hover:bg-[#E8ECFF] hover:text-[#4262FF] text-[12px] font-medium text-[#1F2329] cursor-pointer transition-colors"
              >
                <Shuffle size={13} />
                Randomize colors
              </button>
            </div>
          )}
        </div>

        <div className="h-5 w-px bg-[#E5E7EB] mx-0.5" />

        {/* 3. Auto-layout toggle pill (EXACT Miro UI pattern!) */}
        <button
          type="button"
          title={selectedMap.autoLayout ? 'Auto layout is ON (click to drag nodes freely)' : 'Auto layout is OFF (click to tidy nodes)'}
          onClick={() => store.updateMapSettings(selectedMap.id, { autoLayout: !selectedMap.autoLayout })}
          className="flex items-center gap-1.5 px-2 h-8 rounded-lg hover:bg-black/5 cursor-pointer"
        >
          <span
            className={`relative w-7 h-4 rounded-full transition-colors ${
              selectedMap.autoLayout ? 'bg-[#4262FF]' : 'bg-[#C4C9D4]'
            }`}
          >
            <span
              className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow-xs transition-all ${
                selectedMap.autoLayout ? 'left-3.5' : 'left-0.5'
              }`}
            />
          </span>
          <span className="text-[12px] font-medium text-[#1F2329]">Auto</span>
        </button>

        <div className="h-5 w-px bg-[#E5E7EB] mx-0.5" />

        {/* 4. Branch / Node Color swatch */}
        <div className="relative">
          <button
            type="button"
            title="Branch & node color"
            onClick={() => setOpenMenu((m) => (m === 'color' ? null : 'color'))}
            className="flex items-center justify-center w-8 h-8 rounded-lg hover:bg-black/6 cursor-pointer"
          >
            <span
              className="w-4.5 h-4.5 rounded-full border border-black/15 shadow-xs"
              style={{ backgroundColor: selectedNode.fillColor ?? selectedNode.color }}
            />
          </button>
          {openMenu === 'color' && (
            <div className="absolute top-12 left-1/2 -translate-x-1/2 p-3 rounded-xl ui-panel-lg animate-pop-in w-56">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#8C95A6] mb-2">
                {isRoot ? 'Root color' : 'Branch color'}
              </div>
              <div className="grid grid-cols-4 gap-2 mb-2.5">
                {MIRO_NODE_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      store.updateNode(
                        selectedMap.id,
                        selectedNode.id,
                        { color: c, fillColor: undefined, textColor: undefined },
                        !isRoot
                      );
                    }}
                    className={`w-9 h-7 rounded-md border transition-transform hover:scale-108 cursor-pointer ${
                      selectedNode.color === c ? 'ring-2 ring-[#4262FF] border-white' : 'border-black/12'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#ECEEF2]">
                <label className="text-[12px] text-[#5A6270] flex items-center gap-2 cursor-pointer">
                  <span>Custom</span>
                  <input
                    type="color"
                    value={selectedNode.color}
                    onClick={() => {
                      customColorHistoryRef.current = false;
                    }}
                    onChange={(e) => {
                      const shouldRecord = !customColorHistoryRef.current;
                      customColorHistoryRef.current = true;
                      store.updateNode(
                        selectedMap.id,
                        selectedNode.id,
                        { color: e.target.value, fillColor: undefined, textColor: undefined },
                        !isRoot,
                        shouldRecord
                      );
                    }}
                    className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => store.randomizeMapColors(selectedMap.id)}
                  className="text-[12px] font-medium text-[#4262FF] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Shuffle size={12} />
                  Randomize
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="h-5 w-px bg-[#E5E7EB] mx-0.5" />

        {/* 5. Font size stepper */}
        <div className="flex items-center h-8 px-1 gap-0.5">
          <span className="text-[12px] font-medium tabular-nums w-6 text-center text-[#1F2329]">
            {fontSize}
          </span>
          <div className="flex flex-col">
            <button
              type="button"
              title="Increase font size"
              onClick={() => store.updateSelectedNodes({ fontSize: clamp(fontSize + 2, 10, 42) })}
              className="leading-none text-[#5A6270] hover:text-[#1F2329] cursor-pointer"
            >
              <ChevronUp size={12} />
            </button>
            <button
              type="button"
              title="Decrease font size"
              onClick={() => store.updateSelectedNodes({ fontSize: clamp(fontSize - 2, 10, 42) })}
              className="leading-none text-[#5A6270] hover:text-[#1F2329] cursor-pointer"
            >
              <ChevronDown size={12} />
            </button>
          </div>
        </div>

        <div className="h-5 w-px bg-[#E5E7EB] mx-0.5" />

        {/* 6. Text style toggles */}
        <button
          type="button"
          title="Bold"
          onClick={() => store.updateSelectedNodes({ bold: !selectedNode.bold })}
          className={toggleBtn(Boolean(selectedNode.bold))}
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          title="Italic"
          onClick={() => store.updateSelectedNodes({ italic: !selectedNode.italic })}
          className={toggleBtn(Boolean(selectedNode.italic))}
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          title="Strikethrough"
          onClick={() => store.updateSelectedNodes({ strikethrough: !selectedNode.strikethrough })}
          className={toggleBtn(Boolean(selectedNode.strikethrough))}
        >
          <Strikethrough size={15} />
        </button>

        {/* Link */}
        <button
          type="button"
          title="Attach link"
          onClick={() => onOpenLink(selectedMap.id, selectedNode.id)}
          className={toggleBtn(Boolean(selectedNode.link))}
        >
          <Link2 size={15} />
        </button>

        {/* Text color */}
        <div className="relative">
          <button
            type="button"
            title="Text color"
            onClick={() => setOpenMenu((m) => (m === 'textcolor' ? null : 'textcolor'))}
            className="flex flex-col items-center justify-center w-8 h-8 rounded-lg hover:bg-black/6 cursor-pointer"
          >
            <span className="text-[13px] font-semibold leading-none text-[#1F2329]">A</span>
            <span
              className="w-3.5 h-[2.5px] rounded-full mt-0.5"
              style={{ backgroundColor: selectedNode.textColor ?? '#1F2329' }}
            />
          </button>
          {openMenu === 'textcolor' && (
            <div className="absolute top-12 left-1/2 -translate-x-1/2 p-2.5 rounded-xl ui-panel-lg animate-pop-in w-44">
              <div className="grid grid-cols-4 gap-2">
                {MIRO_TEXT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      store.updateSelectedNodes({ textColor: c });
                      setOpenMenu(null);
                    }}
                    className="w-7 h-7 rounded-full border border-black/15 hover:scale-110 transition-transform cursor-pointer"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  store.updateSelectedNodes({ textColor: undefined });
                  setOpenMenu(null);
                }}
                className="w-full mt-2 py-1 text-[11px] font-medium text-[#5A6270] hover:bg-[#F5F6F8] rounded cursor-pointer"
              >
                Reset to auto contrast
              </button>
            </div>
          )}
        </div>

        {/* Emoji marker */}
        <div className="relative">
          <button
            type="button"
            title="Add marker emoji"
            onClick={() => setOpenMenu((m) => (m === 'emoji' ? null : 'emoji'))}
            className={toggleBtn(Boolean(selectedNode.emoji))}
          >
            <Smile size={15} />
          </button>
          {openMenu === 'emoji' && (
            <div className="absolute top-12 left-1/2 -translate-x-1/2 p-2 rounded-xl ui-panel-lg animate-pop-in w-48">
              <div className="grid grid-cols-4 gap-1">
                {NODE_MARKER_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      store.updateSelectedNodes({ emoji: selectedNode.emoji === em ? undefined : em });
                      setOpenMenu(null);
                    }}
                    className={`h-8 rounded-lg flex items-center justify-center text-base hover:bg-[#F5F6F8] cursor-pointer ${
                      selectedNode.emoji === em ? 'bg-[#E8ECFF]' : ''
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
              {selectedNode.emoji && (
                <button
                  type="button"
                  onClick={() => {
                    store.updateSelectedNodes({ emoji: undefined });
                    setOpenMenu(null);
                  }}
                  className="w-full mt-1.5 py-1 text-[11px] font-medium text-[#D93025] hover:bg-[#FFF1F2] rounded cursor-pointer"
                >
                  Remove emoji
                </button>
              )}
            </div>
          )}
        </div>

        {/* Note */}
        <button
          type="button"
          title="Node note"
          onClick={() => onOpenNote(selectedMap.id, selectedNode.id)}
          className={toggleBtn(Boolean(selectedNode.note))}
        >
          <FileText size={15} />
        </button>

        <div className="h-5 w-px bg-[#E5E7EB] mx-0.5" />

        {/* Lock */}
        <button
          type="button"
          title={selectedNode.locked ? 'Unlock node' : 'Lock node'}
          onClick={() => store.updateSelectedNodes({ locked: !selectedNode.locked })}
          className={toggleBtn(Boolean(selectedNode.locked))}
        >
          {selectedNode.locked ? <Lock size={15} /> : <Unlock size={15} />}
        </button>

        {/* More actions */}
        <div className="relative">
          <button
            type="button"
            title="More actions"
            onClick={() => setOpenMenu((m) => (m === 'more' ? null : 'more'))}
            className={toggleBtn(openMenu === 'more')}
          >
            <MoreHorizontal size={16} />
          </button>
          {openMenu === 'more' && (
            <div className="absolute top-12 right-0 py-1.5 rounded-xl ui-panel-lg animate-pop-in w-52 text-[13px]">
              <button
                type="button"
                onClick={() => {
                  store.addChildNode(selectedMap.id, selectedNode.id);
                  setOpenMenu(null);
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-[#F5F6F8] cursor-pointer"
              >
                <span className="flex items-center gap-2"><Plus size={14} /> Add child</span>
                <kbd className="text-[10px] text-[#8C95A6] font-mono">Tab</kbd>
              </button>
              {!isRoot && (
                <button
                  type="button"
                  onClick={() => {
                    store.addSiblingNode(selectedMap.id, selectedNode.id);
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-[#F5F6F8] cursor-pointer"
                >
                  <span className="flex items-center gap-2"><Plus size={14} /> Add sibling</span>
                  <kbd className="text-[10px] text-[#8C95A6] font-mono">Enter</kbd>
                </button>
              )}
              {selectedNode.parentId === selectedMap.rootId && selectedMap.direction === 'bidirectional' && (
                <button
                  type="button"
                  onClick={() => {
                    const currSide = store.layouts[selectedMap.id]?.nodeSides[selectedNode.id];
                    store.flipNodeSide(selectedMap.id, selectedNode.id, currSide === 'left' ? 'right' : 'left');
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#F5F6F8] cursor-pointer"
                >
                  <ArrowLeftRight size={14} /> Move to opposite side
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  store.relayoutMap(selectedMap.id);
                  setOpenMenu(null);
                  onToast('Tidied mind map layout');
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#F5F6F8] cursor-pointer"
              >
                <Wand2 size={14} /> Layout nodes
              </button>
              <button
                type="button"
                onClick={() => {
                  store.duplicateSelection();
                  setOpenMenu(null);
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-[#F5F6F8] cursor-pointer"
              >
                <span className="flex items-center gap-2"><Copy size={14} /> Duplicate</span>
                <kbd className="text-[10px] text-[#8C95A6] font-mono">Ctrl+D</kbd>
              </button>
              <button
                type="button"
                onClick={() => {
                  store.convertNodeToSticky(selectedMap.id, selectedNode.id);
                  setOpenMenu(null);
                  onToast('Created sticky note from node');
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#F5F6F8] cursor-pointer"
              >
                <StickyNote size={14} /> Copy as sticky note
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(selectedNode.text);
                  setOpenMenu(null);
                  onToast('Copied node text');
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#F5F6F8] cursor-pointer"
              >
                <Copy size={14} />
                Copy text
              </button>
              <div className="my-1 h-px bg-[#ECEEF2]" />
              <button
                type="button"
                onClick={() => {
                  const res = store.deleteSelection();
                  setOpenMenu(null);
                  if (res.blockedByLock && !res.deleted) {
                    onToast('Unlock node before deleting');
                  }
                }}
                className={`w-full flex items-center justify-between px-3 py-1.5 cursor-pointer ${
                  selectedNode.locked
                    ? 'text-[#8C95A6] hover:bg-[#F5F6F8]'
                    : 'hover:bg-[#FFF1F2] text-[#D93025]'
                }`}
              >
                <span className="flex items-center gap-2"><Trash2 size={14} /> {selectedNode.locked ? 'Delete (locked)' : 'Delete'}</span>
                <kbd className="text-[10px] font-mono opacity-75">Del</kbd>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==========================
  // Canvas Item Context Toolbars (Sticky, Shape, Text, Frame)
  // ==========================
  if (selectedItem) {
    const cx = (selectedItem.x + selectedItem.width / 2) * viewport.zoom + viewport.x;
    const vw = window.innerWidth;
    const top = clamp(selectedItem.y * viewport.zoom + viewport.y - 58, 70, window.innerHeight - 90);
    const left = vw < 420 ? vw / 2 : clamp(cx, 200, vw - 200);

    if (selectedItem.kind === 'sticky') {
      const s = selectedItem as StickyNoteType;
      return (
        <div
          ref={barRef}
          className="fixed z-40 -translate-x-1/2 flex items-center gap-1 h-11 px-2 rounded-xl ui-panel-lg animate-pop-in max-w-[calc(100vw-24px)] overflow-x-auto"
          style={{ left, top }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {MIRO_STICKY_COLORS.slice(0, 6).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => store.updateItem(s.id, { color: c })}
              className={`w-6 h-6 rounded-md border cursor-pointer hover:scale-110 transition-transform ${
                s.color === c ? 'ring-2 ring-[#4262FF] border-white' : 'border-black/15'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
          <div className="h-5 w-px bg-[#E5E7EB] mx-1" />
          <button
            type="button"
            onClick={() => store.updateItem(s.id, { bold: !s.bold })}
            className={`w-7 h-7 rounded-md flex items-center justify-center cursor-pointer ${s.bold ? 'bg-[#E8ECFF] text-[#4262FF]' : 'hover:bg-black/6'}`}
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            onClick={() => store.updateItem(s.id, { fontSize: clamp(s.fontSize - 2, 10, 36) })}
            className="w-6 h-7 rounded-md hover:bg-black/6 text-xs font-bold cursor-pointer"
          >
            −
          </button>
          <span className="text-xs font-medium tabular-nums w-5 text-center">{s.fontSize}</span>
          <button
            type="button"
            onClick={() => store.updateItem(s.id, { fontSize: clamp(s.fontSize + 2, 10, 36) })}
            className="w-6 h-7 rounded-md hover:bg-black/6 text-xs font-bold cursor-pointer"
          >
            +
          </button>
          <div className="h-5 w-px bg-[#E5E7EB] mx-1" />
          <button
            type="button"
            onClick={() => store.duplicateSelection()}
            className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/6 cursor-pointer"
            title="Duplicate"
          >
            <Copy size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              const res = store.deleteSelection();
              if (res.blockedByLock && !res.deleted) onToast('Unlock sticky note before deleting');
            }}
            className={`w-7 h-7 rounded-md flex items-center justify-center cursor-pointer ${s.locked ? 'text-[#8C95A6] hover:bg-black/6' : 'text-[#D93025] hover:bg-[#FFF1F2]'}`}
            title={s.locked ? 'Unlock to delete' : 'Delete'}
          >
            <Trash2 size={14} />
          </button>
        </div>
      );
    }

    if (selectedItem.kind === 'shape') {
      const sh = selectedItem as ShapeItem;
      return (
        <div
          ref={barRef}
          className="fixed z-40 -translate-x-1/2 flex items-center gap-1 h-11 px-2 rounded-xl ui-panel-lg animate-pop-in max-w-[calc(100vw-24px)] overflow-x-auto"
          style={{ left, top }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {MIRO_SHAPE_FILLS.slice(0, 7).map((c) => (
            <button
              key={c}
              type="button"
              title={c === 'transparent' ? 'No fill' : c}
              onClick={() => store.updateItem(sh.id, { fillColor: c })}
              className={`w-6 h-6 rounded-full border cursor-pointer hover:scale-110 transition-transform ${
                sh.fillColor === c ? 'ring-2 ring-[#4262FF]' : 'border-black/15'
              }`}
              style={{
                backgroundColor: c === 'transparent' ? '#fff' : c,
                backgroundImage:
                  c === 'transparent'
                    ? 'linear-gradient(to top right, transparent 44%, #E03131 45%, #E03131 55%, transparent 56%)'
                    : undefined,
              }}
            />
          ))}
          <div className="h-5 w-px bg-[#E5E7EB] mx-1" />
          <button
            type="button"
            onClick={() => store.duplicateSelection()}
            className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/6 cursor-pointer"
          >
            <Copy size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              const res = store.deleteSelection();
              if (res.blockedByLock && !res.deleted) onToast('Unlock shape before deleting');
            }}
            className={`w-7 h-7 rounded-md flex items-center justify-center cursor-pointer ${
              sh.locked ? 'text-[#8C95A6] hover:bg-black/6' : 'text-[#D93025] hover:bg-[#FFF1F2]'
            }`}
            title={sh.locked ? 'Unlock to delete' : 'Delete'}
          >
            <Trash2 size={14} />
          </button>
        </div>
      );
    }

    if (selectedItem.kind === 'text') {
      const t = selectedItem as TextItem;
      return (
        <div
          ref={barRef}
          className="fixed z-40 -translate-x-1/2 flex items-center gap-1 h-11 px-2 rounded-xl ui-panel-lg animate-pop-in max-w-[calc(100vw-24px)] overflow-x-auto"
          style={{ left, top }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => store.updateItem(t.id, { fontSize: clamp(t.fontSize - 2, 10, 64) })}
            className="w-6 h-7 rounded hover:bg-black/6 font-bold text-xs cursor-pointer"
          >
            −
          </button>
          <span className="text-xs font-medium w-5 text-center tabular-nums">{t.fontSize}</span>
          <button
            type="button"
            onClick={() => store.updateItem(t.id, { fontSize: clamp(t.fontSize + 2, 10, 64) })}
            className="w-6 h-7 rounded hover:bg-black/6 font-bold text-xs cursor-pointer"
          >
            +
          </button>
          <div className="h-5 w-px bg-[#E5E7EB] mx-0.5" />
          <button
            type="button"
            onClick={() => store.updateItem(t.id, { bold: !t.bold })}
            className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer ${t.bold ? 'bg-[#E8ECFF] text-[#4262FF]' : 'hover:bg-black/6'}`}
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            onClick={() => store.updateItem(t.id, { italic: !t.italic })}
            className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer ${t.italic ? 'bg-[#E8ECFF] text-[#4262FF]' : 'hover:bg-black/6'}`}
          >
            <Italic size={14} />
          </button>
          <div className="h-5 w-px bg-[#E5E7EB] mx-0.5" />
          {(['left', 'center', 'right'] as const).map((al) => (
            <button
              key={al}
              type="button"
              onClick={() => store.updateItem(t.id, { align: al })}
              className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer ${t.align === al ? 'bg-[#E8ECFF] text-[#4262FF]' : 'hover:bg-black/6'}`}
            >
              {al === 'left' ? <AlignLeft size={14} /> : al === 'center' ? <AlignCenter size={14} /> : <AlignRight size={14} />}
            </button>
          ))}
          <div className="h-5 w-px bg-[#E5E7EB] mx-0.5" />
          <button
            type="button"
            onClick={() => {
              const res = store.deleteSelection();
              if (res.blockedByLock && !res.deleted) onToast('Unlock text before deleting');
            }}
            className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer ${
              t.locked ? 'text-[#8C95A6] hover:bg-black/6' : 'text-[#D93025] hover:bg-[#FFF1F2]'
            }`}
            title={t.locked ? 'Unlock to delete' : 'Delete'}
          >
            <Trash2 size={14} />
          </button>
        </div>
      );
    }

    // Frame toolbar
    return (
      <div
        ref={barRef}
        className="fixed z-40 -translate-x-1/2 flex items-center gap-1 h-10 px-2 rounded-xl ui-panel-lg animate-pop-in"
        style={{ left, top }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <span className="text-xs font-medium text-[#5A6270] px-1">Frame</span>
        <button
          type="button"
          onClick={() => store.updateItem(selectedItem.id, { locked: !selectedItem.locked })}
          className="w-7 h-7 rounded flex items-center justify-center hover:bg-black/6 cursor-pointer"
        >
          {selectedItem.locked ? <Lock size={14} /> : <Unlock size={14} />}
        </button>
        <button
          type="button"
          onClick={() => {
            const res = store.deleteSelection();
            if (res.blockedByLock && !res.deleted) onToast('Unlock frame before deleting');
          }}
          className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer ${
            selectedItem.locked ? 'text-[#8C95A6] hover:bg-black/6' : 'text-[#D93025] hover:bg-[#FFF1F2]'
          }`}
          title={selectedItem.locked ? 'Unlock to delete' : 'Delete frame'}
        >
          <Trash2 size={14} />
        </button>
      </div>
    );
  }

  // Connector toolbar
  if (selectedConnector) {
    const { from, to } = getConnectorEndpoints(selectedConnector, store.board.items);
    const mx = ((from.x + to.x) / 2) * viewport.zoom + viewport.x;
    const my = ((from.y + to.y) / 2) * viewport.zoom + viewport.y;
    const vw = window.innerWidth;
    const left = vw < 420 ? vw / 2 : clamp(mx, 180, vw - 180);
    return (
      <div
        ref={barRef}
        className="fixed z-40 -translate-x-1/2 flex items-center gap-1 h-10 px-2 rounded-xl ui-panel-lg animate-pop-in max-w-[calc(100vw-24px)] overflow-x-auto"
        style={{ left, top: clamp(my - 52, 70, window.innerHeight - 90) }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {(['curved', 'straight', 'angled'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => store.updateConnector(selectedConnector.id, { style: st })}
            className={`px-2 py-1 rounded text-[12px] font-medium capitalize cursor-pointer ${
              selectedConnector.style === st ? 'bg-[#E8ECFF] text-[#4262FF]' : 'hover:bg-black/6'
            }`}
          >
            {st}
          </button>
        ))}
        <button
          type="button"
          onClick={() => store.updateConnector(selectedConnector.id, { dashed: !selectedConnector.dashed })}
          className={`px-2 py-1 rounded text-[12px] font-medium cursor-pointer ${
            selectedConnector.dashed ? 'bg-[#E8ECFF] text-[#4262FF]' : 'hover:bg-black/6'
          }`}
        >
          Dashed
        </button>
        <button
          type="button"
          onClick={() => store.updateConnector(selectedConnector.id, { arrowEnd: !selectedConnector.arrowEnd })}
          className={`px-2 py-1 rounded text-[12px] font-medium cursor-pointer ${
            selectedConnector.arrowEnd ? 'bg-[#E8ECFF] text-[#4262FF]' : 'hover:bg-black/6'
          }`}
        >
          Arrow
        </button>
        <div className="h-5 w-px bg-[#E5E7EB] mx-0.5" />
        <button
          type="button"
          onClick={() => store.deleteSelection()}
          className="w-7 h-7 rounded flex items-center justify-center text-[#D93025] hover:bg-[#FFF1F2] cursor-pointer"
          title="Delete connector"
        >
          <Trash2 size={14} />
        </button>
      </div>
    );
  }

  return null;
};
