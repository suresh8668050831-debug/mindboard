import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import type { CanvasItem, FrameItem, ShapeItem, StickyNote, TextItem } from '../types/board';
import { withAlpha } from '../utils/id';

interface CanvasItemViewProps {
  item: CanvasItem;
  selected: boolean;
  editing: boolean;
  readOnly?: boolean;
  onPointerDown: (e: React.PointerEvent, item: CanvasItem) => void;
  onResizePointerDown: (e: React.PointerEvent, item: CanvasItem) => void;
  onDoubleClick: (e: React.MouseEvent, item: CanvasItem) => void;
  onCommitText: (itemId: string, text: string, recordHistory?: boolean) => void;
  onCancelEdit: () => void;
  onRenameFrame?: (frameId: string, title: string) => void;
}

function autoResizeTextarea(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.max(el.scrollHeight, 24)}px`;
}

export const CanvasItemView: React.FC<CanvasItemViewProps> = React.memo(
  ({
    item,
    selected,
    editing,
    readOnly,
    onPointerDown,
    onResizePointerDown,
    onDoubleClick,
    onCommitText,
    onCancelEdit,
    onRenameFrame,
  }) => {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const ignoreBlurRef = useRef(false);
    const didSelectRef = useRef(false);
    const initialTextRef = useRef(item.kind === 'frame' ? item.title : item.text);
    const didRecordHistoryRef = useRef(false);
    const [draft, setDraft] = useState(item.kind === 'frame' ? item.title : item.text);

    // Sync local draft whenever editing starts
    useEffect(() => {
      if (editing) {
        ignoreBlurRef.current = false;
        didSelectRef.current = false;
        const init = item.kind === 'frame' ? item.title : item.text;
        initialTextRef.current = init;
        didRecordHistoryRef.current = false;
        setDraft(init);
      }
    }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps

    const commitIfChanged = (val: string) => {
      if (val === initialTextRef.current) return;
      const shouldRecord = !didRecordHistoryRef.current;
      didRecordHistoryRef.current = true;
      onCommitText(item.id, val, shouldRecord);
    };

    // Focus & select cleanly when entering edit mode
    useEffect(() => {
      if (!editing) return;
      const focusEl = () => {
        if (item.kind === 'frame' && inputRef.current) {
          const el = inputRef.current;
          el.focus({ preventScroll: true });
          if (!didSelectRef.current) {
            didSelectRef.current = true;
            el.select();
          }
          return;
        }
        if (textareaRef.current) {
          const el = textareaRef.current;
          el.focus({ preventScroll: true });
          if (!didSelectRef.current) {
            didSelectRef.current = true;
            if (item.kind === 'text' && el.value === 'Text') {
              el.select();
            } else {
              el.setSelectionRange(el.value.length, el.value.length);
            }
          }
          autoResizeTextarea(el);
        }
      };
      focusEl();
      const raf = requestAnimationFrame(focusEl);
      return () => cancelAnimationFrame(raf);
    }, [editing, item.kind]);

    useLayoutEffect(() => {
      if (editing && textareaRef.current) {
        autoResizeTextarea(textareaRef.current);
      }
    }, [editing, draft]);

    const selectionStyle = selected
      ? { boxShadow: `0 0 0 2px #4262FF, 0 0 0 5px ${withAlpha('#4262FF', 0.14)}` }
      : {};

    const resizeHandle =
      selected && !readOnly && !editing && !item.locked ? (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            onResizePointerDown(e, item);
          }}
          className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 bg-white border-2 border-[#4262FF] rounded-sm cursor-nwse-resize z-30 hover:scale-125 transition-transform"
        />
      ) : null;

    if (item.kind === 'frame') {
      const f = item as FrameItem;
      return (
        <div
          data-item-id={f.id}
          data-item-kind="frame"
          className="absolute"
          style={{
            left: 0,
            top: 0,
            width: f.width,
            height: f.height,
            transform: `translate3d(${f.x}px, ${f.y}px, 0)`,
            zIndex: 2,
          }}
          onPointerDown={(e) => onPointerDown(e, f)}
        >
          <div className="absolute -top-7 left-0 flex items-center gap-2">
            {editing ? (
              <input
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onBlur={() => {
                  if (ignoreBlurRef.current) return;
                  const next = draft.trim() || f.title;
                  if (next !== f.title) onRenameFrame?.(f.id, next);
                  onCancelEdit();
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter' || e.key === 'Escape') {
                    e.preventDefault();
                    ignoreBlurRef.current = true;
                    const next = draft.trim() || f.title;
                    if (e.key === 'Enter' && next !== f.title) onRenameFrame?.(f.id, next);
                    onCancelEdit();
                  }
                }}
                className="text-sm font-semibold text-[#1F2329] bg-white px-2 py-0.5 rounded border border-[#4262FF] outline-none select-text cursor-text"
              />
            ) : (
              <span
                onDoubleClick={(e) => onDoubleClick(e, f)}
                className="text-sm font-semibold text-[#5A6270] hover:text-[#1F2329] cursor-text select-none"
              >
                {f.title}
              </span>
            )}
            {f.locked && <Lock size={12} className="text-[#8C95A6]" />}
          </div>
          <div
            className="w-full h-full rounded-lg border transition-colors"
            style={{
              backgroundColor: f.backgroundColor,
              borderColor: selected ? '#4262FF' : '#D4D8E0',
              borderWidth: selected ? 2 : 1,
              boxShadow: '0 2px 10px rgba(5, 0, 56, 0.04)',
            }}
          />
          {resizeHandle}
        </div>
      );
    }

    if (item.kind === 'sticky') {
      const s = item as StickyNote;
      return (
        <div
          data-item-id={s.id}
          data-item-kind="sticky"
          className={`absolute flex items-center justify-center rounded-[3px] ${
            editing ? 'cursor-text' : 'select-none cursor-grab active:cursor-grabbing'
          }`}
          style={{
            left: 0,
            top: 0,
            width: s.width,
            height: s.height,
            transform: `translate3d(${s.x}px, ${s.y}px, 0)`,
            backgroundColor: s.color,
            boxShadow: selected
              ? `0 0 0 2px #4262FF, 0 10px 24px rgba(5, 0, 56, 0.14)`
              : '0 6px 14px rgba(5, 0, 56, 0.11), 0 1px 3px rgba(5, 0, 56, 0.06)',
            zIndex: editing ? 45 : selected ? 25 : 15,
          }}
          onPointerDown={(e) => onPointerDown(e, s)}
          onDoubleClick={(e) => onDoubleClick(e, s)}
        >
          <div
            className="pointer-events-none absolute inset-0 rounded-[3px]"
            style={{
              background:
                'linear-gradient(155deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 48%, rgba(0,0,0,0.04) 100%)',
            }}
          />
          <div className="relative w-full h-full p-4 flex items-center justify-center overflow-hidden">
            {editing ? (
              <textarea
                ref={textareaRef}
                value={draft}
                placeholder="Type a note..."
                rows={1}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft(val);
                  commitIfChanged(val);
                }}
                onBlur={() => {
                  if (ignoreBlurRef.current) return;
                  commitIfChanged(draft);
                  onCancelEdit();
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    ignoreBlurRef.current = true;
                    commitIfChanged(draft);
                    onCancelEdit();
                  }
                }}
                className="node-textarea w-full max-h-full text-center select-text"
                style={{
                  fontSize: s.fontSize,
                  fontWeight: s.bold ? 700 : 400,
                  fontStyle: s.italic ? 'italic' : 'normal',
                  color: s.textColor ?? '#1F2329',
                }}
              />
            ) : (
              <p
                className="text-center whitespace-pre-wrap break-words leading-[1.35]"
                style={{
                  fontSize: s.fontSize,
                  fontWeight: s.bold ? 700 : 400,
                  fontStyle: s.italic ? 'italic' : 'normal',
                  color: s.textColor ?? '#1F2329',
                }}
              >
                {s.text || <span className="opacity-35">Sticky note</span>}
              </p>
            )}
          </div>
          {s.locked && <Lock size={11} className="absolute top-2 right-2 text-black/40" />}
          {resizeHandle}
        </div>
      );
    }

    if (item.kind === 'shape') {
      const sh = item as ShapeItem;
      const isDiamond = sh.shape === 'diamond';
      const isEllipse = sh.shape === 'ellipse';
      const radius = sh.shape === 'rounded' ? 12 : isEllipse ? 9999 : 3;

      return (
        <div
          data-item-id={sh.id}
          data-item-kind="shape"
          className={`absolute flex items-center justify-center ${
            editing ? 'cursor-text' : 'select-none cursor-grab active:cursor-grabbing'
          }`}
          style={{
            left: 0,
            top: 0,
            width: sh.width,
            height: sh.height,
            transform: `translate3d(${sh.x}px, ${sh.y}px, 0)`,
            zIndex: editing ? 45 : selected ? 25 : 14,
            ...selectionStyle,
            borderRadius: isDiamond ? 4 : radius,
          }}
          onPointerDown={(e) => onPointerDown(e, sh)}
          onDoubleClick={(e) => onDoubleClick(e, sh)}
        >
          {isDiamond ? (
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox={`0 0 ${sh.width} ${sh.height}`}
              preserveAspectRatio="none"
            >
              <polygon
                points={`${sh.width / 2},${sh.strokeWidth} ${sh.width - sh.strokeWidth},${sh.height / 2} ${sh.width / 2},${sh.height - sh.strokeWidth} ${sh.strokeWidth},${sh.height / 2}`}
                fill={sh.fillColor}
                stroke={sh.strokeColor}
                strokeWidth={sh.strokeWidth}
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundColor: sh.fillColor,
                border: `${sh.strokeWidth}px solid ${sh.strokeColor}`,
                borderRadius: radius,
              }}
            />
          )}
          <div className="relative z-10 w-full h-full px-4 py-2 flex items-center justify-center overflow-hidden">
            {editing ? (
              <textarea
                ref={textareaRef}
                value={draft}
                placeholder="Label"
                rows={1}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft(val);
                  commitIfChanged(val);
                }}
                onBlur={() => {
                  if (ignoreBlurRef.current) return;
                  commitIfChanged(draft);
                  onCancelEdit();
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    ignoreBlurRef.current = true;
                    commitIfChanged(draft);
                    onCancelEdit();
                  }
                }}
                className="node-textarea w-full max-h-full text-center select-text"
                style={{
                  fontSize: sh.fontSize,
                  fontWeight: sh.bold ? 600 : 400,
                  color: sh.textColor,
                }}
              />
            ) : (
              <span
                className="text-center whitespace-pre-wrap break-words"
                style={{
                  fontSize: sh.fontSize,
                  fontWeight: sh.bold ? 600 : 400,
                  color: sh.textColor,
                }}
              >
                {sh.text}
              </span>
            )}
          </div>
          {resizeHandle}
        </div>
      );
    }

    // Text item
    const t = item as TextItem;
    return (
      <div
        data-item-id={t.id}
        data-item-kind="text"
        className={`absolute px-1.5 py-1 rounded ${
          editing ? 'cursor-text' : 'select-none cursor-grab active:cursor-grabbing'
        }`}
        style={{
          left: 0,
          top: 0,
          minWidth: 60,
          width: t.width,
          minHeight: t.height,
          transform: `translate3d(${t.x}px, ${t.y}px, 0)`,
          zIndex: editing ? 48 : selected ? 26 : 16,
          ...selectionStyle,
        }}
        onPointerDown={(e) => onPointerDown(e, t)}
        onDoubleClick={(e) => onDoubleClick(e, t)}
      >
        {editing ? (
          <textarea
            ref={textareaRef}
            value={draft}
            placeholder="Type text..."
            rows={1}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              const val = e.target.value;
              setDraft(val);
              commitIfChanged(val);
            }}
            onBlur={() => {
              if (ignoreBlurRef.current) return;
              commitIfChanged(draft);
              onCancelEdit();
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape') {
                e.preventDefault();
                ignoreBlurRef.current = true;
                commitIfChanged(draft);
                onCancelEdit();
              }
            }}
            className="node-textarea w-full select-text"
            style={{
              fontSize: t.fontSize,
              fontWeight: t.bold ? 700 : 400,
              fontStyle: t.italic ? 'italic' : 'normal',
              color: t.color,
              textAlign: t.align,
              minHeight: Math.round(t.fontSize * 1.35),
            }}
          />
        ) : (
          <div
            className="whitespace-pre-wrap break-words leading-[1.3]"
            style={{
              fontSize: t.fontSize,
              fontWeight: t.bold ? 700 : 400,
              fontStyle: t.italic ? 'italic' : 'normal',
              color: t.color,
              textAlign: t.align,
            }}
          >
            {t.text || <span className="opacity-35">Text</span>}
          </div>
        )}
        {resizeHandle}
      </div>
    );
  }
);
CanvasItemView.displayName = 'CanvasItemView';
