"use client";

import { useEffect, useRef, useState } from "react";
import { diffusionFillMask } from "@/lib/inpaintComposite";

const DEFAULT_BRUSH = 24;
const MIN_BRUSH = 4;
const MAX_BRUSH = 100;

export default function EraserCanvas({
  imageUrl,
  filename,
  onCommit,
  onCancel,
}: {
  imageUrl: string;
  filename: string;
  onCommit: (file: File) => void;
  onCancel: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  // Offscreen — never rendered. Accumulates the current heal stroke's coverage (as opaque
  // white) so it can be read back as a mask once the pointer lifts.
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceBitmapRef = useRef<ImageBitmap | null>(null);
  const drawingRef = useRef(false);
  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH);
  const [ready, setReady] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  // "paint" lays down a solid color instead of cutting to transparent — for patching a spot
  // back into a flat background or gradient rather than punching a hole in it. "heal" instead
  // regenerates that patch automatically from the surrounding background once the stroke ends,
  // via the same harmonic fill the Clean step uses — no color picking required, and it holds up
  // on gradients where a single flat paint color would look wrong.
  const [mode, setMode] = useState<"erase" | "paint" | "heal">("erase");
  const [paintColor, setPaintColor] = useState<string | null>(null);
  // Armed by the eyedropper button — the next canvas click samples a pixel instead of
  // starting a brush stroke.
  const [picking, setPicking] = useState(false);
  // The canvas's actual pixel buffer (bitmap.width/height) is almost never the same as its
  // rendered CSS size — small crops especially would otherwise render tiny and undersized.
  // This is that rendered size, computed once the image loads (contain-fit, upscaling
  // allowed), and everything below (brush cursor, pointer math) converts through it rather
  // than assuming a 1:1 pixel match.
  const [displaySize, setDisplaySize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(imageUrl);
      const blob = await res.blob();
      const bitmap = await createImageBitmap(blob);
      if (cancelled) return;
      sourceBitmapRef.current = bitmap;
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(bitmap, 0, 0);

      if (!maskCanvasRef.current) maskCanvasRef.current = document.createElement("canvas");
      maskCanvasRef.current.width = bitmap.width;
      maskCanvasRef.current.height = bitmap.height;
      const overlay = overlayCanvasRef.current;
      if (overlay) {
        overlay.width = bitmap.width;
        overlay.height = bitmap.height;
      }

      const container = containerRef.current;
      if (container) {
        const scale = Math.min(container.clientWidth / bitmap.width, container.clientHeight / bitmap.height);
        setDisplaySize({ w: bitmap.width * scale, h: bitmap.height * scale });
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  function resetToOriginal() {
    const canvas = canvasRef.current;
    const bitmap = sourceBitmapRef.current;
    if (!canvas || !bitmap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0);
    maskCanvasRef.current?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    overlayCanvasRef.current?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
  }

  // Converts a pointer event into canvas-pixel-buffer coordinates using the canvas's own
  // bounding box — this is the actual rendered box, so it's correct regardless of how (or
  // whether) the canvas is centered inside a larger container.
  function canvasPointFromEvent(e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    return { x: relX * canvas.width, y: relY * canvas.height };
  }

  function brushAt(x: number, y: number) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    ctx.save();
    if (mode === "paint" && paintColor) {
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = paintColor;
    } else {
      ctx.globalCompositeOperation = "destination-out";
    }
    ctx.beginPath();
    ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Marks the brush's footprint on the (invisible) mask canvas and mirrors it as a translucent
  // highlight on the overlay canvas — the actual pixels underneath aren't touched until the
  // stroke ends, since the fill needs the *whole* marked shape to seed and relax against.
  function healMarkAt(x: number, y: number) {
    const maskCtx = maskCanvasRef.current?.getContext("2d");
    if (maskCtx) {
      maskCtx.fillStyle = "#fff";
      maskCtx.beginPath();
      maskCtx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      maskCtx.fill();
    }
    const overlayCtx = overlayCanvasRef.current?.getContext("2d");
    if (overlayCtx) {
      overlayCtx.fillStyle = "rgba(20, 184, 166, 0.45)";
      overlayCtx.beginPath();
      overlayCtx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      overlayCtx.fill();
    }
  }

  // Runs once per stroke, on release: reads back the accumulated mask, regenerates that exact
  // shape from its surrounding pixels via the same harmonic fill the Clean step uses, and
  // writes the result onto the real canvas. Then clears the mask/overlay for the next stroke.
  function commitHeal() {
    const canvas = canvasRef.current;
    const maskCanvas = maskCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    const maskCtx = maskCanvas?.getContext("2d");
    const overlayCtx = overlayCanvasRef.current?.getContext("2d");
    if (canvas && ctx && maskCanvas && maskCtx) {
      const maskAlpha = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height).data;
      const mask = new Uint8Array(maskCanvas.width * maskCanvas.height);
      let any = false;
      for (let i = 0; i < mask.length; i++) {
        if (maskAlpha[i * 4 + 3] > 10) {
          mask[i] = 1;
          any = true;
        }
      }
      if (any) {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        diffusionFillMask(imageData, mask);
        ctx.putImageData(imageData, 0, 0);
      }
      maskCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
    }
    overlayCtx?.clearRect(0, 0, overlayCtx.canvas.width, overlayCtx.canvas.height);
  }

  // Reads the single pixel under the click and adopts it as the paint color — an eyedropper
  // so "erase" can patch a spot back into the surrounding flat color/gradient instead of
  // leaving a transparent hole.
  function sampleColorAt(x: number, y: number) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const px = Math.max(0, Math.min(canvas.width - 1, Math.round(x)));
    const py = Math.max(0, Math.min(canvas.height - 1, Math.round(y)));
    const [r, g, b] = ctx.getImageData(px, py, 1, 1).data;
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    setPaintColor(hex);
    setMode("paint");
    setPicking(false);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.preventDefault();
    const p = canvasPointFromEvent(e);
    if (picking) {
      if (p) sampleColorAt(p.x, p.y);
      return;
    }
    // Capture keeps the drag tracked even if the pointer leaves the canvas mid-stroke. Wrapped
    // defensively — an exception here would otherwise abort the erase below it entirely.
    try {
      (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
    } catch {
      // no-op — erasing still works without capture, it just won't track past the canvas edge.
    }
    drawingRef.current = true;
    if (p) {
      setCursorPos(p);
      if (mode === "heal") healMarkAt(p.x, p.y);
      else brushAt(p.x, p.y);
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const p = canvasPointFromEvent(e);
    if (p) setCursorPos(p);
    if (!drawingRef.current || !p) return;
    if (mode === "heal") healMarkAt(p.x, p.y);
    else brushAt(p.x, p.y);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    drawingRef.current = false;
    try {
      (e.target as HTMLCanvasElement).releasePointerCapture(e.pointerId);
    } catch {
      // no-op
    }
    if (mode === "heal") commitHeal();
  }

  async function handleDone() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return;
    onCommit(new File([blob], filename, { type: "image/png" }));
  }

  // Brush cursor size/position in the same rendered-CSS-pixel space as `displaySize`, derived
  // from the canvas-pixel-buffer values by the single display scale factor.
  const scale = displaySize && canvasRef.current ? displaySize.w / canvasRef.current.width : 1;

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={containerRef}
        className="relative flex h-[260px] items-center justify-center overflow-hidden rounded-lg border border-[#e4e4e7]"
        style={{
          backgroundImage:
            "linear-gradient(45deg, #e4e4e7 25%, transparent 25%), linear-gradient(-45deg, #e4e4e7 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e4e4e7 75%), linear-gradient(-45deg, transparent 75%, #e4e4e7 75%)",
          backgroundSize: "12px 12px",
          backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0px",
          backgroundColor: "#ffffff",
        }}
      >
        {!ready && <p className="text-[11px] text-[#a3a3a3]">Loading…</p>}
        {/* Sized exactly to the canvas's rendered box — the only positioning context for the
            brush cursor below, so it can never drift relative to a centering parent. */}
        <div className="relative" style={displaySize ? { width: displaySize.w, height: displaySize.h } : undefined}>
          <canvas
            ref={canvasRef}
            className="block touch-none"
            style={{
              cursor: picking ? "crosshair" : "none",
              visibility: ready ? "visible" : "hidden",
              width: displaySize ? `${displaySize.w}px` : undefined,
              height: displaySize ? `${displaySize.h}px` : undefined,
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => setCursorPos(null)}
          />
          {/* Live "will be regenerated" highlight for the heal brush — the real pixels
              underneath aren't touched until the stroke ends and commitHeal() runs. */}
          <canvas
            ref={overlayCanvasRef}
            className="pointer-events-none absolute inset-0 block"
            style={{
              visibility: ready ? "visible" : "hidden",
              width: displaySize ? `${displaySize.w}px` : undefined,
              height: displaySize ? `${displaySize.h}px` : undefined,
            }}
          />
          {ready && !picking && cursorPos && (
            <div
              className="pointer-events-none absolute rounded-full border-2"
              style={{
                width: brushSize * scale,
                height: brushSize * scale,
                left: cursorPos.x * scale,
                top: cursorPos.y * scale,
                transform: "translate(-50%, -50%)",
                borderColor: mode === "paint" && paintColor ? paintColor : mode === "heal" ? "#14b8a6" : "#ef4444",
                boxShadow: mode === "paint" && paintColor ? "0 0 0 1px rgba(255,255,255,0.9)" : "none",
              }}
            />
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={() => {
            setMode("erase");
            setPicking(false);
          }}
          className={`flex h-7 flex-1 items-center justify-center rounded-md border text-[11px] font-medium transition-colors ${
            mode === "erase"
              ? "border-[#ef4444]/40 bg-[#ef4444]/10 text-[#ef4444]"
              : "border-[#e4e4e7] text-[#7B7B7B] hover:bg-[#fafafa]"
          }`}
        >
          Erase
        </button>
        <button
          onClick={() => {
            setMode("heal");
            setPicking(false);
          }}
          className={`flex h-7 flex-1 items-center justify-center rounded-md border text-[11px] font-medium transition-colors ${
            mode === "heal"
              ? "border-[#14b8a6]/40 bg-[#14b8a6]/10 text-[#14b8a6]"
              : "border-[#e4e4e7] text-[#7B7B7B] hover:bg-[#fafafa]"
          }`}
        >
          Heal
        </button>
        <button
          onClick={() => paintColor && setMode("paint")}
          disabled={!paintColor}
          className={`flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md border text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            mode === "paint"
              ? "border-[#818cf8]/40 bg-[#818cf8]/10 text-[#818cf8]"
              : "border-[#e4e4e7] text-[#7B7B7B] hover:bg-[#fafafa]"
          }`}
        >
          {paintColor && (
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10"
              style={{ background: paintColor }}
            />
          )}
          Paint
        </button>
        <button
          onClick={() => setPicking((p) => !p)}
          aria-label="Sample color from image"
          title="Sample color from image"
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors ${
            picking
              ? "border-[#818cf8]/40 bg-[#818cf8]/10 text-[#818cf8]"
              : "border-[#e4e4e7] text-[#7B7B7B] hover:bg-[#fafafa]"
          }`}
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
            <path
              d="M11.3 2.3a2 2 0 0 1 2.83 2.83l-1.1 1.1 1.06 1.06-1.06 1.06-1.06-1.06-5.6 5.6-2.5.7.7-2.5 5.6-5.6-1.06-1.06L10.2 3.4l1.1-1.1Z"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-medium text-[#7B7B7B]">Brush size</p>
          <p className="text-[10px] text-[#a3a3a3]">{brushSize}px</p>
        </div>
        <input
          type="range"
          min={MIN_BRUSH}
          max={MAX_BRUSH}
          step={1}
          value={brushSize}
          onChange={(e) => setBrushSize(Number(e.target.value))}
          className={`w-full ${mode === "paint" ? "accent-[#818cf8]" : mode === "heal" ? "accent-[#14b8a6]" : "accent-[#ef4444]"}`}
        />
      </div>

      <div className="flex gap-1.5">
        <button
          onClick={resetToOriginal}
          className="flex h-8 flex-1 items-center justify-center rounded-md border border-[#e4e4e7] text-[11px] font-medium text-[#404040] hover:bg-[#fafafa]"
        >
          Reset
        </button>
        <button
          onClick={onCancel}
          className="flex h-8 flex-1 items-center justify-center rounded-md border border-[#e4e4e7] text-[11px] font-medium text-[#404040] hover:bg-[#fafafa]"
        >
          Cancel
        </button>
        <button
          onClick={handleDone}
          className="flex h-8 flex-1 items-center justify-center rounded-md bg-[#818cf8] text-[11px] font-medium text-white hover:bg-[#6f7ce8]"
        >
          Done
        </button>
      </div>
      <p className="text-[10px] leading-snug text-[#a3a3a3]">
        {picking
          ? "Click anywhere on the image to sample that pixel's color."
          : mode === "heal"
          ? "Drag over the spot to remove, freehand — on release it's automatically regenerated from the surrounding background/gradient. No color picking needed."
          : mode === "paint"
          ? "Drag to paint with the sampled color, freehand — patches a spot back into a flat background or gradient instead of leaving a hole."
          : "Drag to erase to transparent, freehand. Use this for final polish — leftover bits an automated pass couldn't tell apart from what you wanted to keep."}
      </p>
    </div>
  );
}
