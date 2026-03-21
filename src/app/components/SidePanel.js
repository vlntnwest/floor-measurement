"use client";
import React from "react";
import { useMeasurement } from "../context/MeasurementContext";

export default function SidePanel() {
  const { state, dispatch } = useMeasurement();
  const { sidePanelOpen, scale, measurements, selectedId, images } = state;

  const selectedImage = images.find((img) => img.id === selectedId);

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
            <p style={{ fontSize: 13, color: "#4b5563" }}>
              No scale set. Use the Scale tool to calibrate.
            </p>
          )}
        </div>

        {/* Measurements section */}
        <div className="side-panel-section">
          <h3>Measurements ({measurements.length})</h3>
          {measurements.length === 0 ? (
            <p style={{ fontSize: 13, color: "#4b5563" }}>No measurements yet.</p>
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
                      👁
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
                  <label style={{ color: "#4b5563", fontWeight: 500 }}>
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
