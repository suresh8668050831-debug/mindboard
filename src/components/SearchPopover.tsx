import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search, StickyNote, X } from 'lucide-react';
import type { BoardStore } from '../store/useBoardStore';

interface SearchPopoverProps {
  store: BoardStore;
  open: boolean;
  onClose: () => void;
  onSelectNode: (mapId: string, nodeId: string) => void;
  onSelectItem: (itemId: string) => void;
}

export const SearchPopover: React.FC<SearchPopoverProps> = ({
  store,
  open,
  onClose,
  onSelectNode,
  onSelectItem,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const hits: Array<
      | { kind: 'node'; mapId: string; nodeId: string; label: string; color: string; sub: string }
      | { kind: 'item'; itemId: string; label: string; sub: string }
    > = [];

    for (const map of Object.values(store.board.mindMaps)) {
      for (const n of Object.values(map.nodes)) {
        if (!q || n.text.toLowerCase().includes(q) || (n.note ?? '').toLowerCase().includes(q)) {
          hits.push({
            kind: 'node',
            mapId: map.id,
            nodeId: n.id,
            label: n.text || 'Untitled',
            color: n.color,
            sub: map.title,
          });
        }
      }
    }

    for (const it of Object.values(store.board.items)) {
      const label = it.kind === 'frame' ? it.title : it.text;
      if (!q || label.toLowerCase().includes(q)) {
        hits.push({
          kind: 'item',
          itemId: it.id,
          label: label || it.kind,
          sub: it.kind,
        });
      }
    }

    return hits.slice(0, 24);
  }, [query, store.board]);

  if (!open) return null;

  const choose = (hit: (typeof results)[number]) => {
    if (hit.kind === 'node') onSelectNode(hit.mapId, hit.nodeId);
    else onSelectItem(hit.itemId);
    onClose();
  };

  return (
    <div
      className="fixed top-[68px] left-3 z-50 w-80 rounded-2xl ui-panel-lg overflow-hidden animate-pop-in"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-[#ECEEF2]">
        <Search size={15} className="text-[#8C95A6] shrink-0" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIdx(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIdx((i) => Math.min(results.length - 1, i + 1));
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIdx((i) => Math.max(0, i - 1));
            }
            if (e.key === 'Enter' && results[activeIdx]) {
              choose(results[activeIdx]);
            }
          }}
          placeholder="Search nodes, notes, stickies…"
          className="flex-1 text-[13px] outline-none bg-transparent text-[#1F2329] placeholder:text-[#9CA3AF]"
        />
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 rounded hover:bg-black/6 text-[#8C95A6] cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>

      <div className="max-h-72 overflow-y-auto thin-scroll p-1.5">
        {results.length === 0 ? (
          <div className="py-6 text-center text-[13px] text-[#8C95A6]">No matches found</div>
        ) : (
          results.map((hit, i) => (
            <button
              key={hit.kind === 'node' ? hit.nodeId : hit.itemId}
              type="button"
              onClick={() => choose(hit)}
              onMouseEnter={() => setActiveIdx(i)}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left cursor-pointer transition-colors ${
                i === activeIdx ? 'bg-[#E8ECFF]' : 'hover:bg-[#F5F6F8]'
              }`}
            >
              {hit.kind === 'node' ? (
                <span
                  className="w-3 h-3 rounded-full shrink-0 border border-black/10"
                  style={{ backgroundColor: hit.color }}
                />
              ) : (
                <StickyNote size={13} className="text-[#8C95A6] shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-medium text-[#1F2329] truncate">{hit.label}</div>
                <div className="text-[11px] text-[#8C95A6] truncate capitalize">{hit.sub}</div>
              </div>
              {i === activeIdx && <CornerDownLeft size={12} className="text-[#4262FF] shrink-0" />}
            </button>
          ))
        )}
      </div>
    </div>
  );
};
