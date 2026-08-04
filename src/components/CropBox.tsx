"use client";

import { forwardRef, useCallback, useRef } from "react";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const MIN_SIZE = 0.02;

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

type DragMode = "move" | "nw" | "ne" | "sw" | "se" | "n" | "s" | "e" | "w";

interface DragState {
  mode: DragMode;
  startRect: Rect;
  startX: number;
  startY: number;
  containerW: number;
  containerH: number;
}

interface CropBoxProps {
  rect: Rect;
  onChange: (rect: Rect) => void;
  selected: boolean;
  label: string;
  onSelect: () => void;
  containerRef: React.RefObject<HTMLDivElement | null>;
  color?: string;
  children?: React.ReactNode;
}

const CropBox = forwardRef<HTMLDivElement, CropBoxProps>(function CropBox(
  { rect, onChange, selected, label, onSelect, containerRef, color = "#818cf8", children },
  ref
) {
  const dragState = useRef<DragState | null>(null);

  const handlePointerMove = useCallback(
    (e: PointerEvent) => {
      const drag = dragState.current;
      if (!drag) return;
      const dx = (e.clientX - drag.startX) / drag.containerW;
      const dy = (e.clientY - drag.startY) / drag.containerH;
      const { x: sx, y: sy, w: sw, h: sh } = drag.startRect;
      let x = sx;
      let y = sy;
      let w = sw;
      let h = sh;

      if (drag.mode === "move") {
        x = clamp(sx + dx, 0, 1 - sw);
        y = clamp(sy + dy, 0, 1 - sh);
      } else if (drag.mode === "se") {
        w = clamp(sw + dx, MIN_SIZE, 1 - sx);
        h = clamp(sh + dy, MIN_SIZE, 1 - sy);
      } else if (drag.mode === "sw") {
        const newX = clamp(sx + dx, 0, sx + sw - MIN_SIZE);
        w = sx + sw - newX;
        x = newX;
        h = clamp(sh + dy, MIN_SIZE, 1 - sy);
      } else if (drag.mode === "ne") {
        w = clamp(sw + dx, MIN_SIZE, 1 - sx);
        const newY = clamp(sy + dy, 0, sy + sh - MIN_SIZE);
        h = sy + sh - newY;
        y = newY;
      } else if (drag.mode === "nw") {
        const newX = clamp(sx + dx, 0, sx + sw - MIN_SIZE);
        w = sx + sw - newX;
        x = newX;
        const newY = clamp(sy + dy, 0, sy + sh - MIN_SIZE);
        h = sy + sh - newY;
        y = newY;
      } else if (drag.mode === "n") {
        const newY = clamp(sy + dy, 0, sy + sh - MIN_SIZE);
        h = sy + sh - newY;
        y = newY;
      } else if (drag.mode === "s") {
        h = clamp(sh + dy, MIN_SIZE, 1 - sy);
      } else if (drag.mode === "w") {
        const newX = clamp(sx + dx, 0, sx + sw - MIN_SIZE);
        w = sx + sw - newX;
        x = newX;
      } else if (drag.mode === "e") {
        w = clamp(sw + dx, MIN_SIZE, 1 - sx);
      }

      onChange({ x, y, w, h });
    },
    [onChange]
  );

  const handlePointerUp = useCallback(() => {
    dragState.current = null;
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerup", handlePointerUp);
  }, [handlePointerMove]);

  function startDrag(e: React.PointerEvent, mode: DragMode) {
    e.preventDefault();
    e.stopPropagation();
    onSelect();
    const containerRect = containerRef.current?.getBoundingClientRect();
    if (!containerRect) return;
    dragState.current = {
      mode,
      startRect: rect,
      startX: e.clientX,
      startY: e.clientY,
      containerW: containerRect.width,
      containerH: containerRect.height,
    };
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
  }

  const handleStyle: React.CSSProperties = {
    position: "absolute",
    width: 10,
    height: 10,
    borderRadius: 2,
    background: color,
    border: "1.5px solid white",
    boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
  };

  return (
    <div
      ref={ref}
      onPointerDown={(e) => startDrag(e, "move")}
      className="absolute"
      style={{
        left: `${rect.x * 100}%`,
        top: `${rect.y * 100}%`,
        width: `${rect.w * 100}%`,
        height: `${rect.h * 100}%`,
        border: `2px solid ${color}`,
        backgroundColor: selected ? `${color}22` : "transparent",
        cursor: "move",
        boxSizing: "border-box",
        zIndex: selected ? 20 : 10,
      }}
    >
      <span
        className="absolute -top-5 left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
        style={{ background: color }}
      >
        {label}
      </span>

      {selected && (
        <>
          {/* Corners — resize width and height together */}
          <div style={{ ...handleStyle, left: -5, top: -5, cursor: "nwse-resize" }} onPointerDown={(e) => startDrag(e, "nw")} />
          <div style={{ ...handleStyle, right: -5, top: -5, cursor: "nesw-resize" }} onPointerDown={(e) => startDrag(e, "ne")} />
          <div style={{ ...handleStyle, left: -5, bottom: -5, cursor: "nesw-resize" }} onPointerDown={(e) => startDrag(e, "sw")} />
          <div style={{ ...handleStyle, right: -5, bottom: -5, cursor: "nwse-resize" }} onPointerDown={(e) => startDrag(e, "se")} />
          {/* Edges — resize only height (top/bottom) or only width (left/right) */}
          <div style={{ ...handleStyle, left: "50%", top: -5, transform: "translateX(-50%)", cursor: "ns-resize" }} onPointerDown={(e) => startDrag(e, "n")} />
          <div style={{ ...handleStyle, left: "50%", bottom: -5, transform: "translateX(-50%)", cursor: "ns-resize" }} onPointerDown={(e) => startDrag(e, "s")} />
          <div style={{ ...handleStyle, top: "50%", left: -5, transform: "translateY(-50%)", cursor: "ew-resize" }} onPointerDown={(e) => startDrag(e, "w")} />
          <div style={{ ...handleStyle, top: "50%", right: -5, transform: "translateY(-50%)", cursor: "ew-resize" }} onPointerDown={(e) => startDrag(e, "e")} />
        </>
      )}

      {children}
    </div>
  );
});

export default CropBox;
