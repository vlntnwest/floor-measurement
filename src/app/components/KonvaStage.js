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
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });

  // Resize handler
  useEffect(() => {
    setStageSize({ width: window.innerWidth, height: window.innerHeight });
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
