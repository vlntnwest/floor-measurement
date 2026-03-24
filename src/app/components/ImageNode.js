"use client";
import React, { useRef, useEffect, useState } from "react";
import { Image as KonvaImage, Transformer } from "react-konva";
import { useMeasurement } from "../context/MeasurementContext";

const CLICK_THRESHOLD = 5;

export default function ImageNode({ imageData }) {
  const { state, dispatch } = useMeasurement();
  const imageRef = useRef(null);
  const transformerRef = useRef(null);
  const mouseDownPosRef = useRef(null);
  const [image, setImage] = useState(null);
  const isSelected = state.selectedId === imageData.id;
  const isSelectTool = state.tool === "select";

  // Load the image element
  useEffect(() => {
    const img = new window.Image();
    img.src = imageData.src;
    img.onload = () => setImage(img);
  }, [imageData.src]);

  // Attach transformer when selected
  useEffect(() => {
    if (isSelected && isSelectTool && transformerRef.current && imageRef.current) {
      transformerRef.current.nodes([imageRef.current]);
      transformerRef.current.getLayer().batchDraw();
    }
  }, [isSelected, isSelectTool]);

  const handleMouseDown = (e) => {
    const pos = e.target.getStage().getPointerPosition();
    mouseDownPosRef.current = { x: pos.x, y: pos.y };
  };

  const handleSelect = (e) => {
    if (!isSelectTool) return;
    const stage = e.target.getStage();
    const pos = stage.getPointerPosition();
    if (mouseDownPosRef.current) {
      const dx = pos.x - mouseDownPosRef.current.x;
      const dy = pos.y - mouseDownPosRef.current.y;
      if (Math.sqrt(dx * dx + dy * dy) > CLICK_THRESHOLD) return;
    }
    e.cancelBubble = true;
    dispatch({ type: "SELECT", payload: imageData.id });
  };

  const handleDragEnd = (e) => {
    dispatch({
      type: "UPDATE_IMAGE",
      payload: {
        id: imageData.id,
        x: e.target.x(),
        y: e.target.y(),
      },
    });
  };

  const handleTransformEnd = () => {
    const node = imageRef.current;
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();

    // Reset scale to 1 and apply to width/height instead
    node.scaleX(1);
    node.scaleY(1);

    dispatch({
      type: "UPDATE_IMAGE",
      payload: {
        id: imageData.id,
        x: node.x(),
        y: node.y(),
        width: Math.max(5, node.width() * scaleX),
        height: Math.max(5, node.height() * scaleY),
      },
    });
  };

  if (!image) return null;

  return (
    <>
      <KonvaImage
        ref={imageRef}
        image={image}
        x={imageData.x}
        y={imageData.y}
        width={imageData.width}
        height={imageData.height}
        draggable={isSelectTool && isSelected}
        onMouseDown={handleMouseDown}
        onClick={handleSelect}
        onTap={handleSelect}
        onDragEnd={handleDragEnd}
        onTransformEnd={handleTransformEnd}
      />
      {isSelected && isSelectTool && (
        <Transformer
          ref={transformerRef}
          keepRatio={true}
          boundBoxFunc={(oldBox, newBox) => {
            if (newBox.width < 5 || newBox.height < 5) return oldBox;
            return newBox;
          }}
        />
      )}
    </>
  );
}
