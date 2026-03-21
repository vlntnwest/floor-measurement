"use client";
import React, { createContext, useContext, useReducer } from "react";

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
