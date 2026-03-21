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
