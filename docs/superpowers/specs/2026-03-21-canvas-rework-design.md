# Canvas Rework — Figma-like Measurement Canvas

**Date:** 2026-03-21
**Status:** Approved

## Overview

Rework the floor measurement app from a single-image canvas with manual mode switching to a Figma-like infinite canvas where users can drop multiple images, set a global scale, and measure distances/surfaces with a unified interaction model.

**Tech stack addition:** Konva.js + react-konva for canvas rendering, pdfjs-dist for PDF import.

## Architecture

### Component Structure

```
page.js ("use client")
├── Toolbar (floating, top center)
│   ├── Upload button + drag & drop zone (invisible, covers Stage)
│   ├── Tool buttons: Select | Measure | Scale
│   └── Zoom display + reset
├── KonvaStage (full screen, 100vw × 100vh)
│   ├── Layer: Images
│   │   └── ImageNode[] (draggable, resizable via Transformer)
│   ├── Layer: Measurements
│   │   ├── MeasurementLine[] (lines + distance labels)
│   │   └── MeasurementPolygon[] (closed polygons + area labels)
│   └── Layer: Points
│       └── MeasurePoint[] (active points being placed)
└── SidePanel (collapsible, right side)
    ├── Scale info (factor, reference points)
    ├── Measurements list (toggle visibility, delete)
    └── Selected image properties (position, size)
```

### State Management

Single React Context (`MeasurementContext`) with structured sub-objects:

```js
{
  viewport: { x, y, scaleX, scaleY },
  images: [{ id, src, x, y, width, height, naturalW, naturalH }],
  measurements: [{ id, type: "line"|"polyline"|"polygon", points[], visible, value }],
  scale: { points[2], realDistance, factor },
  activePoints: [],       // points being placed (not yet committed)
  tool: "select" | "measure" | "scale",
  selectedId: null,       // id of selected image or measurement
  sidePanelOpen: false
}
```

## Interaction Model

### Gesture Detection (click vs drag)

- `onMouseDown`: record initial position
- `onMouseMove`: if displacement > 5px → drag → pan viewport
- `onMouseUp`: if displacement ≤ 5px → click → place point (in measure/scale mode)

### Tools

**Select (default, shortcut: V):**
- Click image → select (shows Konva Transformer with resize handles)
- Click empty → deselect
- Drag empty → pan viewport
- Drag image → move image
- Delete/Backspace → delete selected element

**Measure (shortcut: M):**
- Click → place point, linked to previous by a line
- Distance between consecutive points displayed on each segment
- Click within 10px of first point → close polygon (shows area in m² + perimeter)
- Double-click or Enter → finish measurement without closing (line or polyline)
- Each completed measurement becomes an object in `measurements[]`
- Drag on empty → pan viewport

**Scale (shortcut: S):**
- Click → place reference point (max 2)
- After 2nd point → input appears for real-world distance (cm)
- Calculates `scaleFactor = realDistance / pixelDistance`
- Recalibrating replaces previous scale; existing measurements recalculated automatically
- Cannot place measurements until scale is defined

### Zoom

- Mouse wheel: zoom centered on cursor (Konva native via `Stage.scaleX/Y` + position recalculation)
- Pinch-to-zoom: listen to `touchmove` with 2 fingers, calculate scale delta
- Bounds: 0.1x → 5x
- Shortcut `0`: reset to 100%

### Touch Support

- 1 finger drag: pan (select mode) or point placement (measure mode)
- 2 fingers drag: always pan (any mode)
- Pinch: zoom

## Image Management

### Import

- Drag & drop files from OS onto the Stage container (DOM `onDragOver`/`onDrop`, not Konva events)
- Upload button in toolbar as fallback
- Accepted formats: JPG, PNG, PDF
- Image placed at center of visible viewport, at natural size

### PDF Support

- Use `pdfjs-dist` to parse PDF client-side
- Multi-page PDF → page selector dialog
- Each selected page rendered to temporary canvas at 2x scale, converted to PNG
- Placed on Stage as a regular image

### Manipulation

- Click image in Select mode → shows Konva `Transformer` (corner + edge handles)
- Drag selected image → free repositioning
- Transformer handles → resize, aspect ratio locked by default (Shift to unlock)
- Numeric fields in SidePanel for exact X, Y, W, H
- Delete/Backspace when selected → remove image
- Last added image renders on top (no manual z-reordering)

## Measurement System

### Unified Mode

No sub-modes for distance/surface. Single "Measure" tool:

- Each click places a point connected to the previous one
- Distance displayed on each segment (in cm, converted via scale factor)
- Close polygon (click near first point < 10px) → shows area (m², Shoelace formula) + total perimeter
- Finish without closing (double-click or Enter) → line or polyline

### Measurement Objects

Each completed measurement stored as:

```js
{
  id: string,
  type: "line" | "polyline" | "polygon",
  points: [{ x, y }],
  visible: true,
  value: number  // total path length in cm (line/polyline) or area in m² (polygon)
}
```

### Display

- Points: green circles, 6px radius
- Lines: green `#22c55e`, 2px stroke
- Labels: semi-transparent white background, black text, centered on each segment
- Closed polygon: fill `rgba(34, 197, 94, 0.2)`, green outline
- Scale reference line: red dashed, label "Ref: XX cm"

### Management

- Click measurement in Select mode → select, highlight
- Delete/Backspace → remove selected measurement
- SidePanel lists all measurements: type, value, visibility toggle (eye icon), delete button

## Scale Reference

- Global scale factor for entire canvas
- Defined by placing 2 reference points + entering real-world distance (cm)
- `scaleFactor = realDistance / pixelDistance`
- Recalibrating replaces previous; all measurements recalculated automatically
- Measurements cannot be placed until scale is defined
- If scale is deleted, measurements show "—" instead of values
- Reference line visible on canvas (red dashed, distinct from measurements)

## Layout & UI

### Canvas

- Konva `Stage` occupies 100vw × 100vh
- Background: neutral gray `#f0f0f0` with subtle dot grid (visual reference for pan/zoom)

### Toolbar (floating, top center)

- Rounded pill shape, semi-transparent with backdrop blur
- Buttons: Select | Measure | Scale | separator | Upload | separator | Zoom level (click to reset 100%)
- Active tool highlighted

### SidePanel (right, collapsible)

- Toggle button on right edge of canvas
- Width ~300px, slide in/out with CSS transition
- Sections:
  - **Scale**: active factor, recalibrate button
  - **Measurements**: scrollable list, each item with value + eye toggle + delete
  - **Selected image** (if applicable): X, Y, W, H numeric inputs

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `V` | Select tool |
| `M` | Measure tool |
| `S` | Scale tool |
| `Delete` / `Backspace` | Delete selection |
| `Enter` | Finish measurement without closing |
| `Escape` | Cancel in-progress measurement (discard active points) |
| `0` | Reset zoom to 100% |

## Constraints & Priorities

- **Performance first**: app must stay fluid with many images/measurements. Use Konva layers to minimize redraws. Batch state updates.
- **Desktop first**: optimize for mouse/keyboard. Touch (pinch-to-zoom, touch pan) supported but secondary.
- **No undo/redo in V1**: nice to have for later.

## Dependencies

- `konva` + `react-konva`: canvas rendering, scene graph, transformations, events
- `pdfjs-dist`: client-side PDF parsing and rendering (note: requires configuring `pdf.worker.js` for Next.js bundler)

## Migration Notes

- `CanvasDisplay.js` (HTML5 Canvas) replaced entirely by KonvaStage
- `MeasurementContext.js` refactored with new state structure
- `ControlsPanel.js`, `StatusDisplay.js`, `ZoomControls.jsx`, `Instructions.js` replaced by Toolbar + SidePanel
- `UploadSection.js` logic merged into Toolbar + drag & drop on Stage container
- `Header.js` removed (toolbar replaces it)
