"use client";
import React, { useCallback, useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { Layer } from "react-konva";
import { useMeasurement } from "./context/MeasurementContext";
import KonvaStage from "./components/KonvaStage";
import ImageNode from "./components/ImageNode";
import MeasurementLayer from "./components/MeasurementLayer";
import ActivePointsLayer from "./components/ActivePointsLayer";
import ScaleReferenceLine from "./components/ScaleReferenceLine";
import Toolbar from "./components/Toolbar";
import SidePanel from "./components/SidePanel";
const PdfPageSelector = dynamic(() => import("./components/PdfPageSelector"), { ssr: false });
import { distance, pathLength, polygonArea } from "./utils/geometry";

let idCounter = 0;
function nextId(prefix) {
  return `${prefix}-${++idCounter}-${Date.now()}`;
}

export default function App() {
  const { state, dispatch, canUndo, canRedo } = useMeasurement();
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

      // Undo: Ctrl+Z
      if (e.key.toLowerCase() === "z" && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        e.preventDefault();
        if (canUndo) dispatch({ type: "UNDO" });
        return;
      }
      // Redo: Ctrl+Shift+Z or Ctrl+Y
      if (
        ((e.key.toLowerCase() === "z" && e.shiftKey) || e.key.toLowerCase() === "y") &&
        (e.ctrlKey || e.metaKey)
      ) {
        e.preventDefault();
        if (canRedo) dispatch({ type: "REDO" });
        return;
      }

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
  }, [dispatch, finishMeasurement, state.selectedId, images, canUndo, canRedo]);

  return (
    <div ref={containerRef} className="w-screen h-screen overflow-hidden bg-slate-950">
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
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[200]">
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-6 w-[360px] shadow-2xl shadow-black/60">
            <h3 className="text-sm font-bold text-slate-100 mb-1">Reference distance</h3>
            <p className="text-xs text-slate-400 mb-4">Enter the real-world length of the line you just drew.</p>
            <div className="flex gap-2">
              <input
                type="number"
                value={scaleInput}
                onChange={(e) => setScaleInput(e.target.value)}
                placeholder="Distance in cm"
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && confirmScale()}
                className="flex-1 h-9 bg-slate-800 border border-slate-600 rounded-lg px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50"
              />
              <button
                onClick={confirmScale}
                className="h-9 px-4 bg-blue-500 hover:bg-blue-600 text-white text-sm font-semibold rounded-lg transition-colors shadow-md shadow-blue-500/30"
              >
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
