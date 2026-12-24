import React, { useEffect, useRef, useState } from 'react';
import {
  HelpCircle,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Minus,
  PanelLeft,
  Plus,
  Scan,
} from 'lucide-react';
import { ZOOM_PRESETS } from '../constants/palette';
import type { BoardStore } from '../store/useBoardStore';
import type { ScrollMode } from '../types/board';

interface BottomControlsProps {
  store: BoardStore;
  showDrawer: boolean;
  onToggleDrawer: () => void;
  showMinimap: boolean;
  onToggleMinimap: () => void;
  scrollMode: ScrollMode;
  setScrollMode: (m: ScrollMode) => void;
  onOpenShortcuts: () => void;
  onFitToContent: () => void;
}

export const BottomControls: React.FC<BottomControlsProps> = ({
  store,
  showDrawer,
  onToggleDrawer,
  showMinimap,
  onToggleMinimap,
  scrollMode,
  setScrollMode,
  onOpenShortcuts,
  onFitToContent,
}) => {
  const [showZoomMenu, setShowZoomMenu] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setShowZoomMenu(false);
    };
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener('mousedown', close);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('mousedown', close);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  };

  const pct = Math.round(store.viewport.zoom * 100);

  return (
    <>
      {/* Bottom-left Outline / Boards quick toggle */}
      <div className="fixed bottom-3 left-3 z-40">
        <button
          type="button"
          onClick={onToggleDrawer}
          title="Outline, Frames & Boards"
          className={`flex items-center gap-1.5 h-10 px-3 rounded-xl ui-panel text-[13px] font-medium transition-colors cursor-pointer ${
            showDrawer ? 'text-[#4262FF] bg-[#E8ECFF]' : 'text-[#1F2329] hover:bg-white'
          }`}
        >
          <PanelLeft size={16} />
          <span className="hidden sm:inline">Outline</span>
        </button>
      </div>

      {/* Bottom-right Zoom & Navigation Bar (exact ZoomControlsApp presets from REA!) */}
      <div
        ref={menuRef}
        className="fixed bottom-3 right-3 z-40 flex items-center gap-0.5 h-10 px-1.5 rounded-xl ui-panel"
      >
        <button
          type="button"
          onClick={onFitToContent}
          title="Fit to screen (Shift+1)"
          className="flex items-center justify-center w-8 h-8 rounded-lg text-[#1F2329] hover:bg-black/6 transition-colors cursor-pointer"
        >
          <Scan size={16} />
        </button>

        <button
          type="button"
          onClick={onToggleMinimap}
          title="Toggle minimap"
          className={`flex items-center justify-center w-8 h-8 rounded-lg transition-colors cursor-pointer ${
            showMinimap ? 'bg-[#E8ECFF] text-[#4262FF]' : 'text-[#1F2329] hover:bg-black/6'
          }`}
        >
          <MapIcon size={16} />
        </button>

        <div className="h-4 w-px bg-[#E5E7EB] mx-0.5" />

        <button
          type="button"
          onClick={() => store.zoomBy(0.8)}
          title="Zoom out (Ctrl+-)"
          className="flex items-center justify-center w-8 h-8 rounded-lg text-[#1F2329] hover:bg-black/6 transition-colors cursor-pointer"
        >
          <Minus size={15} />
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowZoomMenu((v) => !v)}
            title="Zoom presets"
            className="h-8 min-w-[50px] px-1.5 rounded-lg text-[13px] font-medium tabular-nums text-[#1F2329] hover:bg-black/6 transition-colors cursor-pointer"
          >
            {pct}%
          </button>

          {showZoomMenu && (
            <div className="absolute bottom-12 right-0 w-48 py-1.5 rounded-xl ui-panel-lg animate-pop-in text-[13px]">
              <button
                type="button"
                onClick={() => {
                  onFitToContent();
                  setShowZoomMenu(false);
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-[#F5F6F8] cursor-pointer"
              >
                <span>Fit to screen</span>
                <kbd className="text-[10px] text-[#8C95A6] font-mono">Shift+1</kbd>
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-[#F5F6F8] cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                  {isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                </span>
              </button>
              <div className="my-1 h-px bg-[#ECEEF2]" />
              {ZOOM_PRESETS.map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => {
                    store.setZoomLevel(z);
                    setShowZoomMenu(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-1.5 cursor-pointer ${
                    Math.abs(store.viewport.zoom - z) < 0.03
                      ? 'bg-[#E8ECFF] text-[#4262FF] font-medium'
                      : 'hover:bg-[#F5F6F8]'
                  }`}
                >
                  <span>{Math.round(z * 100)}%</span>
                  {z === 1 && <kbd className="text-[10px] text-[#8C95A6] font-mono">Ctrl+0</kbd>}
                </button>
              ))}
              <div className="my-1 h-px bg-[#ECEEF2]" />
              <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#8C95A6]">
                Mouse wheel
              </div>
              <div className="px-2 py-1 flex gap-1">
                {(['zoom', 'pan'] as ScrollMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setScrollMode(m)}
                    className={`flex-1 py-1 rounded-md text-[11px] font-medium capitalize cursor-pointer ${
                      scrollMode === m ? 'bg-[#E8ECFF] text-[#4262FF]' : 'text-[#5A6270] hover:bg-[#F5F6F8]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => store.zoomBy(1.25)}
          title="Zoom in (Ctrl++)"
          className="flex items-center justify-center w-8 h-8 rounded-lg text-[#1F2329] hover:bg-black/6 transition-colors cursor-pointer"
        >
          <Plus size={15} />
        </button>

        <div className="h-4 w-px bg-[#E5E7EB] mx-0.5" />

        <button
          type="button"
          onClick={onOpenShortcuts}
          title="Keyboard shortcuts (? / F1)"
          className="flex items-center justify-center w-8 h-8 rounded-lg text-[#1F2329] hover:bg-black/6 transition-colors cursor-pointer"
        >
          <HelpCircle size={16} />
        </button>
      </div>
    </>
  );
};
