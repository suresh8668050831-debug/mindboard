import type {
  BoardData,
  LayoutDirection,
  LineStyle,
  MapThemeId,
  MindMap,
  MindMapNode,
  NodeShape,
} from '../types/board';
import { createId } from '../utils/id';

interface SeedNode {
  text: string;
  color?: string;
  side?: 'left' | 'right';
  emoji?: string;
  note?: string;
  link?: string;
  children?: SeedNode[];
}

function buildMindMapFromSeed(opts: {
  title: string;
  originX?: number;
  originY?: number;
  direction: LayoutDirection;
  lineStyle: LineStyle;
  theme: MapThemeId;
  nodeShape: NodeShape;
  rootColor?: string;
  seed: SeedNode;
}): MindMap {
  const mapId = createId('map');
  const nodes: Record<string, MindMapNode> = {};

  const visit = (
    item: SeedNode,
    parentId: string | null,
    inheritedColor: string,
    inheritedSide?: 'left' | 'right'
  ): string => {
    const id = createId('n');
    const color = item.color ?? inheritedColor;
    const childIds: string[] = [];
    const node: MindMapNode = {
      id,
      mapId,
      parentId,
      text: item.text,
      childIds,
      side: parentId === null ? undefined : item.side ?? inheritedSide,
      x: 0,
      y: 0,
      width: 120,
      height: 40,
      color,
      emoji: item.emoji,
      note: item.note,
      link: item.link,
    };
    nodes[id] = node;
    if (item.children) {
      for (const ch of item.children) {
        const cid = visit(ch, id, color, item.side ?? inheritedSide);
        childIds.push(cid);
      }
    }
    return id;
  };

  const rootId = visit(opts.seed, null, opts.rootColor ?? '#2C2E33');

  return {
    id: mapId,
    rootId,
    title: opts.title,
    originX: opts.originX ?? 0,
    originY: opts.originY ?? 0,
    direction: opts.direction,
    lineStyle: opts.lineStyle,
    theme: opts.theme,
    nodeShape: opts.nodeShape,
    autoLayout: true,
    nodes,
  };
}

export interface TemplateDefinition {
  id: string;
  name: string;
  subtitle: string;
  emoji: string;
  badge: string;
  colors: string[];
  createMap: (originX?: number, originY?: number) => MindMap;
  createBoard: () => BoardData;
}

/**
 * 1. Business Plan Mind Map — faithfully reconstructed from Miro's live public
 *    mind map board captured via REA (miro-actual-board.png).
 */
export const BUSINESS_PLAN_TEMPLATE: TemplateDefinition = {
  id: 'business-plan',
  name: 'Business Plan Mind Map',
  subtitle: 'Balanced bidirectional pills with curved color branches',
  emoji: '🎉',
  badge: 'Default',
  colors: ['#2C2E33', '#86B8FF', '#AAA3FF', '#8FD14F', '#68DDBC', '#FFDD34', '#FEA75D', '#E598B2'],
  createMap: (originX = 0, originY = 0) =>
    buildMindMapFromSeed({
      title: 'Business Planning Mind Map',
      originX,
      originY,
      direction: 'bidirectional',
      lineStyle: 'curved',
      theme: 'vibrant',
      nodeShape: 'pill',
      rootColor: '#2C2E33',
      seed: {
        text: 'Business Planning Mind Map',
        color: '#2C2E33',
        children: [
          {
            text: 'Market',
            color: '#86B8FF',
            side: 'right',
            children: [
              { text: 'Demographics' },
              { text: 'Customer' },
              { text: 'Competition' },
            ],
          },
          {
            text: 'Products & Services',
            color: '#AAA3FF',
            side: 'right',
            children: [
              { text: 'Competitive analysis' },
              { text: 'Opportunities' },
              { text: 'Threats' },
            ],
          },
          {
            text: 'Business Model',
            color: '#8FD14F',
            side: 'right',
            children: [
              { text: 'Channels' },
              { text: 'Resources' },
              { text: 'Revenue streams' },
            ],
          },
          {
            text: 'Industry',
            color: '#68DDBC',
            side: 'right',
            children: [
              { text: 'Overview' },
              { text: 'PESTLE' },
              { text: 'Positioning' },
            ],
          },
          {
            text: 'Company Profile',
            color: '#FFDD34',
            side: 'left',
            children: [
              { text: 'Who we are' },
              { text: 'Location' },
              { text: 'Mission statement' },
            ],
          },
          {
            text: 'Management',
            color: '#FEA75D',
            side: 'left',
            children: [
              { text: 'Processes' },
              { text: 'Constraints' },
              { text: 'Capacity' },
            ],
          },
          {
            text: 'Finances',
            color: '#E598B2',
            side: 'left',
            children: [
              { text: 'Key finance indicators' },
              { text: 'Funding' },
              { text: 'Forecasts' },
            ],
          },
        ],
      },
    }),
  createBoard: () => {
    const map = BUSINESS_PLAN_TEMPLATE.createMap(0, 0);
    return {
      id: createId('board'),
      title: 'Business Plan Mind Map',
      emoji: '🎉',
      updatedAt: Date.now(),
      gridStyle: 'grid',
      backgroundColor: '#F2F2F2',
      mindMaps: { [map.id]: map },
      items: {},
      connectors: {},
      strokes: {},
    };
  },
};

/**
 * 2. Social Media Strategy — minimal underline/text-only style inspired by miro_ui_01.png.
 */
export const SOCIAL_MEDIA_TEMPLATE: TemplateDefinition = {
  id: 'social-media',
  name: 'Social Media Strategy',
  subtitle: 'Minimal curved branches with lightweight text labels',
  emoji: '📣',
  badge: 'Minimal',
  colors: ['#86B8FF', '#FFDD34', '#AAA3FF', '#F093F5'],
  createMap: (originX = 0, originY = 0) =>
    buildMindMapFromSeed({
      title: 'Social Media Strategy',
      originX,
      originY,
      direction: 'bidirectional',
      lineStyle: 'curved',
      theme: 'minimal',
      nodeShape: 'none',
      rootColor: '#4262FF',
      seed: {
        text: 'Social Media Strategy',
        color: '#4262FF',
        children: [
          {
            text: 'Target audience',
            color: '#AAA3FF',
            side: 'right',
            children: [
              { text: 'Demographics' },
              { text: 'Psychographics' },
              { text: 'Behavioral patterns' },
              { text: 'Platform preferences' },
            ],
          },
          {
            text: 'Engagement',
            color: '#86B8FF',
            side: 'right',
            children: [
              { text: 'Responding to comments' },
              { text: 'Monitoring brand mentions' },
              { text: 'Influencer partnerships' },
            ],
          },
          {
            text: 'Metrics',
            color: '#F093F5',
            side: 'right',
            children: [
              { text: 'Reach & impressions' },
              { text: 'Click-through rate' },
              { text: 'Conversion rate' },
              { text: 'Return on investment' },
            ],
          },
          {
            text: 'Goals',
            color: '#F5B700',
            side: 'left',
            children: [
              { text: 'Drive website traffic' },
              { text: 'Generate qualified leads' },
              { text: 'Build a community' },
            ],
          },
          {
            text: 'Content',
            color: '#9787F5',
            side: 'left',
            children: [
              {
                text: 'Types of content',
                children: [
                  { text: 'Short-form video' },
                  { text: 'Infographics' },
                  { text: 'Case studies' },
                ],
              },
              { text: 'Content themes' },
              { text: 'Editorial calendar' },
            ],
          },
        ],
      },
    }),
  createBoard: () => {
    const map = SOCIAL_MEDIA_TEMPLATE.createMap(0, 0);
    return {
      id: createId('board'),
      title: 'Social Media Strategy',
      emoji: '📣',
      updatedAt: Date.now(),
      gridStyle: 'dots',
      backgroundColor: '#F5F6F8',
      mindMaps: { [map.id]: map },
      items: {},
      connectors: {},
      strokes: {},
    };
  },
};

/**
 * 3. Agile Practice — vertical top-down outlined rounded cards inspired by miro_ui_03.png.
 */
export const AGILE_PRACTICE_TEMPLATE: TemplateDefinition = {
  id: 'agile-practice',
  name: 'Agile Practice',
  subtitle: 'Vertical top-down hierarchy with crisp outlined cards',
  emoji: '⚡',
  badge: 'Vertical',
  colors: ['#AAA3FF', '#FF8A7A', '#F093F5'],
  createMap: (originX = 0, originY = 0) =>
    buildMindMapFromSeed({
      title: 'Agile practice',
      originX,
      originY: originY - 120,
      direction: 'vertical',
      lineStyle: 'angled',
      theme: 'outlined',
      nodeShape: 'rounded',
      rootColor: '#AAA3FF',
      seed: {
        text: 'Agile practice',
        color: '#AAA3FF',
        children: [
          {
            text: 'Scrum ceremonies',
            color: '#86B8FF',
            children: [
              { text: 'Sprint planning' },
              { text: 'Daily standup' },
              { text: 'Sprint review' },
            ],
          },
          {
            text: 'Test-driven development',
            color: '#FF8A7A',
            children: [
              { text: 'Write test cases first' },
              { text: 'Code to pass test' },
              { text: 'Refactor code' },
            ],
          },
          {
            text: 'Lean principles',
            color: '#F093F5',
            children: [
              { text: 'Empower the team' },
              { text: 'Eliminate waste' },
              { text: 'Deliver fast' },
            ],
          },
        ],
      },
    }),
  createBoard: () => {
    const map = AGILE_PRACTICE_TEMPLATE.createMap(0, 0);
    return {
      id: createId('board'),
      title: 'Agile Practice',
      emoji: '⚡',
      updatedAt: Date.now(),
      gridStyle: 'grid',
      backgroundColor: '#F2F2F2',
      mindMaps: { [map.id]: map },
      items: {},
      connectors: {},
      strokes: {},
    };
  },
};

/**
 * 4. Product Launch Roadmap — right-only angled workflow tree.
 */
export const PRODUCT_LAUNCH_TEMPLATE: TemplateDefinition = {
  id: 'product-launch',
  name: 'Product Launch Roadmap',
  subtitle: 'Left-to-right tree with rounded angled connectors',
  emoji: '🚀',
  badge: 'Roadmap',
  colors: ['#4262FF', '#68DDBC', '#FEA75D', '#8FD14F'],
  createMap: (originX = 0, originY = 0) =>
    buildMindMapFromSeed({
      title: 'Product Launch',
      originX: originX - 240,
      originY,
      direction: 'right',
      lineStyle: 'angled',
      theme: 'vibrant',
      nodeShape: 'rounded',
      rootColor: '#4262FF',
      seed: {
        text: 'Product Launch',
        color: '#4262FF',
        children: [
          {
            text: '1. Discovery & Specs',
            color: '#86B8FF',
            children: [
              { text: 'User interviews' },
              { text: 'Define MVP scope' },
              { text: 'Success metrics' },
            ],
          },
          {
            text: '2. Build & QA',
            color: '#68DDBC',
            children: [
              { text: 'Design polish' },
              { text: 'Beta testing' },
              { text: 'Performance audit' },
            ],
          },
          {
            text: '3. Go-To-Market',
            color: '#FEA75D',
            children: [
              { text: 'Landing page' },
              { text: 'Launch announcement' },
              { text: 'Customer onboarding' },
            ],
          },
          {
            text: '4. Post-Launch',
            color: '#8FD14F',
            children: [
              { text: 'Track retention' },
              { text: 'Gather feedback' },
              { text: 'Prioritize v1.1' },
            ],
          },
        ],
      },
    }),
  createBoard: () => {
    const map = PRODUCT_LAUNCH_TEMPLATE.createMap(0, 0);
    const stickyId = createId('item');
    return {
      id: createId('board'),
      title: 'Product Launch Roadmap',
      emoji: '🚀',
      updatedAt: Date.now(),
      gridStyle: 'dots',
      backgroundColor: '#F2F2F2',
      mindMaps: { [map.id]: map },
      items: {
        [stickyId]: {
          id: stickyId,
          kind: 'sticky',
          x: -320,
          y: 160,
          width: 170,
          height: 170,
          text: 'Tip: Press Tab to add a child node, Enter for a sibling!',
          color: '#FFF275',
          fontSize: 15,
        },
      },
      connectors: {},
      strokes: {},
    };
  },
};

/**
 * 5. Blank Mind Map — clean single root node ready to brainstorm immediately.
 */
export const BLANK_TEMPLATE: TemplateDefinition = {
  id: 'blank',
  name: 'Blank Mind Map',
  subtitle: 'Start fresh with one central idea',
  emoji: '🧠',
  badge: 'Clean',
  colors: ['#2C2E33', '#86B8FF', '#8FD14F'],
  createMap: (originX = 0, originY = 0) =>
    buildMindMapFromSeed({
      title: 'Central Idea',
      originX,
      originY,
      direction: 'bidirectional',
      lineStyle: 'curved',
      theme: 'vibrant',
      nodeShape: 'pill',
      rootColor: '#2C2E33',
      seed: {
        text: 'Central Idea',
        color: '#2C2E33',
        children: [
          { text: 'Key theme 1', color: '#86B8FF', side: 'right' },
          { text: 'Key theme 2', color: '#AAA3FF', side: 'right' },
          { text: 'Key theme 3', color: '#FFDD34', side: 'left' },
        ],
      },
    }),
  createBoard: () => {
    const map = BLANK_TEMPLATE.createMap(0, 0);
    return {
      id: createId('board'),
      title: 'Untitled Mind Map',
      emoji: '🧠',
      updatedAt: Date.now(),
      gridStyle: 'grid',
      backgroundColor: '#F2F2F2',
      mindMaps: { [map.id]: map },
      items: {},
      connectors: {},
      strokes: {},
    };
  },
};

/**
 * 6. Weekly Sprint & Study Map — monochrome blue hierarchy preset.
 */
export const STUDY_SYSTEM_TEMPLATE: TemplateDefinition = {
  id: 'study-system',
  name: 'System Design Map',
  subtitle: 'Monochrome blue hierarchy with angled connectors',
  emoji: '🏗️',
  badge: 'Monochrome',
  colors: ['#2C3E8F', '#4262FF', '#86B8FF'],
  createMap: (originX = 0, originY = 0) =>
    buildMindMapFromSeed({
      title: 'System Design',
      originX,
      originY,
      direction: 'bidirectional',
      lineStyle: 'angled',
      theme: 'monochrome',
      nodeShape: 'pill',
      rootColor: '#2C3E8F',
      seed: {
        text: 'System Design',
        color: '#2C3E8F',
        children: [
          {
            text: 'Requirements',
            color: '#4262FF',
            side: 'left',
            children: [
              { text: 'Functional scope', color: '#86B8FF' },
              { text: 'Scale & latency', color: '#86B8FF' },
              { text: 'Availability SLA', color: '#86B8FF' },
            ],
          },
          {
            text: 'Data & Storage',
            color: '#4262FF',
            side: 'right',
            children: [
              { text: 'Relational vs NoSQL', color: '#86B8FF' },
              { text: 'Caching layer', color: '#86B8FF' },
              { text: 'Sharding & replication', color: '#86B8FF' },
            ],
          },
          {
            text: 'Reliability',
            color: '#4262FF',
            side: 'right',
            children: [
              { text: 'Rate limiting', color: '#86B8FF' },
              { text: 'Circuit breakers', color: '#86B8FF' },
              { text: 'Observability', color: '#86B8FF' },
            ],
          },
          {
            text: 'API Layer',
            color: '#4262FF',
            side: 'left',
            children: [
              { text: 'REST / GraphQL', color: '#86B8FF' },
              { text: 'Auth & tokens', color: '#86B8FF' },
            ],
          },
        ],
      },
    }),
  createBoard: () => {
    const map = STUDY_SYSTEM_TEMPLATE.createMap(0, 0);
    return {
      id: createId('board'),
      title: 'System Design Map',
      emoji: '🏗️',
      updatedAt: Date.now(),
      gridStyle: 'dots',
      backgroundColor: '#F4F6FA',
      mindMaps: { [map.id]: map },
      items: {},
      connectors: {},
      strokes: {},
    };
  },
};

export const TEMPLATES: TemplateDefinition[] = [
  BUSINESS_PLAN_TEMPLATE,
  SOCIAL_MEDIA_TEMPLATE,
  AGILE_PRACTICE_TEMPLATE,
  PRODUCT_LAUNCH_TEMPLATE,
  STUDY_SYSTEM_TEMPLATE,
  BLANK_TEMPLATE,
];

export function createStarterBoards(): BoardData[] {
  return [BUSINESS_PLAN_TEMPLATE.createBoard()];
}
