# Mindboard — Local Setup Guide

Mindboard is an interactive mind-mapping and infinite canvas web app built with **React 19**, **TypeScript**, **Vite 6**, and **Tailwind CSS 4**. Everything runs locally in your browser with no backend, database, or environment variables required.

---

## Prerequisites

- **Node.js** `18+` (verified with `v22.24.0`)
- **npm** `9+` (verified with `10.9.9`)
- **Git** (optional, if cloning from GitHub)

Check your installed versions:

```bash
node -v
npm -v
```

---

## Quick Start

### 1. Clone the repository

```bash
git clone https://github.com/suresh8668050831-debug/mindboard.git
cd mindboard
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start the development server

```bash
npm run dev
```

Open the URL printed in your terminal (default: `http://localhost:5173`).

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server with hot module replacement (`http://localhost:5173`) |
| `npm run build` | Type-check (`tsc -b`) and build production bundle into `dist/` |
| `npm run preview` | Serve the production `dist/` build locally (`http://localhost:4173`) |
| `npx tsc --noEmit` | Run TypeScript type-checking without emitting files |

To expose the dev or preview server on your local network:

```bash
npm run dev -- --host
# or
npm run preview -- --host
```

To use a custom port:

```bash
npm run dev -- --port 3000
```

---

## Configuration & Data Storage

- **Environment variables:** None required.
- **Persistence:** All boards are automatically saved to browser `localStorage`:
  - `mindboard_boards_v1` — saved boards data
  - `mindboard_active_board_v1` — active board ID
- **Fonts:** Loads `Inter` from Google Fonts via `index.html` with system sans-serif fallbacks when offline.
- **Backups / Export:** Export boards from the top-right **Export** button or board menu as **PNG**, **SVG**, **Markdown**, or lossless **JSON** (which can be re-imported via **Board menu → Import JSON board…**).

---

## Project Structure

```text
mindboard/
├── index.html                  # App entry HTML & Inter font link
├── package.json                # Dependencies & npm scripts
├── tsconfig.json               # TypeScript configuration
├── vite.config.ts              # Vite + React + Tailwind v4 plugins
└── src/
    ├── main.tsx                # React root mount
    ├── index.css               # Tailwind theme & utility styles
    ├── App.tsx                 # Top-level app shell, shortcuts & modals
    ├── types/
    │   └── board.ts            # Core TypeScript types
    ├── constants/
    │   └── palette.ts          # Colors, themes, emojis & zoom presets
    ├── data/
    │   └── templates.ts        # Starter boards & mind map templates
    ├── store/
    │   └── useBoardStore.ts    # Board state, history (undo/redo) & localStorage
    ├── utils/
    │   ├── connectors.ts       # Connector endpoint & SVG path helpers
    │   ├── export.ts           # PNG, SVG, Markdown & JSON export
    │   ├── id.ts               # ID, color contrast & URL helpers
    │   └── layout.ts           # Mind map auto-layout, bounds & navigation
    └── components/
        ├── BoardCanvas.tsx     # Infinite canvas, pan/zoom, marquee & drag
        ├── MindMapNodeView.tsx # Mind map node rendering & inline editing
        ├── CanvasItemViews.tsx # Sticky notes, shapes, text boxes & frames
        ├── ContextToolbar.tsx  # Contextual formatting toolbar
        ├── TopBars.tsx         # Floating top bars & board menu
        ├── LeftToolbar.tsx     # Creation tools & undo/redo controls
        ├── BottomControls.tsx  # Outline toggle, minimap & zoom controls
        ├── SideDrawer.tsx      # Outline, Frames & Boards drawer
        ├── Minimap.tsx         # Interactive board minimap
        ├── SearchPopover.tsx   # Board search (Ctrl+F)
        └── Modals.tsx          # Templates, Export, Boards, Shortcuts & Presentation
```

---

## Keyboard Shortcuts

| Action | Shortcut |
| --- | --- |
| Add child node | `Tab` |
| Add sibling node | `Enter` |
| Edit selected node / item | Double-click or `F2` |
| Navigate nodes | Arrow keys |
| Collapse / expand branch | `Ctrl + .` |
| Pan canvas | `Space + Drag` or `H` |
| Zoom in / out | Mouse wheel or `Ctrl + ±` |
| Zoom to 100% / Fit to screen | `Ctrl + 0` / `Shift + 1` |
| Search board | `Ctrl + F` |
| Undo / Redo | `Ctrl + Z` / `Ctrl + Shift + Z` |
| Duplicate / Delete | `Ctrl + D` / `Del` |
| Tools | `V` Select, `H` Hand, `T` Text, `N` Sticky, `M` Mind Map, `S` Shape, `L` Connector, `P` Pen, `F` Frame |
| Shortcuts help | `?` or `F1` |

---

## Troubleshooting

- **Port already in use:** Run `npm run dev -- --port 3000` (or stop the process using port `5173`).
- **Build or dependency errors:** Remove `node_modules` and reinstall cleanly:
  ```bash
  rm -rf node_modules
  npm install
  npm run build
  ```
- **Reset saved local boards:** Use **Board menu → Reset to default map**, or run the following in your browser DevTools console and reload:
  ```js
  localStorage.removeItem('mindboard_boards_v1');
  localStorage.removeItem('mindboard_active_board_v1');
  ```
