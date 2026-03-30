"use client";
import React, { useState } from "react";
import { useMeasurement } from "../context/MeasurementContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Eye, Ratio, X } from "lucide-react";

export default function SidePanel() {
  const { state, dispatch } = useMeasurement();
  const { sidePanelOpen, scale, measurements, selectedId, checkedIds, checkedSurfaceIds, images } = state;

  const checkedLineMeasurements = measurements.filter(
    (m) => checkedIds.includes(m.id) && m.type !== "polygon"
  );
  const checkedTotal = checkedLineMeasurements.reduce((sum, m) => sum + (m.value || 0), 0);

  const checkedSurfaceMeasurements = measurements.filter(
    (m) => checkedSurfaceIds.includes(m.id) && m.type === "polygon"
  );
  const checkedSurfaceTotal = checkedSurfaceMeasurements.reduce((sum, m) => sum + (m.value || 0), 0);
  const [lockAspectRatio, setLockAspectRatio] = useState(true);

  const selectedImage = images.find((img) => img.id === selectedId);

  const togglePanel = () => dispatch({ type: "TOGGLE_SIDE_PANEL" });

  const handleImagePropChange = (prop, value) => {
    if (!selectedImage) return;
    const numValue = parseFloat(value);
    if (isNaN(numValue)) return;

    if (lockAspectRatio && (prop === "width" || prop === "height")) {
      const ratio = selectedImage.naturalW / selectedImage.naturalH;
      if (prop === "width") {
        dispatch({ type: "UPDATE_IMAGE", payload: { id: selectedImage.id, width: numValue, height: Math.round(numValue / ratio) } });
      } else {
        dispatch({ type: "UPDATE_IMAGE", payload: { id: selectedImage.id, height: numValue, width: Math.round(numValue * ratio) } });
      }
      return;
    }

    dispatch({ type: "UPDATE_IMAGE", payload: { id: selectedImage.id, [prop]: numValue } });
  };

  return (
    <>
      {/* Toggle tab */}
      <button
        className={cn(
          "fixed top-1/2 -translate-y-1/2 z-[91] w-6 h-12 flex items-center justify-center",
          "bg-slate-800 border border-slate-700 border-r-0 rounded-l-md",
          "text-slate-400 hover:text-white hover:bg-slate-700",
          "text-xs font-semibold transition-all duration-250 shadow-lg",
          sidePanelOpen ? "right-[280px]" : "right-0"
        )}
        style={{ transition: "right 0.25s ease" }}
        onClick={togglePanel}
        aria-label="Toggle side panel"
      >
        {sidePanelOpen ? "›" : "‹"}
      </button>

      {/* Panel */}
      <div
        className={cn(
          "fixed top-0 right-0 w-[280px] h-screen z-[90]",
          "bg-slate-900 border-l border-slate-700",
          "flex flex-col overflow-hidden",
          "shadow-2xl shadow-black/50",
          "side-panel-transition panel-scroll",
          sidePanelOpen ? "translate-x-0" : "translate-x-full"
        )}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-700 shrink-0">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">Properties</h2>
        </div>

        <div className="flex-1 overflow-y-auto panel-scroll px-4 py-3 space-y-5">
          {/* Scale section */}
          <section>
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-2">Scale</h3>
            {scale.factor ? (
              <div className="bg-slate-800 rounded-lg p-3 space-y-2 border border-slate-700">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] text-slate-400 uppercase tracking-wide">Factor</span>
                  <span className="text-xs font-mono font-semibold text-emerald-400">
                    {scale.factor.toFixed(4)} cm/px
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[11px] text-slate-400 uppercase tracking-wide">Reference</span>
                  <span className="text-xs font-mono font-semibold text-slate-200">{scale.realDistance} cm</span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full h-7 mt-1 text-xs border-slate-600 bg-transparent text-slate-300 hover:bg-slate-700 hover:text-white hover:border-slate-500"
                  onClick={() => {
                    dispatch({ type: "CLEAR_SCALE" });
                    dispatch({ type: "SET_TOOL", payload: "scale" });
                  }}
                >
                  Recalibrate
                </Button>
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                No scale set. Use the <span className="text-slate-300 font-semibold">Scale</span> tool to calibrate.
              </p>
            )}
          </section>

          <Separator className="bg-slate-800" />

          {/* Measurements section */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-500">Measurements</h3>
              {measurements.length > 0 && (
                <Badge
                  variant="secondary"
                  className="h-4 px-1.5 text-[10px] bg-slate-700 text-slate-300 border-0"
                >
                  {measurements.length}
                </Badge>
              )}
            </div>

            {measurements.length === 0 ? (
              <p className="text-xs text-slate-500">No measurements yet.</p>
            ) : (
              <div className="space-y-1">
                {measurements.map((m) => {
                  const isChecked = checkedIds.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      onClick={() => dispatch({ type: "SELECT", payload: m.id })}
                      className={cn(
                        "flex items-center justify-between px-2 py-2 rounded-lg cursor-pointer",
                        "border transition-all",
                        selectedId === m.id
                          ? "bg-blue-500/10 border-blue-500/40 text-blue-300"
                          : "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-750 hover:border-slate-600"
                      )}
                    >
                      {/* Checkbox */}
                      {m.type !== "polygon" && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({ type: "TOGGLE_CHECK", payload: m.id });
                          }}
                          className={cn(
                            "w-4 h-4 rounded border shrink-0 mr-2 flex items-center justify-center transition-colors",
                            isChecked
                              ? "bg-blue-500 border-blue-500 text-white"
                              : "border-slate-600 bg-transparent hover:border-slate-400"
                          )}
                          title="Sélectionner pour cumul"
                        >
                          {isChecked && <span className="text-[9px] font-bold leading-none">✓</span>}
                        </button>
                      )}
                      {m.type === "polygon" && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({ type: "TOGGLE_SURFACE_CHECK", payload: m.id });
                          }}
                          className={cn(
                            "w-4 h-4 rounded border shrink-0 mr-2 flex items-center justify-center transition-colors",
                            checkedSurfaceIds.includes(m.id)
                              ? "bg-emerald-500 border-emerald-500 text-white"
                              : "border-slate-600 bg-transparent hover:border-slate-400"
                          )}
                          title="Sélectionner pour cumul surfaces"
                        >
                          {checkedSurfaceIds.includes(m.id) && <span className="text-[9px] font-bold leading-none">✓</span>}
                        </button>
                      )}

                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div
                          className={cn(
                            "w-1.5 h-1.5 rounded-full shrink-0",
                            m.type === "polygon" ? "bg-emerald-400" : "bg-blue-400"
                          )}
                        />
                        <span className="text-xs font-mono font-semibold tabular-nums">
                          {m.type === "polygon"
                            ? `${scale.factor ? m.value.toFixed(2) : "—"} m²`
                            : `${scale.factor ? m.value.toFixed(1) : "—"} cm`}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({ type: "TOGGLE_MEASUREMENT_VISIBILITY", payload: m.id });
                          }}
                          className={cn(
                            "w-6 h-6 flex items-center justify-center rounded text-sm transition-opacity",
                            "hover:bg-slate-600",
                            m.visible ? "opacity-100" : "opacity-30"
                          )}
                          title="Toggle visibility"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({ type: "DELETE_MEASUREMENT", payload: m.id });
                          }}
                          className="w-6 h-6 flex items-center justify-center rounded text-red-400 hover:bg-red-500/20 hover:text-red-300 transition-colors font-bold text-base leading-none"
                          title="Delete measurement"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Cumulative length total */}
                {checkedIds.length > 0 && (
                  <div className="mt-2 bg-blue-500/10 border border-blue-500/30 rounded-lg px-3 py-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-blue-400 uppercase tracking-wide font-bold mb-0.5">
                          Total longueurs ({checkedIds.length} sélectionnée{checkedIds.length > 1 ? "s" : ""})
                        </p>
                        <p className="text-sm font-mono font-bold text-blue-200 tabular-nums">
                          {scale.factor ? checkedTotal.toFixed(1) : "—"} cm
                        </p>
                      </div>
                      <button
                        onClick={() => dispatch({ type: "CLEAR_CHECKS" })}
                        className="w-6 h-6 flex items-center justify-center rounded text-blue-400 hover:bg-blue-500/20 hover:text-blue-200 transition-colors"
                        title="Tout décocher"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                )}

                {/* Cumulative surface total */}
                {checkedSurfaceIds.length > 0 && (
                  <div className="mt-2 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-emerald-400 uppercase tracking-wide font-bold mb-0.5">
                          Total surfaces ({checkedSurfaceIds.length} sélectionnée{checkedSurfaceIds.length > 1 ? "s" : ""})
                        </p>
                        <p className="text-sm font-mono font-bold text-emerald-200 tabular-nums">
                          {scale.factor ? checkedSurfaceTotal.toFixed(2) : "—"} m²
                        </p>
                      </div>
                      <button
                        onClick={() => dispatch({ type: "CLEAR_SURFACE_CHECKS" })}
                        className="w-6 h-6 flex items-center justify-center rounded text-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-200 transition-colors"
                        title="Tout décocher"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Selected image properties */}
          {selectedImage && (
            <>
              <Separator className="bg-slate-800" />
              <section>
                <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-2">Image</h3>
                <div className="bg-slate-800 rounded-lg p-3 border border-slate-700">
                  <div className="grid grid-cols-[36px_1fr] gap-x-2 gap-y-2 items-center">
                    {["x", "y"].map((prop) => (
                      <React.Fragment key={prop}>
                        <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                          {prop.toUpperCase()}
                        </label>
                        <Input
                          type="number"
                          value={Math.round(selectedImage[prop])}
                          onChange={(e) => handleImagePropChange(prop, e.target.value)}
                          className="h-7 text-xs font-mono bg-slate-900 border-slate-600 text-slate-200 focus-visible:ring-blue-500/50 focus-visible:border-blue-500"
                        />
                      </React.Fragment>
                    ))}
                  </div>

                  <div className="mt-2 flex items-center gap-2">
                    {/* W / H inputs */}
                    <div className="flex-1 grid grid-cols-[36px_1fr] gap-x-2 gap-y-2 items-center">
                      {["width", "height"].map((prop) => (
                        <React.Fragment key={prop}>
                          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                            {prop === "width" ? "W" : "H"}
                          </label>
                          <Input
                            type="number"
                            value={Math.round(selectedImage[prop])}
                            onChange={(e) => handleImagePropChange(prop, e.target.value)}
                            className="h-7 text-xs font-mono bg-slate-900 border-slate-600 text-slate-200 focus-visible:ring-blue-500/50 focus-visible:border-blue-500"
                          />
                        </React.Fragment>
                      ))}
                    </div>

                    {/* Lock button */}
                    <button
                      onClick={() => setLockAspectRatio((v) => !v)}
                      title={lockAspectRatio ? "Unlock aspect ratio" : "Lock aspect ratio"}
                      className={cn(
                        "w-7 h-7 flex items-center justify-center rounded border transition-colors shrink-0",
                        lockAspectRatio
                          ? "bg-blue-500/20 border-blue-500 text-blue-400"
                          : "bg-slate-700 border-slate-600 text-slate-400 hover:border-slate-500 hover:text-slate-200"
                      )}
                    >
                      <Ratio size={13} />
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </>
  );
}
