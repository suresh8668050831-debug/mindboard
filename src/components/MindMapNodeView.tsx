import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, FileText, Lock, Minus, Plus } from 'lucide-react';
import type { MapThemeId, MindMap, MindMapNode } from '../types/board';
import { getContrastText, normalizeUrl, withAlpha } from '../utils/id';
import {
  getEffectiveFontSize,
  getEffectiveNodeShape,
  getHiddenDescendantCount,
} from '../utils/layout';

interface MindMapNodeViewProps {
  map: MindMap;
  node: MindMapNode;
  depth: number;
  side: 'left' | 'right' | 'down' | 'root';
  selected: boolean;
  editing: boolean;
  isDropTarget: boolean;
  isDragging: boolean;
  disableAnimation: boolean;
  readOnly?: boolean;
  onPointerDown: (e: React.PointerEvent, mapId: string, node: MindMapNode) => void;
  onDoubleClick: (e: React.MouseEvent, mapId: string, node: MindMapNode) => void;
  onCommitText: (mapId: string, nodeId: string, text: string, recordHistory?: boolean) => void;
  onCancelEdit: () => void;
  onEditKeyDown: (e: React.KeyboardEvent, mapId: string, nodeId: string, text: string) => void;
  onAddChild: (mapId: string, parentId: string, side?: 'left' | 'right') => void;
  onToggleCollapse: (mapId: string, nodeId: string) => void;
  onOpenNote: (mapId: string, nodeId: string) => void;
  onOpenLink: (mapId: string, nodeId: string) => void;
}

function getThemeStyles(
  theme: MapThemeId,
  node: MindMapNode,
  isRoot: boolean,
  shape: string
): React.CSSProperties {
  if (shape === 'none') {
    return {
      backgroundColor: node.fillColor ?? 'transparent',
      borderColor: 'transparent',
      borderWidth: 0,
      color: node.textColor ?? '#1F2329',
      boxShadow: 'none',
    };
  }

  if (theme === 'outlined') {
    return {
      backgroundColor: node.fillColor ?? '#FFFFFF',
      borderColor: node.color,
      borderWidth: isRoot ? 2.5 : 2,
      borderStyle: 'solid',
      color: node.textColor ?? '#1F2329',
      boxShadow: '0 2px 6px rgba(5, 0, 56, 0.05)',
    };
  }

  if (theme === 'monochrome' && !isRoot) {
    const bg = node.fillColor ?? '#EBF2FF';
    return {
      backgroundColor: bg,
      borderColor: node.color,
      borderWidth: 1.5,
      borderStyle: 'solid',
      color: node.textColor ?? '#1F2329',
      boxShadow: '0 1px 4px rgba(66, 98, 255, 0.08)',
    };
  }

  // Vibrant pills (default Miro Business Plan style)
  const bg = node.fillColor ?? node.color;
  return {
    backgroundColor: bg,
    borderColor: bg,
    borderWidth: 1.5,
    borderStyle: 'solid',
    color: node.textColor ?? getContrastText(bg),
    boxShadow: isRoot
      ? '0 4px 14px rgba(5, 0, 56, 0.16)'
      : '0 1px 5px rgba(5, 0, 56, 0.07)',
  };
}

export const MindMapNodeView: React.FC<MindMapNodeViewProps> = React.memo(
  ({
    map,
    node,
    depth,
    side,
    selected,
    editing,
    isDropTarget,
    isDragging,
    disableAnimation,
    readOnly,
    onPointerDown,
    onDoubleClick,
    onCommitText,
    onCancelEdit,
    onEditKeyDown,
    onAddChild,
    onToggleCollapse,
    onOpenNote,
    onOpenLink,
  }) => {
    const isRoot = node.id === map.rootId;
    const shape = getEffectiveNodeShape(map, node);
    const fontSize = getEffectiveFontSize(node, depth);
    const fontWeight = node.bold || isRoot ? 600 : depth === 1 ? 500 : 400;
    const hiddenCount = node.collapsed ? getHiddenDescendantCount(map, node.id) : 0;

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const ignoreBlurRef = useRef(false);
    const didSelectRef = useRef(false);
    const initialTextRef = useRef(node.text);
    const didRecordHistoryRef = useRef(false);
    const [draft, setDraft] = useState(node.text);

    useEffect(() => {
      if (editing) {
        ignoreBlurRef.current = false;
        didSelectRef.current = false;
        initialTextRef.current = node.text;
        didRecordHistoryRef.current = false;
        setDraft(node.text);
      }
    }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
      if (!editing) return;
      const focusEl = () => {
        const el = textareaRef.current;
        if (!el) return;
        el.focus({ preventScroll: true });
        if (!didSelectRef.current) {
          didSelectRef.current = true;
          if (['Main topic', 'Subtopic', 'Central Idea'].includes(el.value)) {
            el.select();
          } else {
            el.setSelectionRange(el.value.length, el.value.length);
          }
        }
        el.style.height = 'auto';
        el.style.height = `${Math.max(el.scrollHeight, Math.round(fontSize * 1.3))}px`;
      };
      focusEl();
      const raf = requestAnimationFrame(focusEl);
      return () => cancelAnimationFrame(raf);
    }, [editing, fontSize]);

    const borderRadius =
      shape === 'pill' ? 9999 : shape === 'rounded' ? 12 : shape === 'rect' ? 4 : 6;

    const themeStyle = getThemeStyles(map.theme, node, isRoot, shape);

    const handlePositions: { key: string; side?: 'left' | 'right'; style: React.CSSProperties; title: string }[] = [];
    if (!readOnly && !editing) {
      if (isRoot) {
        if (map.direction === 'vertical') {
          handlePositions.push({
            key: 'bottom',
            style: { left: '50%', bottom: -26, transform: 'translateX(-50%)' },
            title: 'Add child node (Tab)',
          });
        } else if (map.direction === 'right') {
          handlePositions.push({
            key: 'right',
            side: 'right',
            style: { right: -26, top: '50%', transform: 'translateY(-50%)' },
            title: 'Add child node (Tab)',
          });
        } else {
          handlePositions.push(
            {
              key: 'right',
              side: 'right',
              style: { right: -26, top: '50%', transform: 'translateY(-50%)' },
              title: 'Add right branch',
            },
            {
              key: 'left',
              side: 'left',
              style: { left: -26, top: '50%', transform: 'translateY(-50%)' },
              title: 'Add left branch',
            }
          );
        }
      } else if (side === 'down') {
        handlePositions.push({
          key: 'bottom',
          style: { left: '50%', bottom: -26, transform: 'translateX(-50%)' },
          title: 'Add child node (Tab)',
        });
      } else if (side === 'left') {
        handlePositions.push({
          key: 'left',
          side: 'left',
          style: { left: -26, top: '50%', transform: 'translateY(-50%)' },
          title: 'Add child node (Tab)',
        });
      } else {
        handlePositions.push({
          key: 'right',
          side: 'right',
          style: { right: -26, top: '50%', transform: 'translateY(-50%)' },
          title: 'Add child node (Tab)',
        });
      }
    }

    const collapseBadgeStyle: React.CSSProperties =
      side === 'down'
        ? { left: '50%', bottom: -10, transform: 'translateX(-50%)' }
        : side === 'left'
          ? { left: -10, top: '50%', transform: 'translateY(-50%)' }
          : { right: -10, top: '50%', transform: 'translateY(-50%)' };

    const selectionRing = isDropTarget
      ? `0 0 0 3px #4262FF, 0 0 0 7px ${withAlpha('#4262FF', 0.22)}, 0 6px 20px rgba(66, 98, 255, 0.25)`
      : selected
        ? `0 0 0 2px #4262FF, 0 0 0 4px ${withAlpha('#4262FF', 0.16)}`
        : (themeStyle.boxShadow as string | undefined);

    return (
      <div
        data-node-id={node.id}
        data-map-id={map.id}
        data-is-root={isRoot ? 'true' : undefined}
        className={`group absolute flex items-center justify-center select-none ${
          disableAnimation || isDragging ? '' : 'layout-animate'
        } ${isDragging ? 'opacity-80 scale-[1.03] cursor-grabbing' : readOnly ? 'cursor-default' : 'cursor-grab'}`}
        style={{
          left: 0,
          top: 0,
          width: node.width,
          height: node.height,
          transform: `translate3d(${node.x - node.width / 2}px, ${node.y - node.height / 2}px, 0)`,
          borderRadius,
          zIndex: isDragging ? 60 : editing ? 50 : selected ? 30 : isRoot ? 20 : 12,
          ...themeStyle,
          boxShadow: selectionRing,
        }}
        onPointerDown={(e) => onPointerDown(e, map.id, node)}
        onDoubleClick={(e) => onDoubleClick(e, map.id, node)}
      >
        {/* Content */}
        <div
          className="flex items-center justify-center gap-1.5 w-full h-full overflow-hidden"
          style={{
            paddingLeft: shape === 'none' ? 8 : shape === 'pill' ? (isRoot ? 24 : 16) : 14,
            paddingRight: shape === 'none' ? 8 : shape === 'pill' ? (isRoot ? 24 : 16) : 14,
            fontSize,
            fontWeight,
            fontStyle: node.italic ? 'italic' : 'normal',
            textDecoration: node.strikethrough ? 'line-through' : 'none',
            lineHeight: 1.3,
          }}
        >
          {node.emoji && !editing && (
            <span className="shrink-0 leading-none" style={{ fontSize: fontSize + 1 }}>
              {node.emoji}
            </span>
          )}

          {editing ? (
            <textarea
              ref={textareaRef}
              value={draft}
              rows={Math.max(1, draft.split('\n').length)}
              className="node-textarea text-center w-full select-text"
              style={{
                fontSize,
                fontWeight,
                fontStyle: node.italic ? 'italic' : 'normal',
                color: themeStyle.color,
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                const val = e.target.value;
                setDraft(val);
                const shouldRecord = !didRecordHistoryRef.current && val !== initialTextRef.current;
                if (shouldRecord) didRecordHistoryRef.current = true;
                onCommitText(map.id, node.id, val, shouldRecord);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.max(e.target.scrollHeight, Math.round(fontSize * 1.3))}px`;
              }}
              onBlur={() => {
                if (ignoreBlurRef.current) return;
                if (draft !== initialTextRef.current) {
                  const shouldRecord = !didRecordHistoryRef.current;
                  didRecordHistoryRef.current = true;
                  onCommitText(map.id, node.id, draft, shouldRecord);
                }
                onCancelEdit();
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') {
                  ignoreBlurRef.current = true;
                  if (draft !== initialTextRef.current) {
                    const shouldRecord = !didRecordHistoryRef.current;
                    didRecordHistoryRef.current = true;
                    onCommitText(map.id, node.id, draft, shouldRecord);
                  }
                }
                onEditKeyDown(e, map.id, node.id, draft);
              }}
            />
          ) : (
            <span className="text-center whitespace-pre-wrap break-words leading-[1.3]">
              {node.text || <span className="opacity-40">Empty</span>}
            </span>
          )}

          {!editing && node.link && (
            <button
              type="button"
              title={`Open ${node.link}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                if (e.metaKey || e.ctrlKey || readOnly) {
                  window.open(normalizeUrl(node.link!), '_blank', 'noopener,noreferrer');
                } else {
                  onOpenLink(map.id, node.id);
                }
              }}
              className="shrink-0 p-0.5 rounded hover:bg-black/10 transition-colors cursor-pointer opacity-80 hover:opacity-100"
            >
              <ExternalLink size={Math.max(11, fontSize - 2)} />
            </button>
          )}

          {!editing && node.note && (
            <button
              type="button"
              title="View note"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onOpenNote(map.id, node.id);
              }}
              className="shrink-0 p-0.5 rounded hover:bg-black/10 transition-colors cursor-pointer opacity-80 hover:opacity-100"
            >
              <FileText size={Math.max(11, fontSize - 2)} />
            </button>
          )}

          {!editing && node.locked && (
            <Lock size={11} className="shrink-0 opacity-60" />
          )}
        </div>

        {/* Collapse / Expand count badge */}
        {!readOnly && node.childIds.length > 0 && !editing && (
          <button
            type="button"
            title={node.collapsed ? `Expand ${hiddenCount} nodes (Ctrl+.)` : 'Collapse branch (Ctrl+.)'}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(map.id, node.id);
            }}
            style={collapseBadgeStyle}
            className={`absolute z-30 flex items-center justify-center rounded-full border border-white shadow-sm transition-all cursor-pointer ${
              node.collapsed
                ? 'h-5 min-w-5 px-1 text-[10px] font-bold bg-[#2C2E33] text-white opacity-100 scale-100'
                : 'h-4 w-4 bg-white text-[#5A6270] opacity-0 group-hover:opacity-100 hover:bg-[#4262FF] hover:text-white border-[#D0D4DC]'
            }`}
          >
            {node.collapsed ? hiddenCount : <Minus size={10} strokeWidth={2.8} />}
          </button>
        )}

        {/* Quick-add '+' handles (exact Miro interaction feel) */}
        {handlePositions.map((hp) => (
          <button
            key={hp.key}
            type="button"
            title={hp.title}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onAddChild(map.id, node.id, hp.side);
            }}
            style={{
              ...hp.style,
              display: node.collapsed && node.childIds.length > 0 ? 'none' : undefined,
            }}
            className={`absolute z-30 flex items-center justify-center w-5 h-5 rounded-full bg-[#4262FF] border-[1.5px] border-white text-white shadow-md transition-all duration-150 cursor-pointer hover:scale-115 hover:bg-[#3352EB] ${
              selected ? 'opacity-95 scale-100' : 'opacity-0 scale-75 group-hover:opacity-75 group-hover:scale-100'
            }`}
          >
            <Plus size={12} strokeWidth={2.8} />
          </button>
        ))}
      </div>
    );
  }
);
MindMapNodeView.displayName = 'MindMapNodeView';
