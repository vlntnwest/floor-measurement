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
  checkedIds: [],
  checkedSurfaceIds: [],
  sidePanelOpen: false,
};

// Actions that should be tracked in the undo/redo history
const HISTORY_ACTIONS = new Set([
  "ADD_ACTIVE_POINT",
  "CLEAR_ACTIVE_POINTS",
  "ADD_MEASUREMENT",
  "DELETE_MEASUREMENT",
  "TOGGLE_MEASUREMENT_VISIBILITY",
  "ADD_IMAGE",
  "UPDATE_IMAGE",
  "DELETE_IMAGE",
  "SET_SCALE",
  "CLEAR_SCALE",
  "RECALCULATE_MEASUREMENTS",
]);

const HISTORY_LIMIT = 50;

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

    // Checked measurements (multi-select in panel)
    case "TOGGLE_CHECK":
      return {
        ...state,
        checkedIds: state.checkedIds.includes(action.payload)
          ? state.checkedIds.filter((id) => id !== action.payload)
          : [...state.checkedIds, action.payload],
      };
    case "CLEAR_CHECKS":
      return { ...state, checkedIds: [] };

    // Checked surfaces (multi-select in panel)
    case "TOGGLE_SURFACE_CHECK":
      return {
        ...state,
        checkedSurfaceIds: state.checkedSurfaceIds.includes(action.payload)
          ? state.checkedSurfaceIds.filter((id) => id !== action.payload)
          : [...state.checkedSurfaceIds, action.payload],
      };
    case "CLEAR_SURFACE_CHECKS":
      return { ...state, checkedSurfaceIds: [] };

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
        checkedIds: state.checkedIds.filter((id) => id !== action.payload),
        checkedSurfaceIds: state.checkedSurfaceIds.filter((id) => id !== action.payload),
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

const historyInitialState = {
  past: [],
  present: initialState,
  future: [],
};

function historyReducer(historyState, action) {
  if (action.type === "UNDO") {
    if (historyState.past.length === 0) return historyState;
    const previous = historyState.past[historyState.past.length - 1];
    return {
      past: historyState.past.slice(0, -1),
      present: previous,
      future: [historyState.present, ...historyState.future],
    };
  }

  if (action.type === "REDO") {
    if (historyState.future.length === 0) return historyState;
    const next = historyState.future[0];
    return {
      past: [...historyState.past, historyState.present],
      present: next,
      future: historyState.future.slice(1),
    };
  }

  const newPresent = reducer(historyState.present, action);

  if (HISTORY_ACTIONS.has(action.type)) {
    return {
      past: [...historyState.past.slice(-HISTORY_LIMIT + 1), historyState.present],
      present: newPresent,
      future: [],
    };
  }

  return { ...historyState, present: newPresent };
}

export function MeasurementProvider({ children }) {
  const [historyState, dispatch] = useReducer(historyReducer, historyInitialState);

  const state = historyState.present;
  const canUndo = historyState.past.length > 0;
  const canRedo = historyState.future.length > 0;

  const value = { state, dispatch, canUndo, canRedo };

  return (
    <MeasurementContext.Provider value={value}>
      {children}
    </MeasurementContext.Provider>
  );
}
