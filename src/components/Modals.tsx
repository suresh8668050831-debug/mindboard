import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FileText,
  Image as ImageIcon,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { BLANK_TEMPLATE, TEMPLATES } from '../data/templates';
import type { BoardStore } from '../store/useBoardStore';
import type { ActiveModal } from '../types/board';
import {
  boardToMarkdown,
  exportBoardJSON,
  exportBoardMarkdown,
  exportBoardPNG,
  exportBoardSVG,
} from '../utils/export';
import { normalizeUrl } from '../utils/id';

interface ModalsProps {
  store: BoardStore;
  modal: ActiveModal;
  onClose: () => void;
  onToast: (msg: string) => void;
  onAfterBoardChange: () => void;
}

export const Modals: React.FC<ModalsProps> = ({
  store,
  modal,
  onClose,
  onToast,
  onAfterBoardChange,
}) => {
  const [linkDraft, setLinkDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [copiedMd, setCopiedMd] = useState(false);

  const modalNode =
    modal.mapId && modal.nodeId
      ? store.board.mindMaps[modal.mapId]?.nodes[modal.nodeId] ?? null
      : null;

  useEffect(() => {
    if (modal.type === 'link' && modalNode) setLinkDraft(modalNode.link ?? '');
    if (modal.type === 'note' && modalNode) setNoteDraft(modalNode.note ?? '');
  }, [modal.type, modalNode]);

  if (!modal.type) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[2px] p-4 animate-fade-in"
      onClick={onClose}
    >
      {/* TEMPLATE GALLERY */}
      {modal.type === 'templates' && (
        <div
          className="w-full max-w-3xl max-h-[85vh] rounded-2xl ui-panel-lg flex flex-col overflow-hidden animate-pop-in"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#ECEEF2]">
            <div>
              <h2 className="text-[18px] font-bold text-[#1F2329]">Mind map templates</h2>
              <p className="text-[13px] text-[#5A6270]">
                Start a new board or insert directly onto your current canvas
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#5A6270] hover:bg-black/6 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <div className="p-5 overflow-y-auto thin-scroll grid grid-cols-1 sm:grid-cols-2 gap-4">
            {TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="group rounded-2xl border border-[#E5E7EB] hover:border-[#4262FF] bg-white overflow-hidden transition-all hover:shadow-md flex flex-col"
              >
                {/* Miniature visual preview swatch */}
                <div className="h-28 bg-[#F5F6F8] relative flex items-center justify-center overflow-hidden p-4">
                  <div className="flex items-center gap-2.5 scale-95">
                    <div className="flex flex-col gap-1.5 items-end">
                      {tpl.colors.slice(1, 3).map((c, i) => (
                        <div
                          key={i}
                          className="h-4 rounded-full"
                          style={{ width: i === 0 ? 54 : 44, backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <div
                      className="px-3 py-1.5 rounded-full text-white text-[11px] font-semibold shadow-xs shrink-0"
                      style={{ backgroundColor: tpl.colors[0] }}
                    >
                      {tpl.emoji} Root
                    </div>
                    <div className="flex flex-col gap-1.5 items-start">
                      {(tpl.colors.slice(3, 5).length ? tpl.colors.slice(3, 5) : tpl.colors.slice(1, 3)).map((c, i) => (
                        <div
                          key={i}
                          className="h-4 rounded-full"
                          style={{ width: i === 0 ? 48 : 58, backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-white/90 text-[10px] font-semibold text-[#5A6270] shadow-xs">
                    {tpl.badge}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col">
                  <h3 className="text-[14px] font-semibold text-[#1F2329]">{tpl.name}</h3>
                  <p className="text-[12px] text-[#5A6270] mt-0.5 flex-1">{tpl.subtitle}</p>
                  <div className="flex items-center gap-2 mt-3.5">
                    <button
                      type="button"
                      onClick={() => {
                        store.createBoardFromTemplate(tpl);
                        onClose();
                        onAfterBoardChange();
                        onToast(`Created "${tpl.name}"`);
                      }}
                      className="flex-1 py-1.5 px-3 rounded-lg bg-[#4262FF] hover:bg-[#3352EB] text-white text-[12px] font-medium cursor-pointer transition-colors"
                    >
                      New board
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const vx = (window.innerWidth / 2 - store.viewport.x) / store.viewport.zoom;
                        const vy = (window.innerHeight / 2 - store.viewport.y) / store.viewport.zoom;
                        store.insertTemplateMap(tpl, vx, vy);
                        onClose();
                        onToast(`Inserted "${tpl.name}" on board`);
                      }}
                      className="py-1.5 px-3 rounded-lg bg-[#F5F6F8] hover:bg-[#E8ECFF] hover:text-[#4262FF] text-[#1F2329] text-[12px] font-medium cursor-pointer transition-colors"
                    >
                      Insert here
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EXPORT / SHARE */}
      {modal.type === 'export' && (
        <div
          className="w-full max-w-lg rounded-2xl ui-panel-lg overflow-hidden animate-pop-in"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#ECEEF2]">
            <div>
              <h2 className="text-[17px] font-bold text-[#1F2329]">Export & Share</h2>
              <p className="text-[12px] text-[#5A6270]">
                Standalone local export — everything stays in your browser
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#5A6270] hover:bg-black/6 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await exportBoardPNG(store.board);
                    onToast('Downloaded PNG image');
                  } catch {
                    onToast('Could not export PNG');
                  }
                }}
                className="flex items-center gap-3 p-3 rounded-xl border border-[#E5E7EB] hover:border-[#4262FF] hover:bg-[#F7F9FF] text-left cursor-pointer transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-[#E8ECFF] text-[#4262FF] flex items-center justify-center">
                  <ImageIcon size={18} />
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-[#1F2329]">PNG Image</div>
                  <div className="text-[11px] text-[#8C95A6]">High-res 2x raster</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  exportBoardSVG(store.board);
                  onToast('Downloaded SVG vector');
                }}
                className="flex items-center gap-3 p-3 rounded-xl border border-[#E5E7EB] hover:border-[#4262FF] hover:bg-[#F7F9FF] text-left cursor-pointer transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-[#F3F0FF] text-[#6D5BD0] flex items-center justify-center">
                  <Download size={18} />
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-[#1F2329]">SVG Vector</div>
                  <div className="text-[11px] text-[#8C95A6]">Crisp infinite scale</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  exportBoardMarkdown(store.board);
                  onToast('Downloaded Markdown outline');
                }}
                className="flex items-center gap-3 p-3 rounded-xl border border-[#E5E7EB] hover:border-[#4262FF] hover:bg-[#F7F9FF] text-left cursor-pointer transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-[#E6FCF5] text-[#0CA678] flex items-center justify-center">
                  <FileText size={18} />
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-[#1F2329]">Markdown</div>
                  <div className="text-[11px] text-[#8C95A6]">Indented outline</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  exportBoardJSON(store.board);
                  onToast('Downloaded JSON backup');
                }}
                className="flex items-center gap-3 p-3 rounded-xl border border-[#E5E7EB] hover:border-[#4262FF] hover:bg-[#F7F9FF] text-left cursor-pointer transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-[#FFF9DB] text-[#D97706] flex items-center justify-center">
                  <FileJson size={18} />
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-[#1F2329]">JSON Backup</div>
                  <div className="text-[11px] text-[#8C95A6]">Lossless re-import</div>
                </div>
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[12px] font-semibold text-[#5A6270]">Markdown Outline Preview</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(boardToMarkdown(store.board));
                    setCopiedMd(true);
                    setTimeout(() => setCopiedMd(false), 1800);
                    onToast('Copied Markdown outline');
                  }}
                  className="flex items-center gap-1 text-[12px] font-medium text-[#4262FF] hover:underline cursor-pointer"
                >
                  {copiedMd ? <Check size={13} /> : <Copy size={13} />}
                  {copiedMd ? 'Copied!' : 'Copy outline'}
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-[#F5F6F8] text-[11px] font-mono text-[#343A44] max-h-40 overflow-auto thin-scroll whitespace-pre-wrap">
                {boardToMarkdown(store.board)}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* ALL BOARDS MODAL */}
      {modal.type === 'boards' && (
        <div
          className="w-full max-w-2xl max-h-[82vh] rounded-2xl ui-panel-lg flex flex-col overflow-hidden animate-pop-in"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#ECEEF2]">
            <h2 className="text-[18px] font-bold text-[#1F2329]">Your boards ({store.boards.length})</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  store.createBoardFromTemplate(BLANK_TEMPLATE);
                  onClose();
                  onAfterBoardChange();
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4262FF] hover:bg-[#3352EB] text-white text-[13px] font-medium cursor-pointer"
              >
                <Plus size={15} /> Blank board
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#5A6270] hover:bg-black/6 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="p-5 overflow-y-auto thin-scroll grid grid-cols-1 sm:grid-cols-2 gap-3">
            {store.boards.map((b) => {
              const active = b.id === store.activeBoardId;
              const nodes = Object.values(b.mindMaps).reduce((a, m) => a + Object.keys(m.nodes).length, 0);
              return (
                <div
                  key={b.id}
                  onClick={() => {
                    store.switchBoard(b.id);
                    onClose();
                    onAfterBoardChange();
                  }}
                  className={`group p-4 rounded-xl border cursor-pointer transition-all ${
                    active ? 'border-[#4262FF] bg-[#F2F5FF]' : 'border-[#E5E7EB] hover:border-[#4262FF]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-2xl">{b.emoji}</span>
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[#1F2329] truncate">{b.title}</div>
                        <div className="text-[11px] text-[#8C95A6]">
                          {nodes} nodes · {new Date(b.updatedAt).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          store.duplicateBoard(b.id);
                        }}
                        className="p-1 rounded hover:bg-black/10 text-[#5A6270] cursor-pointer"
                        title="Duplicate"
                      >
                        <Copy size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          store.deleteBoard(b.id);
                        }}
                        className="p-1 rounded hover:bg-[#FFF1F2] text-[#D93025] cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* KEYBOARD SHORTCUTS */}
      {modal.type === 'shortcuts' && (
        <div
          className="w-full max-w-xl max-h-[85vh] rounded-2xl ui-panel-lg flex flex-col overflow-hidden animate-pop-in"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#ECEEF2]">
            <h2 className="text-[17px] font-bold text-[#1F2329]">Keyboard shortcuts</h2>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#5A6270] hover:bg-black/6 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
          <div className="p-5 overflow-y-auto thin-scroll grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-[13px]">
            {[
              {
                title: 'Mind mapping',
                rows: [
                  ['Add child node', 'Tab'],
                  ['Add sibling node', 'Enter'],
                  ['Edit selected node', 'Double-click / F2'],
                  ['Exit editing', 'Esc'],
                  ['Navigate nodes', 'Arrow keys'],
                  ['Collapse / Expand', 'Ctrl + .'],
                  ['Reparent node', 'Drag onto node'],
                ],
              },
              {
                title: 'Canvas & Navigation',
                rows: [
                  ['Pan canvas', 'Space + Drag'],
                  ['Zoom in / out', 'Wheel / Ctrl + ±'],
                  ['Fit to screen', 'Shift + 1'],
                  ['Zoom to 100%', 'Ctrl + 0'],
                  ['Search board', 'Ctrl + F'],
                  ['Undo / Redo', 'Ctrl + Z / Shift+Z'],
                  ['Duplicate / Delete', 'Ctrl + D / Del'],
                ],
              },
              {
                title: 'Creation tools',
                rows: [
                  ['Select tool', 'V'],
                  ['Hand / Pan', 'H'],
                  ['Mind Map', 'M'],
                  ['Sticky note', 'N'],
                ],
              },
              {
                title: 'More tools',
                rows: [
                  ['Text box', 'T'],
                  ['Shape', 'S'],
                  ['Connector arrow', 'L'],
                  ['Pen / Frame', 'P / F'],
                ],
              },
            ].map((section) => (
              <div key={section.title}>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#8C95A6] mb-2">
                  {section.title}
                </div>
                <div className="space-y-1.5">
                  {section.rows.map(([label, key]) => (
                    <div key={label} className="flex items-center justify-between gap-2">
                      <span className="text-[#343A44]">{label}</span>
                      <kbd className="px-2 py-0.5 rounded bg-[#F5F6F8] border border-[#E5E7EB] text-[11px] font-mono text-[#5A6270] shrink-0">
                        {key}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* NODE LINK EDITOR */}
      {modal.type === 'link' && modalNode && modal.mapId && (
        <div
          className="w-full max-w-md rounded-2xl ui-panel-lg overflow-hidden animate-pop-in p-5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[15px] font-bold text-[#1F2329]">Link on "{modalNode.text || 'Untitled'}"</h3>
            <button type="button" onClick={onClose} className="p-1 rounded hover:bg-black/6 cursor-pointer">
              <X size={16} />
            </button>
          </div>
          <input
            autoFocus
            type="url"
            value={linkDraft}
            onChange={(e) => setLinkDraft(e.target.value)}
            placeholder="https://example.com"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                store.updateNode(modal.mapId!, modalNode.id, { link: linkDraft.trim() || undefined });
                onClose();
              }
            }}
            className="w-full px-3 py-2 rounded-lg border border-[#D0D4DC] focus:border-[#4262FF] outline-none text-[13px]"
          />
          <div className="flex items-center justify-between mt-4">
            <div className="flex items-center gap-2">
              {modalNode.link && (
                <>
                  <button
                    type="button"
                    onClick={() => window.open(normalizeUrl(modalNode.link!), '_blank', 'noopener,noreferrer')}
                    className="flex items-center gap-1 text-[12px] font-medium text-[#4262FF] hover:underline cursor-pointer"
                  >
                    <ExternalLink size={13} /> Open
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      store.updateNode(modal.mapId!, modalNode.id, { link: undefined });
                      onClose();
                    }}
                    className="text-[12px] font-medium text-[#D93025] hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                store.updateNode(modal.mapId!, modalNode.id, { link: linkDraft.trim() || undefined });
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg bg-[#4262FF] hover:bg-[#3352EB] text-white text-[13px] font-medium cursor-pointer"
            >
              Save link
            </button>
          </div>
        </div>
      )}

      {/* NODE NOTE EDITOR */}
      {modal.type === 'note' && modalNode && modal.mapId && (
        <div
          className="w-full max-w-md rounded-2xl ui-panel-lg overflow-hidden animate-pop-in p-5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[15px] font-bold text-[#1F2329]">Note: {modalNode.text || 'Untitled'}</h3>
            <button type="button" onClick={onClose} className="p-1 rounded hover:bg-black/6 cursor-pointer">
              <X size={16} />
            </button>
          </div>
          <textarea
            autoFocus
            rows={6}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Write detailed context, decisions, or references for this node…"
            className="w-full px-3 py-2 rounded-lg border border-[#D0D4DC] focus:border-[#4262FF] outline-none text-[13px] resize-none thin-scroll"
          />
          <div className="flex items-center justify-between mt-3">
            {modalNode.note ? (
              <button
                type="button"
                onClick={() => {
                  store.updateNode(modal.mapId!, modalNode.id, { note: undefined });
                  onClose();
                }}
                className="text-[12px] font-medium text-[#D93025] hover:underline cursor-pointer"
              >
                Delete note
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => {
                store.updateNode(modal.mapId!, modalNode.id, { note: noteDraft.trim() || undefined });
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg bg-[#4262FF] hover:bg-[#3352EB] text-white text-[13px] font-medium cursor-pointer"
            >
              Save note
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface PresentationControlsProps {
  label: string;
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  onExit: () => void;
}

export const PresentationControls: React.FC<PresentationControlsProps> = ({
  label,
  index,
  total,
  onPrev,
  onNext,
  onExit,
}) => (
  <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 h-11 px-3 rounded-2xl bg-[#1F2329] text-white shadow-xl animate-pop-in">
    <button
      type="button"
      onClick={onPrev}
      disabled={index <= 0}
      className="p-1.5 rounded-lg hover:bg-white/15 disabled:opacity-30 cursor-pointer"
    >
      <ChevronLeft size={16} />
    </button>
    <span className="text-[13px] font-medium px-2 min-w-[140px] text-center truncate">
      {label} <span className="text-white/50 ml-1">{index + 1}/{total}</span>
    </span>
    <button
      type="button"
      onClick={onNext}
      disabled={index >= total - 1}
      className="p-1.5 rounded-lg hover:bg-white/15 disabled:opacity-30 cursor-pointer"
    >
      <ChevronRight size={16} />
    </button>
    <div className="h-5 w-px bg-white/20 mx-1" />
    <button
      type="button"
      onClick={onExit}
      className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[12px] font-medium cursor-pointer"
    >
      Exit
    </button>
  </div>
);
