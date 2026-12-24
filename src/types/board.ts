export type ToolType =
  | 'select'
  | 'hand'
  | 'text'
  | 'sticky'
  | 'mindmap'
  | 'shape'
  | 'connector'
  | 'pen'
  | 'frame';

export type NodeShape = 'pill' | 'rounded' | 'rect' | 'none';
export type LayoutDirection = 'bidirectional' | 'right' | 'vertical';
export type LineStyle = 'curved' | 'angled';
export type MapThemeId = 'vibrant' | 'outlined' | 'minimal' | 'monochrome';
export type GridStyle = 'grid' | 'dots' | 'none';
export type ShapeKind = 'rect' | 'rounded' | 'ellipse' | 'diamond';

export interface Point {
  x: number;
  y: number;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface MindMapNode {
  id: string;
  mapId: string;
  parentId: string | null;
  text: string;
  /** Child node IDs in display order */
  childIds: string[];
  /** Explicit side for level-1 nodes in bidirectional layout */
  side?: 'left' | 'right';
  /** Auto-computed or manual center position (world coords) */
  x: number;
  y: number;
  /** Computed dimensions (world coords) */
  width: number;
  height: number;
  /** Branch / node primary accent color */
  color: string;
  /** Optional explicit background fill override */
  fillColor?: string;
  /** Optional explicit text color override */
  textColor?: string;
  /** Optional shape override (otherwise uses map default) */
  shape?: NodeShape;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  strikethrough?: boolean;
  link?: string;
  emoji?: string;
  note?: string;
  collapsed?: boolean;
  locked?: boolean;
  /** Manual offset when auto-layout is disabled */
  manualPos?: Point;
}

export interface MindMap {
  id: string;
  rootId: string;
  title: string;
  originX: number;
  originY: number;
  direction: LayoutDirection;
  lineStyle: LineStyle;
  theme: MapThemeId;
  nodeShape: NodeShape;
  autoLayout: boolean;
  nodes: Record<string, MindMapNode>;
}

export interface StickyNote {
  id: string;
  kind: 'sticky';
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  color: string;
  textColor?: string;
  fontSize: number;
  bold?: boolean;
  italic?: boolean;
  locked?: boolean;
  author?: string;
}

export interface ShapeItem {
  id: string;
  kind: 'shape';
  shape: ShapeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fillColor: string;
  strokeColor: string;
  textColor: string;
  fontSize: number;
  strokeWidth: number;
  bold?: boolean;
  locked?: boolean;
}

export interface TextItem {
  id: string;
  kind: 'text';
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  color: string;
  fontSize: number;
  bold?: boolean;
  italic?: boolean;
  align: 'left' | 'center' | 'right';
  locked?: boolean;
}

export interface FrameItem {
  id: string;
  kind: 'frame';
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  backgroundColor: string;
  locked?: boolean;
}

export type CanvasItem = StickyNote | ShapeItem | TextItem | FrameItem;

export interface ConnectorItem {
  id: string;
  fromId?: string;
  toId?: string;
  fromPoint: Point;
  toPoint: Point;
  color: string;
  strokeWidth: number;
  style: 'curved' | 'straight' | 'angled';
  dashed?: boolean;
  arrowStart?: boolean;
  arrowEnd?: boolean;
  label?: string;
}

export interface DrawingStroke {
  id: string;
  points: Point[];
  color: string;
  width: number;
  opacity: number;
}

export interface BoardData {
  id: string;
  title: string;
  emoji: string;
  updatedAt: number;
  gridStyle: GridStyle;
  backgroundColor: string;
  mindMaps: Record<string, MindMap>;
  items: Record<string, CanvasItem>;
  connectors: Record<string, ConnectorItem>;
  strokes: Record<string, DrawingStroke>;
}

export interface SelectionState {
  nodeIds: string[];
  itemIds: string[];
  connectorId: string | null;
  activeMapId: string | null;
}

export type ScrollMode = 'zoom' | 'pan';

export interface ActiveModal {
  type:
    | null
    | 'templates'
    | 'export'
    | 'shortcuts'
    | 'link'
    | 'note'
    | 'boards';
  nodeId?: string;
  mapId?: string;
}
