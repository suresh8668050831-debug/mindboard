import React, { useEffect, useRef, useState } from 'react';
import {
  Circle,
  Diamond,
  Frame,
  Hand,
  MousePointer2,
  MoveUpRight,
  Network,
  Pencil,
  Plus,
  Redo2,
  Shapes,
  Square,
  StickyNote,
  Type,
  Undo2,
} from 'lucide-react';
import { MIRO_PEN_COLORS, MIRO_STICKY_COLORS } from '../constants/palette';
import type { ShapeKind, ToolType } from '../types/board';

interface LeftToolbarProps {
  activeTool: ToolType;
  setActiveTool: (t: ToolType) => void;
  stickyColor: string;
  setStickyColor: (c: string) => void;
  shapeKind: ShapeKind;
  setShapeKind: (k: ShapeKind) => void;
  penColor: string;
  setPenColor: (c: string) => void;
  penWidth: number;
  setPenWidth: (w: number) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onOpenTemplates: () => void;
  onClearStrokes: () => void;
  hasStrokes: boolean;
}

export const LeftToolbar: React.FC<LeftToolbarProps> = ({
  activeTool,
  setActiveTool,
  stickyColor,
  setStickyColor,
  shapeKind,
  setShapeKind,
  penColor,
  setPenColor,
  penWidth,
  setPenWidth,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onOpenTemplates,
  onClearStrokes,
  hasStrokes,
}) => {
  const [flyout, setFlyout] = useState<'sticky' | 'shape' | 'pen' | null>(null);
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (railRef.current && !railRef.current.contains(e.target as Node)) setFlyout(null);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const btnCls = (active: boolean) =>
    `relative flex items-center justify-center w-9 h-9 rounded-lg transition-colors cursor-pointer ${
      active
        ? 'bg-[#E8ECFF] text-[#4262FF]'
        : 'text-[#1F2329] hover:bg-black/6'
    }`;

  const shapes: { id: ShapeKind; label: string; icon: React.ReactNode }[] = [
    { id: 'rect', label: 'Rectangle', icon: <Square size={17} /> },
    { id: 'rounded', label: 'Rounded', icon: <div className="w-4 h-3.5 border-2 border-current rounded-md" /> },
    { id: 'ellipse', label: 'Ellipse', icon: <Circle size={17} /> },
    { id: 'diamond', label: 'Diamond', icon: <Diamond size={17} /> },
  ];

  return (
    <div
      ref={railRef}
      className="fixed left-3 top-1/2 -translate-y-1/2 z-40 flex flex-col items-center gap-2.5"
    >
      {/* Main Vertical Creation Rail (Miro-authentic) */}
      <aside className="flex flex-col items-center gap-1 p-1.5 rounded-xl ui-panel">
        <button
          type="button"
          title="Select (V)"
          onClick={() => {
            setActiveTool('select');
            setFlyout(null);
          }}
          className={btnCls(activeTool === 'select')}
        >
          <MousePointer2 size={18} />
        </button>

        <button
          type="button"
          title="Pan / Hand tool (H or hold Space)"
          onClick={() => {
            setActiveTool('hand');
            setFlyout(null);
          }}
          className={btnCls(activeTool === 'hand')}
        >
          <Hand size={18} />
        </button>

        <button
          type="button"
          title="Text (T)"
          onClick={() => {
            setActiveTool('text');
            setFlyout(null);
          }}
          className={btnCls(activeTool === 'text')}
        >
          <Type size={18} />
        </button>

        {/* Sticky Note with color picker flyout */}
        <div className="relative">
          <button
            type="button"
            title="Sticky note (N)"
            onClick={() => {
              setActiveTool('sticky');
              setFlyout((f) => (f === 'sticky' ? null : 'sticky'));
            }}
            className={btnCls(activeTool === 'sticky')}
          >
            <StickyNote size={18} />
            <span
              className="absolute bottom-1 right-1 w-2 h-2 rounded-full border border-white shadow-xs"
              style={{ backgroundColor: stickyColor }}
            />
          </button>

          {flyout === 'sticky' && (
            <div className="absolute left-12 top-0 p-2.5 rounded-xl ui-panel-lg animate-pop-in w-44">
              <div className="text-[11px] font-semibold text-[#8C95A6] uppercase tracking-wide mb-2">
                Click canvas to place
              </div>
              <div className="grid grid-cols-4 gap-2">
                {MIRO_STICKY_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setStickyColor(c);
                      setActiveTool('sticky');
                    }}
                    className={`w-8 h-8 rounded-md shadow-xs border transition-transform hover:scale-110 cursor-pointer ${
                      stickyColor === c ? 'ring-2 ring-[#4262FF] border-white' : 'border-black/10'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Mind Map Tool — our hero tool */}
        <button
          type="button"
          title="New Mind Map (M) — click canvas to place"
          onClick={() => {
            setActiveTool('mindmap');
            setFlyout(null);
          }}
          className={btnCls(activeTool === 'mindmap')}
        >
          <Network size={18} />
        </button>

        {/* Shapes with flyout */}
        <div className="relative">
          <button
            type="button"
            title="Shapes (S)"
            onClick={() => {
              setActiveTool('shape');
              setFlyout((f) => (f === 'shape' ? null : 'shape'));
            }}
            className={btnCls(activeTool === 'shape')}
          >
            <Shapes size={18} />
          </button>

          {flyout === 'shape' && (
            <div className="absolute left-12 top-0 p-2 rounded-xl ui-panel-lg animate-pop-in flex flex-col gap-1 w-36">
              {shapes.map((sh) => (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => {
                    setShapeKind(sh.id);
                    setActiveTool('shape');
                    setFlyout(null);
                  }}
                  className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] cursor-pointer ${
                    shapeKind === sh.id
                      ? 'bg-[#E8ECFF] text-[#4262FF] font-medium'
                      : 'text-[#1F2329] hover:bg-[#F5F6F8]'
                  }`}
                >
                  {sh.icon}
                  {sh.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          title="Connector arrow (L)"
          onClick={() => {
            setActiveTool('connector');
            setFlyout(null);
          }}
          className={btnCls(activeTool === 'connector')}
        >
          <MoveUpRight size={18} />
        </button>

        {/* Freehand Pen with flyout */}
        <div className="relative">
          <button
            type="button"
            title="Pen / Draw (P)"
            onClick={() => {
              setActiveTool('pen');
              setFlyout((f) => (f === 'pen' ? null : 'pen'));
            }}
            className={btnCls(activeTool === 'pen')}
          >
            <Pencil size={17} />
            <span
              className="absolute bottom-1 right-1 w-2 h-2 rounded-full border border-white"
              style={{ backgroundColor: penColor }}
            />
          </button>

          {flyout === 'pen' && (
            <div className="absolute left-12 top-0 p-3 rounded-xl ui-panel-lg animate-pop-in w-48">
              <div className="text-[11px] font-semibold text-[#8C95A6] uppercase tracking-wide mb-2">
                Ink color
              </div>
              <div className="grid grid-cols-4 gap-2 mb-3">
                {MIRO_PEN_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setPenColor(c);
                      setActiveTool('pen');
                    }}
                    className={`w-7 h-7 rounded-full border transition-transform hover:scale-110 cursor-pointer ${
                      penColor === c ? 'ring-2 ring-[#4262FF] border-white' : 'border-black/10'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <div className="text-[11px] font-semibold text-[#8C95A6] uppercase tracking-wide mb-1.5">
                Thickness
              </div>
              <div className="flex items-center gap-2 mb-2">
                {[2, 4, 7, 12].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setPenWidth(w)}
                    className={`flex-1 h-8 rounded-lg flex items-center justify-center cursor-pointer ${
                      penWidth === w ? 'bg-[#E8ECFF]' : 'hover:bg-[#F5F6F8]'
                    }`}
                  >
                    <span
                      className="rounded-full"
                      style={{ width: Math.min(w + 6, 18), height: Math.max(2, w / 1.6), backgroundColor: penColor }}
                    />
                  </button>
                ))}
              </div>
              {hasStrokes && (
                <button
                  type="button"
                  onClick={() => {
                    onClearStrokes();
                    setFlyout(null);
                  }}
                  className="w-full py-1.5 mt-1 text-[12px] font-medium text-[#D93025] rounded-lg hover:bg-[#FFF1F2] cursor-pointer"
                >
                  Clear all drawings
                </button>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          title="Frame (F)"
          onClick={() => {
            setActiveTool('frame');
            setFlyout(null);
          }}
          className={btnCls(activeTool === 'frame')}
        >
          <Frame size={18} />
        </button>

        {/* Dark '+' Templates button (matches Miro reference!) */}
        <button
          type="button"
          title="Templates & mind map presets"
          onClick={() => {
            setFlyout(null);
            onOpenTemplates();
          }}
          className="mt-0.5 flex items-center justify-center w-8 h-8 rounded-lg bg-[#1F2329] text-white hover:bg-[#343A44] transition-colors cursor-pointer"
        >
          <Plus size={16} strokeWidth={2.5} />
        </button>
      </aside>

      {/* Separate Undo / Redo Floating Card (matches Miro live board!) */}
      <div className="flex flex-col items-center gap-0.5 p-1 rounded-xl ui-panel">
        <button
          type="button"
          disabled={!canUndo}
          onClick={onUndo}
          title="Undo (Ctrl+Z)"
          className="flex items-center justify-center w-9 h-8 rounded-lg text-[#1F2329] hover:bg-black/6 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          disabled={!canRedo}
          onClick={onRedo}
          title="Redo (Ctrl+Shift+Z)"
          className="flex items-center justify-center w-9 h-8 rounded-lg text-[#1F2329] hover:bg-black/6 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <Redo2 size={16} />
        </button>
      </div>
    </div>
  );
};
