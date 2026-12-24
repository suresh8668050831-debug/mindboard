import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Frame,
  ListTree,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { BoardStore } from '../store/useBoardStore';
import type { FrameItem, MindMap } from '../types/board';

interface SideDrawerProps {
  store: BoardStore;
  open: boolean;
  initialTab?: 'outline' | 'frames' | 'boards';
  onClose: () => void;
  onFocusNode: (mapId: string, nodeId: string) => void;
  onFocusFrame: (frame: FrameItem) => void;
  onOpenTemplates: () => void;
}

export const SideDrawer: React.FC<SideDrawerProps> = ({
  store,
  open,
  initialTab = 'outline',
  onClose,
  onFocusNode,
  onFocusFrame,
  onOpenTemplates,
}) => {
  const [tab, setTab] = useState<'outline' | 'frames' | 'boards'>(initialTab);
  const { board, boards, activeBoardId, selection } = store;

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  const frames = Object.values(board.items).filter((i): i is FrameItem => i.kind === 'frame');
  const maps = Object.values(board.mindMaps);

  const renderTree = (map: MindMap, nodeId: string, depth: number) => {
    const node = map.nodes[nodeId];
    if (!node) return null;
    const isSel = selection.nodeIds.includes(nodeId);
    const hasKids = node.childIds.length > 0;

    return (
      <div key={nodeId}>
        <div
          className={`group flex items-center gap-1 py-1.5 pr-2 rounded-lg text-[13px] cursor-pointer transition-colors ${
            isSel ? 'bg-[#E8ECFF] text-[#4262FF] font-medium' : 'text-[#1F2329] hover:bg-[#F5F6F8]'
          }`}
          style={{ paddingLeft: 8 + depth * 14 }}
          onClick={() => onFocusNode(map.id, node.id)}
        >
          {hasKids ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                store.toggleCollapseNode(map.id, node.id);
              }}
              className="p-0.5 rounded hover:bg-black/10 text-[#5A6270] cursor-pointer shrink-0"
            >
              {node.collapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
            </button>
          ) : (
            <span className="w-4 shrink-0" />
          )}
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10"
            style={{ backgroundColor: node.color }}
          />
          <span className="truncate flex-1">
            {node.emoji ? `${node.emoji} ` : ''}
            {node.text || 'Untitled'}
          </span>
          <button
            type="button"
            title="Add child"
            onClick={(e) => {
              e.stopPropagation();
              store.addChildNode(map.id, node.id);
            }}
            className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-[#4262FF] hover:text-white text-[#5A6270] cursor-pointer"
          >
            <Plus size={12} />
          </button>
        </div>
        {!node.collapsed && node.childIds.map((cid) => renderTree(map, cid, depth + 1))}
      </div>
    );
  };

  return (
    <aside
      className="fixed left-16 bottom-3 top-[68px] w-72 z-30 rounded-2xl ui-panel-lg flex flex-col overflow-hidden animate-pop-in"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Header tabs */}
      <div className="flex items-center justify-between px-3 pt-3 pb-2 border-b border-[#ECEEF2]">
        <div className="flex items-center gap-1">
          {([
            { id: 'outline', label: 'Outline' },
            { id: 'frames', label: `Frames${frames.length ? ` (${frames.length})` : ''}` },
            { id: 'boards', label: `Boards` },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                tab === t.id ? 'bg-[#E8ECFF] text-[#4262FF]' : 'text-[#5A6270] hover:bg-[#F5F6F8]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-[#8C95A6] hover:bg-black/6 hover:text-[#1F2329] cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto thin-scroll p-2.5">
        {tab === 'outline' && (
          <div className="space-y-3">
            {maps.length === 0 ? (
              <div className="text-center py-8 px-4 text-[13px] text-[#8C95A6]">
                <ListTree size={28} className="mx-auto mb-2 opacity-40" />
                No mind maps on this board yet. Select the Mind Map tool (M) and click the canvas.
              </div>
            ) : (
              maps.map((map) => (
                <div key={map.id} className="space-y-0.5">
                  {renderTree(map, map.rootId, 0)}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'frames' && (
          <div className="space-y-2">
            {frames.length === 0 ? (
              <div className="text-center py-8 px-4 text-[13px] text-[#8C95A6]">
                <Frame size={28} className="mx-auto mb-2 opacity-40" />
                No frames yet. Frames help organize regions and step through Presentation mode.
              </div>
            ) : (
              frames.map((f, idx) => (
                <div
                  key={f.id}
                  onClick={() => onFocusFrame(f)}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl border border-[#ECEEF2] hover:border-[#4262FF] hover:bg-[#F7F9FF] cursor-pointer transition-colors"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#F2F4F8] flex items-center justify-center text-[11px] font-bold text-[#5A6270]">
                    {idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-medium text-[#1F2329] truncate">{f.title}</div>
                    <div className="text-[11px] text-[#8C95A6]">
                      {Math.round(f.width)} × {Math.round(f.height)}
                    </div>
                  </div>
                </div>
              ))
            )}
            <button
              type="button"
              onClick={() => store.addFrame(-360, -220, 720, 440)}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl border border-dashed border-[#C4C9D4] text-[12px] font-medium text-[#5A6270] hover:border-[#4262FF] hover:text-[#4262FF] cursor-pointer transition-colors"
            >
              <Plus size={14} /> Add frame at center
            </button>
          </div>
        )}

        {tab === 'boards' && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={onOpenTemplates}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#4262FF] hover:bg-[#3352EB] text-white text-[13px] font-medium cursor-pointer transition-colors"
            >
              <Plus size={15} /> New board
            </button>

            <div className="space-y-1.5 pt-1">
              {boards.map((b) => {
                const isActive = b.id === activeBoardId;
                const nodeCount = Object.values(b.mindMaps).reduce(
                  (acc, m) => acc + Object.keys(m.nodes).length,
                  0
                );
                return (
                  <div
                    key={b.id}
                    onClick={() => store.switchBoard(b.id)}
                    className={`group flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                      isActive
                        ? 'border-[#4262FF] bg-[#F2F5FF]'
                        : 'border-[#ECEEF2] hover:bg-[#F5F6F8]'
                    }`}
                  >
                    <span className="text-lg shrink-0">{b.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-medium text-[#1F2329] truncate">{b.title}</div>
                      <div className="text-[11px] text-[#8C95A6]">
                        {nodeCount} nodes · {new Date(b.updatedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5">
                      <button
                        type="button"
                        title="Duplicate"
                        onClick={(e) => {
                          e.stopPropagation();
                          store.duplicateBoard(b.id);
                        }}
                        className="p-1 rounded hover:bg-black/10 text-[#5A6270] cursor-pointer"
                      >
                        <Copy size={12} />
                      </button>
                      <button
                        type="button"
                        title="Delete"
                        onClick={(e) => {
                          e.stopPropagation();
                          store.deleteBoard(b.id);
                        }}
                        className="p-1 rounded hover:bg-[#FFF1F2] text-[#D93025] cursor-pointer"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
