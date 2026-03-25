"use client";
import React from "react";
import { Line, Circle, Label, Tag, Text } from "react-konva";
import { useMeasurement } from "../context/MeasurementContext";

export default function ScaleReferenceLine() {
  const { state } = useMeasurement();
  const { scale, viewport } = state;
  const invScale = 1 / (viewport.scaleX || 1);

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
      <Label x={midX + 5} y={midY - 20} scaleX={invScale} scaleY={invScale}>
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
