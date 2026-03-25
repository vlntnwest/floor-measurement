"use client";
import React from "react";
import { Circle, Line, Label, Tag, Text } from "react-konva";
import { useMeasurement } from "../context/MeasurementContext";
import { distance, midpoint } from "../utils/geometry";

export default function ActivePointsLayer() {
  const { state } = useMeasurement();
  const { activePoints, tool, scale, viewport } = state;
  const invScale = 1 / (viewport.scaleX || 1);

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
          <Label key={`label-${i}`} x={mid.x + 5} y={mid.y - 15} scaleX={invScale} scaleY={invScale}>
            <Tag fill="rgba(255,255,255,0.8)" cornerRadius={3} />
            <Text text={`${dist} cm`} fontSize={14} fontStyle="bold" fill="#000" padding={3} />
          </Label>
        );
      })}
    </>
  );
}
