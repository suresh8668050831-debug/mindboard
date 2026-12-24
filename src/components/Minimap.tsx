import React, { useMemo, useRef } from 'react';
import type { BoardStore } from '../store/useBoardStore';
import { computeBoardBounds, isNodeVisible } from '../utils/layout';

interface MinimapProps {
  store: BoardStore;
  containerSize: { w: number; h: number };
}

const MAP_W = 196;
const MAP_H = 128;

export const Minimap: React.FC<MinimapProps> = ({ store, containerSize }) => {
  const { board, layouts, viewport } = store;
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef(false);

  const info = useMemo(() => {
    const raw = computeBoardBounds(layouts, board.items, board.connectors, board.strokes) ?? {
      minX: -500,
      minY: -350,
      maxX: 500,
      maxY: 350,
    };
    // Expand bounds slightly to include current viewport too
    const vMinX = -viewport.x / viewport.zoom;
    const vMinY = -viewport.y / viewport.zoom;
    const vMaxX = (containerSize.w - viewport.x) / viewport.zoom;
    const vMaxY = (containerSize.h - viewport.y) / viewport.zoom;

    const minX = Math.min(raw.minX, vMinX) - 120;
    const minY = Math.min(raw.minY, vMinY) - 120;
    const maxX = Math.max(raw.maxX, vMaxX) + 120;
    const maxY = Math.max(raw.maxY, vMaxY) + 120;

    const w = Math.max(400, maxX - minX);
    const h = Math.max(300, maxY - minY);
    const scale = Math.min(MAP_W / w, MAP_H / h);
    const offsetX = (MAP_W - w * scale) / 2 - minX * scale;
    const offsetY = (MAP_H - h * scale) / 2 - minY * scale;

    return {
      scale,
      offsetX,
      offsetY,
      viewRect: {
        x: vMinX * scale + offsetX,
        y: vMinY * scale + offsetY,
        w: (vMaxX - vMinX) * scale,
        h: (vMaxY - vMinY) * scale,
      },
    };
  }, [layouts, board.items, viewport, containerSize]);

  const jumpTo = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const wx = (mx - info.offsetX) / info.scale;
    const wy = (my - info.offsetY) / info.scale;
    store.setViewport((prev) => ({
      ...prev,
      x: containerSize.w / 2 - wx * prev.zoom,
      y: containerSize.h / 2 - wy * prev.zoom,
    }));
  };

  return (
    <div
      className="fixed bottom-16 right-3 z-40 rounded-xl ui-panel p-1.5 animate-pop-in"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <svg
        ref={svgRef}
        width={MAP_W}
        height={MAP_H}
        className="rounded-lg bg-[#F5F6F8] cursor-crosshair block"
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          jumpTo(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) jumpTo(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
      >
        {/* Frames */}
        {Object.values(board.items)
          .filter((it) => it.kind === 'frame')
          .map((f) => (
            <rect
              key={f.id}
              x={f.x * info.scale + info.offsetX}
              y={f.y * info.scale + info.offsetY}
              width={f.width * info.scale}
              height={f.height * info.scale}
              fill="#FFFFFF"
              stroke="#D0D4DC"
              strokeWidth={1}
              rx={2}
            />
          ))}

        {/* Mind map edges */}
        {Object.values(layouts).map((layout) =>
          layout.edges.map((edge) => (
            <path
              key={edge.id}
              d={edge.path}
              fill="none"
              stroke={edge.color}
              strokeWidth={1.1}
              transform={`translate(${info.offsetX}, ${info.offsetY}) scale(${info.scale})`}
              vectorEffect="non-scaling-stroke"
            />
          ))
        )}

        {/* Mind map nodes */}
        {Object.values(layouts).map((layout) =>
          Object.values(layout.map.nodes).map((n) => {
            if (!isNodeVisible(layout.map, n.id)) return null;
            return (
              <rect
                key={n.id}
                x={(n.x - n.width / 2) * info.scale + info.offsetX}
                y={(n.y - n.height / 2) * info.scale + info.offsetY}
                width={Math.max(4, n.width * info.scale)}
                height={Math.max(3, n.height * info.scale)}
                rx={2}
                fill={n.color}
              />
            );
          })
        )}

        {/* Stickies / Shapes */}
        {Object.values(board.items)
          .filter((it) => it.kind !== 'frame')
          .map((it) => (
            <rect
              key={it.id}
              x={it.x * info.scale + info.offsetX}
              y={it.y * info.scale + info.offsetY}
              width={Math.max(4, it.width * info.scale)}
              height={Math.max(3, it.height * info.scale)}
              rx={1}
              fill={it.kind === 'sticky' ? it.color : '#CBD5E1'}
            />
          ))}

        {/* Viewport box */}
        <rect
          x={info.viewRect.x}
          y={info.viewRect.y}
          width={Math.max(10, info.viewRect.w)}
          height={Math.max(8, info.viewRect.h)}
          fill="rgba(66, 98, 255, 0.08)"
          stroke="#4262FF"
          strokeWidth={1.5}
          rx={2}
        />
      </svg>
    </div>
  );
};
