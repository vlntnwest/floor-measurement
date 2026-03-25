"use client";
import React from "react";
import { Group, Line, Circle, Label, Tag, Text } from "react-konva";
import { useMeasurement } from "../context/MeasurementContext";
import { distance, midpoint, centroid, polygonArea, perimeter } from "../utils/geometry";

function SegmentLabel({ p1, p2, scaleFactor, invScale }) {
  const mid = midpoint(p1, p2);
  const dist = distance(p1, p2);
  const realDist = scaleFactor ? (dist * scaleFactor).toFixed(1) : "—";
  return (
    <Label x={mid.x + 5} y={mid.y - 15} scaleX={invScale} scaleY={invScale}>
      <Tag fill="rgba(255,255,255,0.8)" cornerRadius={3} />
      <Text text={`${realDist} cm`} fontSize={14} fontStyle="bold" fill="#000" padding={3} />
    </Label>
  );
}

function MeasurementShape({ measurement, scaleFactor, invScale, isSelected, onSelect }) {
  const { points, type, visible } = measurement;
  if (!visible || points.length < 2) return null;

  const flatPoints = points.flatMap((p) => [p.x, p.y]);
  const closed = type === "polygon";

  return (
    <Group onClick={onSelect} onTap={onSelect}>
      <Line
        points={flatPoints}
        stroke={isSelected ? "#16a34a" : "#22c55e"}
        strokeWidth={isSelected ? 3 : 2}
        closed={closed}
        fill={closed ? "rgba(34,197,94,0.2)" : undefined}
      />
      {points.map((p, i) => (
        <Circle key={i} x={p.x} y={p.y} radius={6} fill="#22c55e" stroke="#fff" strokeWidth={2} />
      ))}
      {/* Segment labels */}
      {points.slice(1).map((p, i) => (
        <SegmentLabel key={`seg-${i}`} p1={points[i]} p2={p} scaleFactor={scaleFactor} invScale={invScale} />
      ))}
      {/* Closing segment label for polygons */}
      {closed && points.length > 2 && (
        <SegmentLabel p1={points[points.length - 1]} p2={points[0]} scaleFactor={scaleFactor} invScale={invScale} />
      )}
      {/* Area label for polygons */}
      {closed && scaleFactor && (() => {
        const c = centroid(points);
        const areaPx = polygonArea(points);
        const areaCm2 = areaPx * scaleFactor * scaleFactor;
        const areaM2 = (areaCm2 / 10000).toFixed(2);
        const perim = (perimeter(points) * scaleFactor).toFixed(1);
        return (
          <Label x={c.x} y={c.y} scaleX={invScale} scaleY={invScale}>
            <Tag fill="rgba(255,255,255,0.9)" cornerRadius={4} />
            <Text text={`${areaM2} m²\nP: ${perim} cm`} fontSize={16} fontStyle="bold" fill="#15803d" padding={5} align="center" />
          </Label>
        );
      })()}
    </Group>
  );
}

export default function MeasurementLayer() {
  const { state, dispatch } = useMeasurement();
  const { measurements, scale, selectedId, tool, viewport } = state;
  const invScale = 1 / (viewport.scaleX || 1);

  return (
    <>
      {measurements.map((m) => (
        <MeasurementShape
          key={m.id}
          measurement={m}
          scaleFactor={scale.factor}
          invScale={invScale}
          isSelected={selectedId === m.id}
          onSelect={(e) => {
            if (tool !== "select") return;
            e.cancelBubble = true;
            dispatch({ type: "SELECT", payload: m.id });
          }}
        />
      ))}
    </>
  );
}
