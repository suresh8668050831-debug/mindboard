import React, { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  FileJson,
  FileText,
  FolderOpen,
  Grid3X3,
  Image as ImageIcon,
  LayoutGrid,
  MoreVertical,
  Play,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import { BOARD_EMOJIS } from '../constants/palette';
import type { BoardStore } from '../store/useBoardStore';
import type { GridStyle } from '../types/board';
import { exportBoardJSON, exportBoardMarkdown, exportBoardPNG, exportBoardSVG } from '../utils/export';

interface TopBarsProps {
  store: BoardStore;
  onOpenSearch: () => void;
  onOpenTemplates: () => void;
  onOpenExport: () => void;
  onOpenBoards: () => void;
  onStartPresent: () => void;
  onToast: (msg: string) => void;
}

export const TopBars: React.FC<TopBarsProps> = ({
  store,
  onOpenSearch,
  onOpenTemplates,
  onOpenExport,
  onOpenBoards,
  onStartPresent,
  onToast,
}) => {
  const { board } = store;
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(board.title);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTitleDraft(board.title);
  }, [board.title]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setShowMenu(false);
      if (emojiRef.current && !emojiRef.current.contains(e.target as Node)) setShowEmojiPicker(false);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (
          parsed &&
          typeof parsed === 'object' &&
          parsed.mindMaps &&
          typeof parsed.mindMaps === 'object' &&
          !Array.isArray(parsed.mindMaps)
        ) {
          store.importBoardData(parsed);
          onToast(`Imported "${parsed.title || 'Board'}"`);
        } else {
          onToast('Invalid Mindboard JSON file');
        }
      } catch {
        onToast('Could not parse JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const gridOptions: { id: GridStyle; label: string }[] = [
    { id: 'grid', label: 'Square grid' },
    { id: 'dots', label: 'Dot grid' },
    { id: 'none', label: 'Blank canvas' },
  ];

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportJSON}
      />

      {/* Top-Left Floating Bar (Miro-authentic chrome) */}
      <header className="fixed top-3 left-3 z-40 flex items-center gap-0.5 sm:gap-1 h-12 px-1.5 sm:px-2.5 rounded-xl ui-panel">
        {/* Brand Wordmark */}
        <button
          type="button"
          onClick={onOpenBoards}
          title="All boards"
          className="flex items-center gap-2 px-1 sm:px-1.5 py-1 rounded-lg hover:bg-black/5 transition-colors cursor-pointer shrink-0"
        >
          <span className="flex items-center justify-center w-6 h-6 rounded-md bg-[#FFD02F] shadow-xs">
            <svg viewBox="0 0 20 20" className="w-4 h-4 fill-[#1F2329]">
              <path d="M3 15.5 5.4 6h2.2L6 15.5H3Zm4.9 0L10.3 4.5h2.2L10.9 15.5H7.9Zm5 0L14.8 8H17l-1.9 7.5h-2.2Z" />
            </svg>
          </span>
          <span className="hidden sm:inline text-[16px] font-bold tracking-[-0.03em] text-[#1F2329]">
            mindboard
          </span>
        </button>

        <div className="hidden sm:block h-5 w-px bg-[#E5E7EB] mx-0.5" />

        {/* Board Emoji Picker */}
        <div ref={emojiRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setShowEmojiPicker((v) => !v)}
            title="Change board icon"
            className="flex items-center justify-center w-7 sm:w-8 h-8 rounded-lg text-[17px] sm:text-[18px] hover:bg-black/5 transition-colors cursor-pointer"
          >
            {board.emoji}
          </button>
          {showEmojiPicker && (
            <div className="absolute top-11 left-0 w-56 p-2 rounded-xl ui-panel-lg animate-pop-in grid grid-cols-8 gap-1">
              {BOARD_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    store.updateBoardMeta({ emoji: em });
                    setShowEmojiPicker(false);
                  }}
                  className="w-6 h-6 flex items-center justify-center rounded hover:bg-black/10 text-base cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Editable Board Title */}
        {editingTitle ? (
          <input
            autoFocus
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={() => {
              store.updateBoardMeta({ title: titleDraft.trim() || 'Untitled Mind Map' });
              setEditingTitle(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                store.updateBoardMeta({ title: titleDraft.trim() || 'Untitled Mind Map' });
                setEditingTitle(false);
              } else if (e.key === 'Escape') {
                setTitleDraft(board.title);
                setEditingTitle(false);
              }
            }}
            className="text-[14px] font-medium text-[#1F2329] bg-[#F5F6F8] px-2 py-1 rounded-md border border-[#4262FF] outline-none min-w-[90px] sm:min-w-[140px] max-w-[150px] sm:max-w-[260px] select-text cursor-text"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditingTitle(true)}
            title="Click to rename"
            className="hidden sm:block text-[14px] font-medium text-[#1F2329] px-2 py-1 rounded-md hover:bg-black/5 transition-colors cursor-text truncate max-w-[240px]"
          >
            {board.title}
          </button>
        )}

        {/* Overflow Menu */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setShowMenu((v) => !v)}
            title="Board menu"
            className={`flex items-center justify-center w-8 h-8 rounded-lg transition-colors cursor-pointer ${
              showMenu ? 'bg-[#E8ECFF] text-[#4262FF]' : 'text-[#1F2329] hover:bg-black/5'
            }`}
          >
            <MoreVertical size={17} />
          </button>

          {showMenu && (
            <div className="absolute top-11 left-0 w-60 py-1.5 rounded-xl ui-panel-lg animate-pop-in text-[13px] text-[#1F2329]">
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  onOpenTemplates();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F5F6F8] cursor-pointer text-left"
              >
                <Plus size={15} className="text-[#5A6270]" />
                New board from template
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  onOpenBoards();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F5F6F8] cursor-pointer text-left"
              >
                <FolderOpen size={15} className="text-[#5A6270]" />
                All boards ({store.boards.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  store.duplicateBoard(board.id);
                  setShowMenu(false);
                  onToast('Board duplicated');
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F5F6F8] cursor-pointer text-left"
              >
                <Copy size={15} className="text-[#5A6270]" />
                Duplicate board
              </button>

              <div className="my-1.5 h-px bg-[#ECEEF2]" />

              <div className="px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#8C95A6] flex items-center gap-1.5">
                <Grid3X3 size={12} />
                Canvas background
              </div>
              <div className="px-2 py-1 flex gap-1">
                {gridOptions.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => store.setGridStyle(g.id)}
                    className={`flex-1 py-1.5 px-2 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                      board.gridStyle === g.id
                        ? 'bg-[#E8ECFF] text-[#4262FF]'
                        : 'text-[#5A6270] hover:bg-[#F5F6F8]'
                    }`}
                  >
                    {g.id === 'grid' ? 'Grid' : g.id === 'dots' ? 'Dots' : 'None'}
                  </button>
                ))}
              </div>

              <div className="my-1.5 h-px bg-[#ECEEF2]" />

              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  fileInputRef.current?.click();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F5F6F8] cursor-pointer text-left"
              >
                <Upload size={15} className="text-[#5A6270]" />
                Import JSON board…
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowMenu(false);
                  try {
                    await exportBoardPNG(board);
                    onToast('Exported PNG image');
                  } catch {
                    onToast('PNG export failed');
                  }
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F5F6F8] cursor-pointer text-left"
              >
                <ImageIcon size={15} className="text-[#5A6270]" />
                Export as PNG
              </button>
              <button
                type="button"
                onClick={() => {
                  exportBoardSVG(board);
                  setShowMenu(false);
                  onToast('Exported SVG vector');
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F5F6F8] cursor-pointer text-left"
              >
                <Download size={15} className="text-[#5A6270]" />
                Export as SVG
              </button>
              <button
                type="button"
                onClick={() => {
                  exportBoardMarkdown(board);
                  setShowMenu(false);
                  onToast('Exported Markdown outline');
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F5F6F8] cursor-pointer text-left"
              >
                <FileText size={15} className="text-[#5A6270]" />
                Export as Markdown
              </button>
              <button
                type="button"
                onClick={() => {
                  exportBoardJSON(board);
                  setShowMenu(false);
                  onToast('Exported JSON backup');
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F5F6F8] cursor-pointer text-left"
              >
                <FileJson size={15} className="text-[#5A6270]" />
                Export as JSON
              </button>

              <div className="my-1.5 h-px bg-[#ECEEF2]" />

              <button
                type="button"
                onClick={() => {
                  store.resetActiveBoard();
                  setShowMenu(false);
                  onToast('Reset board to starter template');
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F5F6F8] cursor-pointer text-left"
              >
                <RotateCcw size={15} className="text-[#5A6270]" />
                Reset to default map
              </button>
              <button
                type="button"
                onClick={() => {
                  store.deleteBoard(board.id);
                  setShowMenu(false);
                  onToast('Board deleted');
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#FFF1F2] text-[#D93025] cursor-pointer text-left"
              >
                <Trash2 size={15} />
                Delete board
              </button>
            </div>
          )}
        </div>

        {/* Quick Export button */}
        <button
          type="button"
          onClick={onOpenExport}
          title="Export board"
          className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg text-[#1F2329] hover:bg-black/5 transition-colors cursor-pointer"
        >
          <Download size={16} />
        </button>

        {/* Search button */}
        <button
          type="button"
          onClick={onOpenSearch}
          title="Search nodes (Ctrl+F)"
          className="flex items-center justify-center w-8 h-8 rounded-lg text-[#1F2329] hover:bg-black/5 transition-colors cursor-pointer"
        >
          <Search size={16} />
        </button>
      </header>

      {/* Top-Right Floating Bar */}
      <div className="fixed top-3 right-3 z-40 flex items-center gap-1.5 h-12 px-2 rounded-xl ui-panel">
        <button
          type="button"
          onClick={onOpenTemplates}
          title="Templates"
          className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[13px] font-medium text-[#1F2329] hover:bg-black/5 transition-colors cursor-pointer"
        >
          <LayoutGrid size={15} />
          <span className="hidden sm:inline">Templates</span>
        </button>

        <button
          type="button"
          onClick={onStartPresent}
          title="Presentation mode"
          className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[13px] font-medium text-[#1F2329] bg-[#F5F6F8] hover:bg-[#E9ECF2] transition-colors cursor-pointer"
        >
          <Play size={13} className="fill-current" />
          <span className="hidden sm:inline">Present</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          title="Share & export"
          className="flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-[13px] font-medium text-white bg-[#4262FF] hover:bg-[#3352EB] shadow-xs transition-colors cursor-pointer"
        >
          <Share2 size={14} />
          <span>Export</span>
        </button>
      </div>
    </>
  );
};
