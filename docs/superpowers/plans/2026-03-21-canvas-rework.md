# Canvas Rework Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current single-image HTML5 Canvas with a Figma-like infinite canvas using Konva.js, supporting multiple images, unified measurement, and pan/zoom interactions.

**Architecture:** Konva.js (`react-konva`) replaces the raw HTML5 Canvas. A refactored `MeasurementContext` holds structured state (viewport, images[], measurements[], scale, tool). Three Konva Layers (Images, Measurements, Points) separate rendering concerns. A floating Toolbar and collapsible SidePanel replace all existing UI components.

**Tech Stack:** Next.js 15, React 19, Konva.js + react-konva, pdfjs-dist, Tailwind CSS 4

**Spec:** `docs/superpowers/specs/2026-03-21-canvas-rework-design.md`

---

## File Structure

### New files to create

| File | Responsibility |
|------|---------------|
| `src/app/context/MeasurementContext.js` | Rewrite — new state shape, actions, reducers |
| `src/app/components/KonvaStage.js` | Main Stage component: layers, pan/zoom, gesture detection |
| `src/app/components/ImageNode.js` | Single image on canvas: draggable, selectable, resizable via Transformer |
| `src/app/components/MeasurementLayer.js` | Renders committed measurements (lines, polylines, polygons with labels) |
| `src/app/components/ActivePointsLayer.js` | Renders points being placed (not yet committed) |
| `src/app/components/ScaleReferenceLine.js` | Red dashed reference line with label |
| `src/app/components/Toolbar.js` | Floating toolbar: tool buttons, upload, zoom display |
| `src/app/components/SidePanel.js` | Collapsible right panel: scale info, measurements list, image properties |
| `src/app/components/PdfPageSelector.js` | Modal dialog for selecting PDF pages on import |
| `src/app/utils/geometry.js` | Pure functions: distance, polygon area (Shoelace), midpoint, centroid |
| `src/app/utils/pdfImport.js` | PDF loading, page rendering to image data URL |

### Files to delete (after migration complete)

| File | Replaced by |
|------|------------|
| `src/app/components/Header.js` | Toolbar |
| `src/app/components/UploadSection.js` | Toolbar + drag & drop on Stage container |
| `src/app/components/CanvasDisplay.js` | KonvaStage |
| `src/app/components/ControlsPanel.js` | Toolbar + SidePanel |
| `src/app/components/StatusDisplay.js` | SidePanel |
| `src/app/components/ZoomControls.jsx` | Toolbar |
| `src/app/components/Instructions.js` | Removed (UI is self-explanatory) |

### Files to modify

| File | Change |
|------|--------|
| `src/app/page.js` | New layout: full-screen KonvaStage + Toolbar + SidePanel |
| `src/app/globals.css` | Add toolbar/sidepanel styles, remove unused styles |
| `src/app/layout.js` | Update metadata title |
| `next.config.mjs` | Add webpack config for pdfjs-dist worker |
| `package.json` | New dependencies (via npm install) |

---

## Task 1: Install dependencies and configure bundler

**Files:**
- Modify: `package.json`
- Modify: `next.config.mjs`

- [ ] **Step 1: Install konva, react-konva, and pdfjs-dist**

```bash
npm install konva react-konva pdfjs-dist
```

- [ ] **Step 2: Configure Next.js webpack for pdfjs-dist worker**

In `next.config.mjs`:

```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    return config;
  },
};

export default nextConfig;
```

- [ ] **Step 3: Verify dev server starts**

```bash
npm run dev
```

Expected: Server starts without errors on localhost:3000.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json next.config.mjs
git commit -m "feat: install konva, react-konva, pdfjs-dist dependencies"
```

---

## Task 2: Geometry utility functions

**Files:**
- Create: `src/app/utils/geometry.js`

- [ ] **Step 1: Create geometry.js with pure utility functions**

```js
/**
 * Euclidean distance between two points.
 * @param {{ x: number, y: number }} p1
 * @param {{ x: number, y: number }} p2
 * @returns {number} distance in pixels
 */
export function distance(p1, p2) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Midpoint between two points.
 */
export function midpoint(p1, p2) {
  return { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
}

/**
 * Centroid of a set of points.
 */
export function centroid(points) {
  const n = points.length;
  return {
    x: points.reduce((sum, p) => sum + p.x, 0) / n,
    y: points.reduce((sum, p) => sum + p.y, 0) / n,
  };
}

/**
 * Polygon area using the Shoelace formula.
 * @param {{ x: number, y: number }[]} points
 * @returns {number} area in square pixels
 */
export function polygonArea(points) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i].x * points[j].y - points[j].x * points[i].y;
  }
  return Math.abs(area / 2);
}

/**
 * Total path length across consecutive points.
 * @param {{ x: number, y: number }[]} points
 * @returns {number} total distance in pixels
 */
export function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distance(points[i - 1], points[i]);
  }
  return total;
}

/**
 * Perimeter of a closed polygon (path length + closing segment).
 */
export function perimeter(points) {
  if (points.length < 2) return 0;
  return pathLength(points) + distance(points[points.length - 1], points[0]);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/utils/geometry.js
git commit -m "feat: add geometry utility functions (distance, area, centroid)"
```

---

## Task 3: Refactor MeasurementContext with new state shape

**Files:**
- Rewrite: `src/app/context/MeasurementContext.js`

- [ ] **Step 1: Rewrite MeasurementContext with the new state structure**

Replace the entire file with the new context. Key state shape:

```js
"use client";
import React, { createContext, useContext, useReducer, useCallback } from "react";

const MeasurementContext = createContext();

export function useMeasurement() {
  return useContext(MeasurementContext);
}

const initialState = {
  viewport: { x: 0, y: 0, scaleX: 1, scaleY: 1 },
  images: [],
  measurements: [],
  scale: { points: [], realDistance: "", factor: null },
  activePoints: [],
  tool: "select",
  selectedId: null,
  sidePanelOpen: false,
};

function reducer(state, action) {
  switch (action.type) {
    // Viewport
    case "SET_VIEWPORT":
      return { ...state, viewport: { ...state.viewport, ...action.payload } };

    // Tool
    case "SET_TOOL":
      return { ...state, tool: action.payload, activePoints: [] };

    // Images
    case "ADD_IMAGE":
      return { ...state, images: [...state.images, action.payload] };
    case "UPDATE_IMAGE":
      return {
        ...state,
        images: state.images.map((img) =>
          img.id === action.payload.id ? { ...img, ...action.payload } : img
        ),
      };
    case "DELETE_IMAGE":
      return {
        ...state,
        images: state.images.filter((img) => img.id !== action.payload),
        selectedId: state.selectedId === action.payload ? null : state.selectedId,
      };

    // Selection
    case "SELECT":
      return { ...state, selectedId: action.payload };
    case "DESELECT":
      return { ...state, selectedId: null };

    // Active points (in-progress measurement or scale)
    case "ADD_ACTIVE_POINT":
      return { ...state, activePoints: [...state.activePoints, action.payload] };
    case "CLEAR_ACTIVE_POINTS":
      return { ...state, activePoints: [] };

    // Measurements
    case "ADD_MEASUREMENT":
      return {
        ...state,
        measurements: [...state.measurements, action.payload],
        activePoints: [],
      };
    case "TOGGLE_MEASUREMENT_VISIBILITY":
      return {
        ...state,
        measurements: state.measurements.map((m) =>
          m.id === action.payload ? { ...m, visible: !m.visible } : m
        ),
      };
    case "DELETE_MEASUREMENT":
      return {
        ...state,
        measurements: state.measurements.filter((m) => m.id !== action.payload),
        selectedId: state.selectedId === action.payload ? null : state.selectedId,
      };
    case "RECALCULATE_MEASUREMENTS":
      return {
        ...state,
        measurements: state.measurements.map((m) => ({
          ...m,
          value: action.recalculate(m),
        })),
      };

    // Scale
    case "SET_SCALE":
      return { ...state, scale: { ...state.scale, ...action.payload } };
    case "CLEAR_SCALE":
      return { ...state, scale: { points: [], realDistance: "", factor: null } };

    // SidePanel
    case "TOGGLE_SIDE_PANEL":
      return { ...state, sidePanelOpen: !state.sidePanelOpen };

    // Reset
    case "RESET_ALL":
      return { ...initialState };

    default:
      return state;
  }
}

export function MeasurementProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const value = { state, dispatch };

  return (
    <MeasurementContext.Provider value={value}>
      {children}
    </MeasurementContext.Provider>
  );
}
```

- [ ] **Step 2: Verify dev server starts (page will be broken, that's expected)**

```bash
npm run dev
```

Expected: Server starts. Page will have errors because components still use old context shape — this is expected and will be fixed in subsequent tasks.

- [ ] **Step 3: Commit**

```bash
git add src/app/context/MeasurementContext.js
git commit -m "feat: refactor MeasurementContext to useReducer with new state shape"
```

---

## Task 4: KonvaStage — canvas with pan/zoom and gesture detection

**Files:**
- Create: `src/app/components/KonvaStage.js`

- [ ] **Step 1: Create KonvaStage component**

This is the core canvas component. It handles:
- Full-screen Konva Stage (100vw × 100vh)
- Wheel zoom centered on cursor (bounds 0.1x–5x)
- Gesture detection: click (≤5px movement) vs drag (>5px → pan)
- Touch: pinch-to-zoom, 2-finger pan
- Dot grid background
- Three empty layers (Images, Measurements, Points) — populated in later tasks

```js
"use client";
import React, { useRef, useCallback, useState, useEffect } from "react";
import { Stage, Layer, Circle } from "react-konva";
import { useMeasurement } from "../context/MeasurementContext";

const ZOOM_MIN = 0.1;
const ZOOM_MAX = 5;
const CLICK_THRESHOLD = 5;

export default function KonvaStage({ onStageClick, onDblClick, children }) {
  const { state, dispatch } = useMeasurement();
  const { viewport } = state;
  const stageRef = useRef(null);
  const dragStartRef = useRef(null);
  const [stageSize, setStageSize] = useState({ width: window.innerWidth, height: window.innerHeight });

  // Resize handler
  useEffect(() => {
    const handleResize = () => {
      setStageSize({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Wheel zoom centered on cursor
  const handleWheel = useCallback(
    (e) => {
      e.evt.preventDefault();
      const stage = stageRef.current;
      const oldScale = stage.scaleX();
      const pointer = stage.getPointerPosition();

      const zoomDirection = e.evt.deltaY < 0 ? 1 : -1;
      const scaleBy = 1.1;
      let newScale =
        zoomDirection > 0 ? oldScale * scaleBy : oldScale / scaleBy;
      newScale = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, newScale));

      const mousePointTo = {
        x: (pointer.x - stage.x()) / oldScale,
        y: (pointer.y - stage.y()) / oldScale,
      };

      dispatch({
        type: "SET_VIEWPORT",
        payload: {
          scaleX: newScale,
          scaleY: newScale,
          x: pointer.x - mousePointTo.x * newScale,
          y: pointer.y - mousePointTo.y * newScale,
        },
      });
    },
    [dispatch]
  );

  // Gesture detection: click vs drag
  const handleMouseDown = useCallback((e) => {
    const pos = e.target.getStage().getPointerPosition();
    dragStartRef.current = { x: pos.x, y: pos.y, moved: false };
  }, []);

  const handleMouseMove = useCallback(
    (e) => {
      if (!dragStartRef.current) return;
      const stage = e.target.getStage();
      const pos = stage.getPointerPosition();
      const dx = pos.x - dragStartRef.current.x;
      const dy = pos.y - dragStartRef.current.y;

      if (Math.sqrt(dx * dx + dy * dy) > CLICK_THRESHOLD) {
        dragStartRef.current.moved = true;
        // Pan the viewport
        dispatch({
          type: "SET_VIEWPORT",
          payload: {
            x: viewport.x + (pos.x - dragStartRef.current.x),
            y: viewport.y + (pos.y - dragStartRef.current.y),
          },
        });
        dragStartRef.current.x = pos.x;
        dragStartRef.current.y = pos.y;
      }
    },
    [dispatch, viewport.x, viewport.y]
  );

  const handleMouseUp = useCallback(
    (e) => {
      if (!dragStartRef.current) return;
      if (!dragStartRef.current.moved && onStageClick) {
        // It was a click, not a drag
        const stage = stageRef.current;
        const pointer = stage.getPointerPosition();
        // Convert screen coords to canvas coords
        const x = (pointer.x - viewport.x) / viewport.scaleX;
        const y = (pointer.y - viewport.y) / viewport.scaleY;
        onStageClick({ x, y }, e);
      }
      dragStartRef.current = null;
    },
    [onStageClick, viewport]
  );

  // Touch: pinch-to-zoom
  const lastTouchDistRef = useRef(null);
  const lastTouchCenterRef = useRef(null);

  const handleTouchMove = useCallback(
    (e) => {
      const touch = e.evt;
      if (touch.touches.length === 2) {
        e.evt.preventDefault();
        const t1 = touch.touches[0];
        const t2 = touch.touches[1];
        const dist = Math.sqrt(
          (t1.clientX - t2.clientX) ** 2 + (t1.clientY - t2.clientY) ** 2
        );
        const center = {
          x: (t1.clientX + t2.clientX) / 2,
          y: (t1.clientY + t2.clientY) / 2,
        };

        if (lastTouchDistRef.current != null) {
          const stage = stageRef.current;
          const oldScale = stage.scaleX();
          const scaleDelta = dist / lastTouchDistRef.current;
          let newScale = Math.max(
            ZOOM_MIN,
            Math.min(ZOOM_MAX, oldScale * scaleDelta)
          );

          const mousePointTo = {
            x: (center.x - stage.x()) / oldScale,
            y: (center.y - stage.y()) / oldScale,
          };

          // Pan delta
          const panDx = center.x - lastTouchCenterRef.current.x;
          const panDy = center.y - lastTouchCenterRef.current.y;

          dispatch({
            type: "SET_VIEWPORT",
            payload: {
              scaleX: newScale,
              scaleY: newScale,
              x: center.x - mousePointTo.x * newScale + panDx,
              y: center.y - mousePointTo.y * newScale + panDy,
            },
          });
        }

        lastTouchDistRef.current = dist;
        lastTouchCenterRef.current = center;
      }
    },
    [dispatch]
  );

  const handleTouchEnd = useCallback(() => {
    lastTouchDistRef.current = null;
    lastTouchCenterRef.current = null;
  }, []);

  return (
    <Stage
      ref={stageRef}
      width={stageSize.width}
      height={stageSize.height}
      x={viewport.x}
      y={viewport.y}
      scaleX={viewport.scaleX}
      scaleY={viewport.scaleY}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onDblClick={onDblClick}
      onDblTap={onDblClick}
      style={{ backgroundColor: "#f0f0f0", cursor: state.tool === "select" ? "default" : "crosshair" }}
    >
      {children}
    </Stage>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/components/KonvaStage.js
git commit -m "feat: add KonvaStage with pan/zoom and gesture detection"
```

---

## Task 5: ImageNode component with Transformer

**Files:**
- Create: `src/app/components/ImageNode.js`

- [ ] **Step 1: Create ImageNode component**

Handles a single image on the canvas: displays it, makes it draggable in select mode, and shows a Konva `Transformer` when selected.

```js
"use client";
import React, { useRef, useEffect, useState } from "react";
import { Image as KonvaImage, Transformer } from "react-konva";
import { useMeasurement } from "../context/MeasurementContext";

export default function ImageNode({ imageData }) {
  const { state, dispatch } = useMeasurement();
  const imageRef = useRef(null);
  const transformerRef = useRef(null);
  const [image, setImage] = useState(null);
  const isSelected = state.selectedId === imageData.id;
  const isSelectTool = state.tool === "select";

  // Load the image element
  useEffect(() => {
    const img = new window.Image();
    img.src = imageData.src;
    img.onload = () => setImage(img);
  }, [imageData.src]);

  // Attach transformer when selected
  useEffect(() => {
    if (isSelected && isSelectTool && transformerRef.current && imageRef.current) {
      transformerRef.current.nodes([imageRef.current]);
      transformerRef.current.getLayer().batchDraw();
    }
  }, [isSelected, isSelectTool]);

  const handleSelect = (e) => {
    if (!isSelectTool) return;
    e.cancelBubble = true;
    dispatch({ type: "SELECT", payload: imageData.id });
  };

  const handleDragEnd = (e) => {
    dispatch({
      type: "UPDATE_IMAGE",
      payload: {
        id: imageData.id,
        x: e.target.x(),
        y: e.target.y(),
      },
    });
  };

  const handleTransformEnd = () => {
    const node = imageRef.current;
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();

    // Reset scale to 1 and apply to width/height instead
    node.scaleX(1);
    node.scaleY(1);

    dispatch({
      type: "UPDATE_IMAGE",
      payload: {
        id: imageData.id,
        x: node.x(),
        y: node.y(),
        width: Math.max(5, node.width() * scaleX),
        height: Math.max(5, node.height() * scaleY),
      },
    });
  };

  if (!image) return null;

  return (
    <>
      <KonvaImage
        ref={imageRef}
        image={image}
        x={imageData.x}
        y={imageData.y}
        width={imageData.width}
        height={imageData.height}
        draggable={isSelectTool}
        onClick={handleSelect}
        onTap={handleSelect}
        onDragEnd={handleDragEnd}
        onTransformEnd={handleTransformEnd}
      />
      {isSelected && isSelectTool && (
        <Transformer
          ref={transformerRef}
          keepRatio={true}
          boundBoxFunc={(oldBox, newBox) => {
            if (newBox.width < 5 || newBox.height < 5) return oldBox;
            return newBox;
          }}
        />
      )}
    </>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/components/ImageNode.js
git commit -m "feat: add ImageNode with drag, resize, and Transformer"
```

---

## Task 6: MeasurementLayer and ActivePointsLayer

**Files:**
- Create: `src/app/components/MeasurementLayer.js`
- Create: `src/app/components/ActivePointsLayer.js`
- Create: `src/app/components/ScaleReferenceLine.js`

- [ ] **Step 1: Create MeasurementLayer**

Renders all committed measurements (lines, polylines, polygons) with distance/area labels.

```js
"use client";
import React from "react";
import { Group, Line, Circle, Text, Label, Tag } from "react-konva";
import { useMeasurement } from "../context/MeasurementContext";
import { distance, midpoint, centroid, polygonArea, pathLength, perimeter } from "../utils/geometry";

function SegmentLabel({ p1, p2, scaleFactor }) {
  const mid = midpoint(p1, p2);
  const dist = distance(p1, p2);
  const realDist = scaleFactor ? (dist * scaleFactor).toFixed(1) : "—";
  return (
    <Label x={mid.x + 5} y={mid.y - 15}>
      <Tag fill="rgba(255,255,255,0.8)" cornerRadius={3} />
      <Text text={`${realDist} cm`} fontSize={14} fontStyle="bold" fill="#000" padding={3} />
    </Label>
  );
}

function MeasurementShape({ measurement, scaleFactor, isSelected, onSelect }) {
  const { points, type, visible } = measurement;
  if (!visible || points.length < 2) return null;

  const flatPoints = points.flatMap((p) => [p.x, p.y]);
  const closed = type === "polygon";

  return (
    <Group onClick={onSelect} onTap={onSelect}>
      <Line
        points={flatPoints}
        stroke={isSelected ? "#16a34a" : "#22c55e"}
        strokeWidth={isSelected ? 3 : 2}
        closed={closed}
        fill={closed ? "rgba(34,197,94,0.2)" : undefined}
      />
      {points.map((p, i) => (
        <Circle key={i} x={p.x} y={p.y} radius={6} fill="#22c55e" stroke="#fff" strokeWidth={2} />
      ))}
      {/* Segment labels */}
      {points.slice(1).map((p, i) => (
        <SegmentLabel key={`seg-${i}`} p1={points[i]} p2={p} scaleFactor={scaleFactor} />
      ))}
      {/* Closing segment label for polygons */}
      {closed && points.length > 2 && (
        <SegmentLabel p1={points[points.length - 1]} p2={points[0]} scaleFactor={scaleFactor} />
      )}
      {/* Area label for polygons */}
      {closed && scaleFactor && (() => {
        const c = centroid(points);
        const areaPx = polygonArea(points);
        const areaCm2 = areaPx * scaleFactor * scaleFactor;
        const areaM2 = (areaCm2 / 10000).toFixed(2);
        const perim = (perimeter(points) * scaleFactor).toFixed(1);
        return (
          <Label x={c.x} y={c.y}>
            <Tag fill="rgba(255,255,255,0.9)" cornerRadius={4} />
            <Text text={`${areaM2} m²\nP: ${perim} cm`} fontSize={16} fontStyle="bold" fill="#15803d" padding={5} align="center" />
          </Label>
        );
      })()}
    </Group>
  );
}

export default function MeasurementLayer() {
  const { state, dispatch } = useMeasurement();
  const { measurements, scale, selectedId, tool } = state;

  return (
    <>
      {measurements.map((m) => (
        <MeasurementShape
          key={m.id}
          measurement={m}
          scaleFactor={scale.factor}
          isSelected={selectedId === m.id}
          onSelect={(e) => {
            if (tool !== "select") return;
            e.cancelBubble = true;
            dispatch({ type: "SELECT", payload: m.id });
          }}
        />
      ))}
    </>
  );
}
```

- [ ] **Step 2: Create ActivePointsLayer**

Renders points currently being placed (before measurement is committed).

```js
"use client";
import React from "react";
import { Circle, Line, Label, Tag, Text } from "react-konva";
import { useMeasurement } from "../context/MeasurementContext";
import { distance, midpoint } from "../utils/geometry";

export default function ActivePointsLayer() {
  const { state } = useMeasurement();
  const { activePoints, tool, scale } = state;

  if ((tool !== "measure" && tool !== "scale") || activePoints.length === 0) return null;

  const isScale = tool === "scale";
  const color = isScale ? "#ef4444" : "#22c55e";
  const flatPoints = activePoints.flatMap((p) => [p.x, p.y]);

  return (
    <>
      {activePoints.length > 1 && (
        <Line points={flatPoints} stroke={color} strokeWidth={2} dash={isScale ? [8, 4] : undefined} />
      )}
      {activePoints.map((p, i) => (
        <Circle key={i} x={p.x} y={p.y} radius={6} fill={color} stroke="#fff" strokeWidth={2} />
      ))}
      {/* Segment labels for measure mode */}
      {!isScale && scale.factor && activePoints.slice(1).map((p, i) => {
        const mid = midpoint(activePoints[i], p);
        const dist = (distance(activePoints[i], p) * scale.factor).toFixed(1);
        return (
          <Label key={`label-${i}`} x={mid.x + 5} y={mid.y - 15}>
            <Tag fill="rgba(255,255,255,0.8)" cornerRadius={3} />
            <Text text={`${dist} cm`} fontSize={14} fontStyle="bold" fill="#000" padding={3} />
          </Label>
        );
      })}
    </>
  );
}
```

- [ ] **Step 3: Create ScaleReferenceLine**

Renders the committed scale reference line (red dashed).

```js
"use client";
import React from "react";
import { Line, Circle, Label, Tag, Text } from "react-konva";
import { useMeasurement } from "../context/MeasurementContext";

export default function ScaleReferenceLine() {
  const { state } = useMeasurement();
  const { scale } = state;

  if (!scale.factor || scale.points.length !== 2) return null;

  const [p1, p2] = scale.points;
  const midX = (p1.x + p2.x) / 2;
  const midY = (p1.y + p2.y) / 2;

  return (
    <>
      <Line
        points={[p1.x, p1.y, p2.x, p2.y]}
        stroke="#ef4444"
        strokeWidth={2}
        dash={[8, 4]}
      />
      <Circle x={p1.x} y={p1.y} radius={6} fill="#ef4444" stroke="#fff" strokeWidth={2} />
      <Circle x={p2.x} y={p2.y} radius={6} fill="#ef4444" stroke="#fff" strokeWidth={2} />
      <Label x={midX + 5} y={midY - 20}>
        <Tag fill="rgba(255,255,255,0.9)" cornerRadius={3} />
        <Text
          text={`Ref: ${scale.realDistance} cm`}
          fontSize={14}
          fontStyle="bold"
          fill="#ef4444"
          padding={3}
        />
      </Label>
    </>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add src/app/components/MeasurementLayer.js src/app/components/ActivePointsLayer.js src/app/components/ScaleReferenceLine.js
git commit -m "feat: add MeasurementLayer, ActivePointsLayer, ScaleReferenceLine"
```

---

## Task 7: Toolbar component

**Files:**
- Create: `src/app/components/Toolbar.js`

- [ ] **Step 1: Create Toolbar component**

Floating pill-shaped toolbar with tool buttons, upload, and zoom display.

```js
"use client";
import React, { useRef } from "react";
import { useMeasurement } from "../context/MeasurementContext";

export default function Toolbar({ onFileDrop }) {
  const { state, dispatch } = useMeasurement();
  const { tool, viewport } = state;
  const fileInputRef = useRef(null);

  const tools = [
    { id: "select", label: "Select", shortcut: "V" },
    { id: "measure", label: "Measure", shortcut: "M" },
    { id: "scale", label: "Scale", shortcut: "S" },
  ];

  const zoomPercent = Math.round(viewport.scaleX * 100);

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0 && onFileDrop) {
      onFileDrop(files);
    }
    e.target.value = "";
  };

  const handleResetZoom = () => {
    dispatch({
      type: "SET_VIEWPORT",
      payload: { x: 0, y: 0, scaleX: 1, scaleY: 1 },
    });
  };

  return (
    <div className="toolbar">
      <div className="toolbar-group">
        {tools.map((t) => (
          <button
            key={t.id}
            className={`toolbar-btn ${tool === t.id ? "toolbar-btn-active" : ""}`}
            onClick={() => dispatch({ type: "SET_TOOL", payload: t.id })}
            title={`${t.label} (${t.shortcut})`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="toolbar-separator" />

      <button
        className="toolbar-btn"
        onClick={() => fileInputRef.current?.click()}
        title="Upload image"
      >
        Upload
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,application/pdf"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="toolbar-separator" />

      <button
        className="toolbar-btn"
        onClick={handleResetZoom}
        title="Reset zoom (0)"
      >
        {zoomPercent}%
      </button>
    </div>
  );
}
```

- [ ] **Step 2: Add toolbar CSS to globals.css**

Add at the end of `src/app/globals.css`:

```css
/* Toolbar */
.toolbar {
  position: fixed;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(12px);
  border-radius: 9999px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  z-index: 100;
}

.toolbar-btn {
  padding: 6px 14px;
  border: none;
  border-radius: 6px;
  background: transparent;
  font-size: 13px;
  font-weight: 500;
  color: #374151;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.toolbar-btn:hover {
  background: rgba(0, 0, 0, 0.06);
}

.toolbar-btn-active {
  background: #2563eb;
  color: #fff;
}

.toolbar-btn-active:hover {
  background: #1d4ed8;
}

.toolbar-separator {
  width: 1px;
  height: 20px;
  background: #d1d5db;
  margin: 0 4px;
}

/* SidePanel */
.side-panel {
  position: fixed;
  top: 0;
  right: 0;
  width: 300px;
  height: 100vh;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(12px);
  box-shadow: -2px 0 8px rgba(0, 0, 0, 0.1);
  transform: translateX(100%);
  transition: transform 0.25s ease;
  z-index: 90;
  overflow-y: auto;
  padding: 16px;
}

.side-panel.open {
  transform: translateX(0);
}

.side-panel-toggle {
  position: fixed;
  top: 50%;
  right: 0;
  transform: translateY(-50%);
  width: 24px;
  height: 48px;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(12px);
  border: none;
  border-radius: 6px 0 0 6px;
  box-shadow: -2px 0 4px rgba(0, 0, 0, 0.1);
  cursor: pointer;
  z-index: 91;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #374151;
  transition: right 0.25s ease;
}

.side-panel-toggle.open {
  right: 300px;
}

.side-panel-section {
  margin-bottom: 20px;
}

.side-panel-section h3 {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #6b7280;
  margin-bottom: 8px;
}

.measurement-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
}

.measurement-item:hover {
  background: rgba(0, 0, 0, 0.04);
}

.measurement-item-selected {
  background: rgba(37, 99, 235, 0.1);
}
```

- [ ] **Step 3: Commit**

```bash
git add src/app/components/Toolbar.js src/app/globals.css
git commit -m "feat: add floating Toolbar and UI styles"
```

---

## Task 8: SidePanel component

**Files:**
- Create: `src/app/components/SidePanel.js`

- [ ] **Step 1: Create SidePanel component**

Collapsible right panel with scale info, measurements list, and selected image properties.

```js
"use client";
import React from "react";
import { useMeasurement } from "../context/MeasurementContext";

export default function SidePanel() {
  const { state, dispatch } = useMeasurement();
  const { sidePanelOpen, scale, measurements, selectedId, images } = state;

  const selectedImage = images.find((img) => img.id === selectedId);
  const selectedMeasurement = measurements.find((m) => m.id === selectedId);

  const togglePanel = () => dispatch({ type: "TOGGLE_SIDE_PANEL" });

  const handleImagePropChange = (prop, value) => {
    if (!selectedImage) return;
    const numValue = parseFloat(value);
    if (isNaN(numValue)) return;
    dispatch({
      type: "UPDATE_IMAGE",
      payload: { id: selectedImage.id, [prop]: numValue },
    });
  };

  return (
    <>
      <button
        className={`side-panel-toggle ${sidePanelOpen ? "open" : ""}`}
        onClick={togglePanel}
      >
        {sidePanelOpen ? ">" : "<"}
      </button>

      <div className={`side-panel ${sidePanelOpen ? "open" : ""}`}>
        {/* Scale section */}
        <div className="side-panel-section">
          <h3>Scale</h3>
          {scale.factor ? (
            <div style={{ fontSize: 13 }}>
              <p>Factor: {scale.factor.toFixed(4)} cm/px</p>
              <p>Reference: {scale.realDistance} cm</p>
              <button
                className="toolbar-btn"
                style={{ marginTop: 8, fontSize: 12 }}
                onClick={() => {
                  dispatch({ type: "CLEAR_SCALE" });
                  dispatch({ type: "SET_TOOL", payload: "scale" });
                }}
              >
                Recalibrate
              </button>
            </div>
          ) : (
            <p style={{ fontSize: 13, color: "#9ca3af" }}>
              No scale set. Use the Scale tool to calibrate.
            </p>
          )}
        </div>

        {/* Measurements section */}
        <div className="side-panel-section">
          <h3>Measurements ({measurements.length})</h3>
          {measurements.length === 0 ? (
            <p style={{ fontSize: 13, color: "#9ca3af" }}>No measurements yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {measurements.map((m) => (
                <div
                  key={m.id}
                  className={`measurement-item ${selectedId === m.id ? "measurement-item-selected" : ""}`}
                  onClick={() => dispatch({ type: "SELECT", payload: m.id })}
                >
                  <span>
                    {m.type === "polygon"
                      ? `${scale.factor ? (m.value).toFixed(2) : "—"} m²`
                      : `${scale.factor ? (m.value).toFixed(1) : "—"} cm`}
                  </span>
                  <span style={{ display: "flex", gap: 8 }}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        dispatch({ type: "TOGGLE_MEASUREMENT_VISIBILITY", payload: m.id });
                      }}
                      style={{ opacity: m.visible ? 1 : 0.4, border: "none", background: "none", cursor: "pointer" }}
                    >
                      {m.visible ? "👁" : "👁"}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        dispatch({ type: "DELETE_MEASUREMENT", payload: m.id });
                      }}
                      style={{ border: "none", background: "none", cursor: "pointer", color: "#ef4444" }}
                    >
                      ×
                    </button>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Selected image properties */}
        {selectedImage && (
          <div className="side-panel-section">
            <h3>Image Properties</h3>
            <div style={{ display: "grid", gridTemplateColumns: "40px 1fr", gap: 6, fontSize: 13 }}>
              {["x", "y", "width", "height"].map((prop) => (
                <React.Fragment key={prop}>
                  <label style={{ color: "#6b7280", fontWeight: 500 }}>
                    {prop.charAt(0).toUpperCase()}
                  </label>
                  <input
                    type="number"
                    value={Math.round(selectedImage[prop])}
                    onChange={(e) => handleImagePropChange(prop, e.target.value)}
                    style={{
                      border: "1px solid #e5e7eb",
                      borderRadius: 4,
                      padding: "4px 8px",
                      fontSize: 13,
                      width: "100%",
                    }}
                  />
                </React.Fragment>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/components/SidePanel.js
git commit -m "feat: add collapsible SidePanel with scale, measurements, and image properties"
```

---

## Task 9: PDF import utility and PdfPageSelector

**Files:**
- Create: `src/app/utils/pdfImport.js`
- Create: `src/app/components/PdfPageSelector.js`

- [ ] **Step 1: Create pdfImport.js**

```js
import * as pdfjsLib from "pdfjs-dist";

// Configure worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

/**
 * Load a PDF file and return page count.
 * @param {File} file
 * @returns {Promise<{ pdf: PDFDocumentProxy, numPages: number }>}
 */
export async function loadPdf(file) {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  return { pdf, numPages: pdf.numPages };
}

/**
 * Render a single PDF page to a data URL.
 * @param {PDFDocumentProxy} pdf
 * @param {number} pageNumber (1-based)
 * @param {number} scale render scale (default 2 for clarity)
 * @returns {Promise<{ dataUrl: string, width: number, height: number }>}
 */
export async function renderPageToImage(pdf, pageNumber, scale = 2) {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext("2d");
  await page.render({ canvasContext: ctx, viewport }).promise;
  const dataUrl = canvas.toDataURL("image/png");
  return {
    dataUrl,
    width: viewport.width / scale,
    height: viewport.height / scale,
  };
}
```

- [ ] **Step 2: Create PdfPageSelector component**

```js
"use client";
import React, { useState, useEffect } from "react";
import { loadPdf, renderPageToImage } from "../utils/pdfImport";

export default function PdfPageSelector({ file, onSelect, onCancel }) {
  const [numPages, setNumPages] = useState(0);
  const [selectedPages, setSelectedPages] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [pdfDoc, setPdfDoc] = useState(null);

  useEffect(() => {
    loadPdf(file).then(({ pdf, numPages }) => {
      setPdfDoc(pdf);
      setNumPages(numPages);
      if (numPages === 1) {
        // Auto-select and skip dialog for single-page PDFs
        setSelectedPages(new Set([1]));
      }
      setLoading(false);
    });
  }, [file]);

  // Auto-import single-page PDFs
  useEffect(() => {
    if (!loading && numPages === 1 && pdfDoc) {
      (async () => {
        const result = await renderPageToImage(pdfDoc, 1);
        onSelect([{ ...result, pageNum: 1 }]);
      })();
    }
  }, [loading, numPages, pdfDoc, onSelect]);

  const togglePage = (pageNum) => {
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageNum)) next.delete(pageNum);
      else next.add(pageNum);
      return next;
    });
  };

  const handleConfirm = async () => {
    if (!pdfDoc || selectedPages.size === 0) return;
    setLoading(true);
    const results = [];
    for (const pageNum of Array.from(selectedPages).sort()) {
      const result = await renderPageToImage(pdfDoc, pageNum);
      results.push({ ...result, pageNum });
    }
    onSelect(results);
  };

  if (loading) {
    return (
      <div className="pdf-modal-overlay">
        <div className="pdf-modal">
          <p>Loading PDF...</p>
        </div>
      </div>
    );
  }

  if (numPages === 1) return null; // Auto-imported

  return (
    <div className="pdf-modal-overlay">
      <div className="pdf-modal">
        <h3 style={{ marginBottom: 12 }}>Select pages to import</h3>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
            <button
              key={pageNum}
              onClick={() => togglePage(pageNum)}
              style={{
                padding: "8px 16px",
                border: `2px solid ${selectedPages.has(pageNum) ? "#2563eb" : "#d1d5db"}`,
                borderRadius: 6,
                background: selectedPages.has(pageNum) ? "#eff6ff" : "#fff",
                cursor: "pointer",
              }}
            >
              Page {pageNum}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button className="toolbar-btn" onClick={onCancel}>Cancel</button>
          <button
            className="toolbar-btn toolbar-btn-active"
            onClick={handleConfirm}
            disabled={selectedPages.size === 0}
          >
            Import ({selectedPages.size})
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Add PDF modal styles to globals.css**

Append to `src/app/globals.css`:

```css
/* PDF Modal */
.pdf-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
}

.pdf-modal {
  background: #fff;
  border-radius: 12px;
  padding: 24px;
  max-width: 500px;
  width: 90%;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
}
```

- [ ] **Step 4: Commit**

```bash
git add src/app/utils/pdfImport.js src/app/components/PdfPageSelector.js src/app/globals.css
git commit -m "feat: add PDF import utility and page selector dialog"
```

---

## Task 10: Wire everything together in page.js

**Files:**
- Rewrite: `src/app/page.js`
- Modify: `src/app/layout.js`

- [ ] **Step 1: Rewrite page.js as the main orchestrator**

This wires together KonvaStage, Toolbar, SidePanel, all layers, and handles:
- File import (drag & drop + upload button)
- Click routing by tool (select/measure/scale)
- Keyboard shortcuts
- Scale input dialog after 2 scale points

```js
"use client";
import React, { useCallback, useState, useEffect, useRef } from "react";
import { Layer } from "react-konva";
import { useMeasurement } from "./context/MeasurementContext";
import KonvaStage from "./components/KonvaStage";
import ImageNode from "./components/ImageNode";
import MeasurementLayer from "./components/MeasurementLayer";
import ActivePointsLayer from "./components/ActivePointsLayer";
import ScaleReferenceLine from "./components/ScaleReferenceLine";
import Toolbar from "./components/Toolbar";
import SidePanel from "./components/SidePanel";
import PdfPageSelector from "./components/PdfPageSelector";
import { distance, pathLength, polygonArea } from "./utils/geometry";

let idCounter = 0;
function nextId(prefix) {
  return `${prefix}-${++idCounter}-${Date.now()}`;
}

export default function App() {
  const { state, dispatch } = useMeasurement();
  const { tool, activePoints, scale, images } = state;
  const [pdfFile, setPdfFile] = useState(null);
  const [scaleInput, setScaleInput] = useState("");
  const [showScaleInput, setShowScaleInput] = useState(false);
  const containerRef = useRef(null);

  // --- File import ---
  const addImageFromDataUrl = useCallback(
    (dataUrl, naturalW, naturalH) => {
      // Place image at center of visible viewport
      const vp = state.viewport;
      const centerX = (window.innerWidth / 2 - vp.x) / vp.scaleX;
      const centerY = (window.innerHeight / 2 - vp.y) / vp.scaleY;
      dispatch({
        type: "ADD_IMAGE",
        payload: {
          id: nextId("img"),
          src: dataUrl,
          x: centerX - naturalW / 2,
          y: centerY - naturalH / 2,
          width: naturalW,
          height: naturalH,
          naturalW,
          naturalH,
        },
      });
    },
    [dispatch, state.viewport]
  );

  const handleFiles = useCallback(
    (files) => {
      for (const file of files) {
        if (file.type === "application/pdf") {
          setPdfFile(file);
        } else if (file.type === "image/jpeg" || file.type === "image/png") {
          const reader = new FileReader();
          reader.onload = (e) => {
            const img = new window.Image();
            img.onload = () => addImageFromDataUrl(e.target.result, img.naturalWidth, img.naturalHeight);
            img.src = e.target.result;
          };
          reader.readAsDataURL(file);
        }
      }
    },
    [addImageFromDataUrl]
  );

  const handlePdfPages = useCallback(
    (pages) => {
      for (const page of pages) {
        addImageFromDataUrl(page.dataUrl, page.width, page.height);
      }
      setPdfFile(null);
    },
    [addImageFromDataUrl]
  );

  // --- Drag & drop from OS ---
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleDragOver = (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    };

    const handleDrop = (e) => {
      e.preventDefault();
      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) handleFiles(files);
    };

    el.addEventListener("dragover", handleDragOver);
    el.addEventListener("drop", handleDrop);
    return () => {
      el.removeEventListener("dragover", handleDragOver);
      el.removeEventListener("drop", handleDrop);
    };
  }, [handleFiles]);

  // --- Stage click routing ---
  const handleStageClick = useCallback(
    (pos, e) => {
      if (tool === "select") {
        // Click on empty space = deselect
        const clickedOnEmpty = e.target === e.target.getStage();
        if (clickedOnEmpty) dispatch({ type: "DESELECT" });
        return;
      }

      if (tool === "scale") {
        if (activePoints.length < 2) {
          dispatch({ type: "ADD_ACTIVE_POINT", payload: pos });
          if (activePoints.length === 1) {
            // 2nd point placed, show input
            setShowScaleInput(true);
          }
        }
        return;
      }

      if (tool === "measure") {
        if (!scale.factor) return; // Can't measure without scale

        // Check for polygon closure
        if (activePoints.length > 2) {
          const first = activePoints[0];
          const dist = distance(pos, first);
          if (dist < 10 / state.viewport.scaleX) {
            // Close polygon
            const pts = [...activePoints];
            const areaPx = polygonArea(pts);
            const areaCm2 = areaPx * scale.factor * scale.factor;
            const areaM2 = areaCm2 / 10000;
            dispatch({
              type: "ADD_MEASUREMENT",
              payload: {
                id: nextId("meas"),
                type: "polygon",
                points: pts,
                visible: true,
                value: areaM2,
              },
            });
            return;
          }
        }

        dispatch({ type: "ADD_ACTIVE_POINT", payload: pos });
      }
    },
    [tool, activePoints, scale, dispatch, state.viewport.scaleX]
  );

  // --- Finish measurement (Enter / double-click) ---
  const finishMeasurement = useCallback(() => {
    if (tool !== "measure" || activePoints.length < 2 || !scale.factor) return;

    const type = activePoints.length === 2 ? "line" : "polyline";
    const totalDist = pathLength(activePoints) * scale.factor;

    dispatch({
      type: "ADD_MEASUREMENT",
      payload: {
        id: nextId("meas"),
        type,
        points: [...activePoints],
        visible: true,
        value: totalDist,
      },
    });
  }, [tool, activePoints, scale, dispatch]);

  // --- Scale input confirm ---
  const confirmScale = useCallback(() => {
    const realDist = parseFloat(scaleInput);
    if (isNaN(realDist) || realDist <= 0 || activePoints.length !== 2) return;

    const pixelDist = distance(activePoints[0], activePoints[1]);
    const factor = realDist / pixelDist;

    dispatch({
      type: "SET_SCALE",
      payload: {
        points: [...activePoints],
        realDistance: scaleInput,
        factor,
      },
    });
    // Recalculate existing measurements with new scale factor
    dispatch({
      type: "RECALCULATE_MEASUREMENTS",
      recalculate: (m) => {
        if (m.type === "polygon") {
          const areaPx = polygonArea(m.points);
          const areaCm2 = areaPx * factor * factor;
          return areaCm2 / 10000;
        } else {
          return pathLength(m.points) * factor;
        }
      },
    });
    dispatch({ type: "CLEAR_ACTIVE_POINTS" });
    dispatch({ type: "SET_TOOL", payload: "select" });
    setShowScaleInput(false);
    setScaleInput("");
  }, [scaleInput, activePoints, dispatch]);

  // --- Keyboard shortcuts ---
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Don't intercept when typing in inputs
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

      switch (e.key.toLowerCase()) {
        case "v":
          dispatch({ type: "SET_TOOL", payload: "select" });
          break;
        case "m":
          dispatch({ type: "SET_TOOL", payload: "measure" });
          break;
        case "s":
          dispatch({ type: "SET_TOOL", payload: "scale" });
          break;
        case "0":
          dispatch({ type: "SET_VIEWPORT", payload: { x: 0, y: 0, scaleX: 1, scaleY: 1 } });
          break;
        case "enter":
          finishMeasurement();
          break;
        case "escape":
          dispatch({ type: "CLEAR_ACTIVE_POINTS" });
          setShowScaleInput(false);
          break;
        case "delete":
        case "backspace":
          if (state.selectedId) {
            // Check if it's an image or measurement
            const isImage = images.some((img) => img.id === state.selectedId);
            if (isImage) {
              dispatch({ type: "DELETE_IMAGE", payload: state.selectedId });
            } else {
              dispatch({ type: "DELETE_MEASUREMENT", payload: state.selectedId });
            }
          }
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dispatch, finishMeasurement, state.selectedId, images]);

  return (
    <div ref={containerRef} style={{ width: "100vw", height: "100vh", overflow: "hidden" }}>
      <Toolbar onFileDrop={handleFiles} />

      <KonvaStage
        onStageClick={handleStageClick}
        onDblClick={finishMeasurement}
      >
        {/* Layer 1: Images */}
        <Layer>
          {images.map((img) => (
            <ImageNode key={img.id} imageData={img} />
          ))}
        </Layer>

        {/* Layer 2: Measurements */}
        <Layer listening={tool === "select"}>
          <MeasurementLayer />
          <ScaleReferenceLine />
        </Layer>

        {/* Layer 3: Active points */}
        <Layer listening={false}>
          <ActivePointsLayer />
        </Layer>
      </KonvaStage>

      <SidePanel />

      {/* Scale distance input dialog */}
      {showScaleInput && (
        <div className="pdf-modal-overlay">
          <div className="pdf-modal">
            <h3 style={{ marginBottom: 12 }}>Enter reference distance</h3>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                type="number"
                value={scaleInput}
                onChange={(e) => setScaleInput(e.target.value)}
                placeholder="Distance in cm"
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && confirmScale()}
                style={{
                  flex: 1,
                  border: "1px solid #d1d5db",
                  borderRadius: 6,
                  padding: "8px 12px",
                  fontSize: 14,
                }}
              />
              <button className="toolbar-btn toolbar-btn-active" onClick={confirmScale}>
                Set Scale
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PDF page selector */}
      {pdfFile && (
        <PdfPageSelector
          file={pdfFile}
          onSelect={handlePdfPages}
          onCancel={() => setPdfFile(null)}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 2: Update layout.js metadata**

In `src/app/layout.js`, change the metadata:

```js
export const metadata = {
  title: "Floor Plan Measurement Tool",
  description: "Measure distances and areas on floor plans",
};
```

- [ ] **Step 3: Commit**

```bash
git add src/app/page.js src/app/layout.js
git commit -m "feat: wire up all components in page.js with click routing and keyboard shortcuts"
```

---

## Task 11: Remove old components

**Files:**
- Delete: `src/app/components/Header.js`
- Delete: `src/app/components/UploadSection.js`
- Delete: `src/app/components/CanvasDisplay.js`
- Delete: `src/app/components/ControlsPanel.js`
- Delete: `src/app/components/StatusDisplay.js`
- Delete: `src/app/components/ZoomControls.jsx`
- Delete: `src/app/components/Instructions.js`

- [ ] **Step 1: Delete old component files**

```bash
rm src/app/components/Header.js
rm src/app/components/UploadSection.js
rm src/app/components/CanvasDisplay.js
rm src/app/components/ControlsPanel.js
rm src/app/components/StatusDisplay.js
rm src/app/components/ZoomControls.jsx
rm src/app/components/Instructions.js
```

- [ ] **Step 2: Clean up globals.css — remove dark mode and old body styles**

Replace the content of `src/app/globals.css`, keeping only Tailwind import, CSS variables, and the new toolbar/sidepanel/pdf-modal styles added in previous tasks.

- [ ] **Step 3: Verify the app builds**

```bash
npm run build
```

Expected: Build succeeds with no import errors.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: remove old components replaced by new canvas system"
```

---

## Task 12: Manual smoke test and bug fixes

**Files:**
- Potentially any file created in previous tasks

- [ ] **Step 1: Start dev server and test core flows**

```bash
npm run dev
```

Test these flows manually in the browser:

1. **Canvas renders**: full-screen gray canvas visible
2. **Upload image**: click Upload in toolbar → image appears on canvas
3. **Drag & drop image**: drag a JPG from Finder onto canvas → image appears
4. **Pan**: drag on empty canvas → viewport pans
5. **Zoom**: scroll wheel → zoom in/out centered on cursor
6. **Select tool**: click image → Transformer handles appear, drag to move, handles to resize
7. **Scale tool**: switch to Scale, click 2 points → distance input appears → enter value → scale set
8. **Measure tool**: switch to Measure, click points → distances appear → Enter to commit → measurement appears in SidePanel
9. **Polygon**: click points → click near first point → polygon closes with area
10. **SidePanel**: toggle open, see measurements, toggle visibility, delete
11. **Keyboard shortcuts**: V/M/S switch tools, Delete removes selection, Escape cancels, 0 resets zoom
12. **PDF import**: upload a PDF → page selector (if multi-page) → pages appear as images

- [ ] **Step 2: Fix any bugs found during smoke test**

Address issues one at a time. Common things to check:
- Click detection threshold feels right (5px)
- Zoom bounds work correctly
- Measurements recalculate on scale change
- SidePanel values update in real-time
- Image Transformer keeps aspect ratio

- [ ] **Step 3: Commit fixes**

```bash
git add -A
git commit -m "fix: address smoke test findings"
```

---

## Task 13: Final build verification

- [ ] **Step 1: Run production build**

```bash
npm run build
```

Expected: Build succeeds, no warnings about missing imports or unused variables.

- [ ] **Step 2: Test production build**

```bash
npm start
```

Verify app works correctly in production mode.

- [ ] **Step 3: Final commit if any changes needed**

```bash
git add -A
git commit -m "chore: final build verification cleanup"
```
