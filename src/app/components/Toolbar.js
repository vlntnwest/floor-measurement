"use client";
import React, { useRef } from "react";
import { useMeasurement } from "../context/MeasurementContext";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const tools = [
  { id: "select", label: "Select", shortcut: "V" },
  { id: "measure", label: "Measure", shortcut: "M" },
  { id: "scale", label: "Scale", shortcut: "S" },
];

export default function Toolbar({ onFileDrop }) {
  const { state, dispatch, canUndo, canRedo } = useMeasurement();
  const { tool, viewport } = state;
  const fileInputRef = useRef(null);

  const zoomPercent = Math.round(viewport.scaleX * 100);

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0 && onFileDrop) onFileDrop(files);
    e.target.value = "";
  };

  const handleResetZoom = () => {
    dispatch({ type: "SET_VIEWPORT", payload: { x: 0, y: 0, scaleX: 1, scaleY: 1 } });
  };

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-1 px-2 py-1.5 rounded-full bg-slate-900/90 backdrop-blur-md border border-slate-700 shadow-xl shadow-black/40">
      <div className="flex items-center gap-0.5">
        {tools.map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={tool === t.id ? "default" : "ghost"}
            className={cn(
              "h-7 px-3 text-xs font-semibold rounded-full",
              tool === t.id
                ? "bg-blue-500 text-white hover:bg-blue-600 shadow-md shadow-blue-500/30"
                : "text-slate-300 hover:text-white hover:bg-slate-700"
            )}
            onClick={() => dispatch({ type: "SET_TOOL", payload: t.id })}
            title={`${t.label} (${t.shortcut})`}
          >
            {t.label}
          </Button>
        ))}
      </div>

      <Separator orientation="vertical" className="h-5 mx-1 bg-slate-700" />

      <Button
        size="sm"
        variant="ghost"
        className="h-7 px-3 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-700 rounded-full"
        onClick={() => fileInputRef.current?.click()}
        title="Upload image or PDF"
      >
        Upload
      </Button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,application/pdf"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      <Separator orientation="vertical" className="h-5 mx-1 bg-slate-700" />

      <Button
        size="sm"
        variant="ghost"
        className={cn(
          "h-7 px-2.5 text-xs font-semibold rounded-full",
          canUndo
            ? "text-slate-300 hover:text-white hover:bg-slate-700"
            : "text-slate-600 cursor-not-allowed"
        )}
        onClick={() => canUndo && dispatch({ type: "UNDO" })}
        title="Annuler (Ctrl+Z)"
        disabled={!canUndo}
      >
        ↩
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className={cn(
          "h-7 px-2.5 text-xs font-semibold rounded-full",
          canRedo
            ? "text-slate-300 hover:text-white hover:bg-slate-700"
            : "text-slate-600 cursor-not-allowed"
        )}
        onClick={() => canRedo && dispatch({ type: "REDO" })}
        title="Rétablir (Ctrl+Shift+Z)"
        disabled={!canRedo}
      >
        ↪
      </Button>

      <Separator orientation="vertical" className="h-5 mx-1 bg-slate-700" />

      <Button
        size="sm"
        variant="ghost"
        className="h-7 px-3 text-xs font-mono font-semibold text-slate-400 hover:text-white hover:bg-slate-700 rounded-full tabular-nums"
        onClick={handleResetZoom}
        title="Reset zoom (0)"
      >
        {zoomPercent}%
      </Button>
    </div>
  );
}
