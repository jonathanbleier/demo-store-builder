"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import JSZip from "jszip";
import CropBox, { type Rect } from "./CropBox";
import { CUTTER_SLOTS, type CutterSlot } from "@/lib/cutterSlots";
import { removeBackgroundFromEdges, DEFAULT_TOLERANCE, DEFAULT_CHOKE } from "@/lib/bgRemoval";
import { useEditorStore } from "@/store/editorStore";
import type { AssetPackTarget, BrandKit, AssetOverrides } from "@/store/editorStore";

interface Screenshot {
  url: string;
  naturalWidth: number;
  naturalHeight: number;
}

interface BoxState {
  rect: Rect;
  removeBg: boolean;
  tolerance: number;
  choke: number;
  outputWidth: number;
  outputHeight: number;
  generated: { url: string; file: File } | null;
  generating: boolean;
  generateError: string | null;
}

function base64ToBlob(base64: string, type = "image/png"): Blob {
  const byteChars = atob(base64);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) byteNumbers[i] = byteChars.charCodeAt(i);
  return new Blob([new Uint8Array(byteNumbers)], { type });
}

const DEFAULT_RECT: Rect = { x: 0.375, y: 0.425, w: 0.25, h: 0.15 };
const PREVIEW_DEBOUNCE_MS = 150;
const GROUPS: CutterSlot["group"][] = ["Brand Kit", "Bundle defaults"];

export default function CutterModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const applyAssetPack = useEditorStore((s) => s.applyAssetPack);
  const [screenshot, setScreenshot] = useState<Screenshot | null>(null);
  const [boxes, setBoxes] = useState<Record<string, BoxState>>({});
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  function handleFile(file: File) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setScreenshot({ url, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight });
      setBoxes({});
      setSelectedSlot(null);
      setStatus(null);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
    img.src = url;
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  function selectSlot(slot: CutterSlot) {
    setSelectedSlot(slot.id);
    setBoxes((prev) =>
      prev[slot.id]
        ? prev
        : {
            ...prev,
            [slot.id]: {
              rect: { ...DEFAULT_RECT },
              removeBg: slot.defaultRemoveBg,
              tolerance: DEFAULT_TOLERANCE,
              choke: DEFAULT_CHOKE,
              outputWidth: slot.defaultOutputWidth,
              outputHeight: slot.defaultOutputHeight,
              generated: null,
              generating: false,
              generateError: null,
            },
          }
    );
  }

  function removeSlot(slotId: string) {
    setBoxes((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
    setSelectedSlot((prev) => (prev === slotId ? null : prev));
  }

  function updateBox(slotId: string, patch: Partial<BoxState>) {
    setBoxes((prev) => (prev[slotId] ? { ...prev, [slotId]: { ...prev[slotId], ...patch } } : prev));
  }

  function handleReset() {
    if (screenshot) URL.revokeObjectURL(screenshot.url);
    setScreenshot(null);
    setBoxes({});
    setSelectedSlot(null);
    setStatus(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }

  async function cropSlot(slot: CutterSlot, box: BoxState): Promise<File> {
    const img = imgRef.current;
    if (!img || !screenshot) throw new Error("No screenshot loaded");
    const { rect } = box;
    const sx = rect.x * screenshot.naturalWidth;
    const sy = rect.y * screenshot.naturalHeight;
    const sw = rect.w * screenshot.naturalWidth;
    const sh = rect.h * screenshot.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sw));
    canvas.height = Math.max(1, Math.round(sh));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unsupported");
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    if (box.removeBg) {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      removeBackgroundFromEdges(imageData, box.tolerance, box.choke);
      ctx.putImageData(imageData, 0, 0);
    }
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png")
    );
    return new File([blob], slot.filename, { type: "image/png" });
  }

  // The raw framed region, with no background removal applied — this is what gets sent to
  // the generation API as a reference, regardless of the box's own removeBg toggle.
  async function cropRectRaw(rect: Rect): Promise<Blob> {
    const img = imgRef.current;
    if (!img || !screenshot) throw new Error("No screenshot loaded");
    const sx = rect.x * screenshot.naturalWidth;
    const sy = rect.y * screenshot.naturalHeight;
    const sw = rect.w * screenshot.naturalWidth;
    const sh = rect.h * screenshot.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sw));
    canvas.height = Math.max(1, Math.round(sh));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unsupported");
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png")
    );
  }

  // Sends the framed region to /api/cutter/generate (gpt-image-1) and, since the model only
  // returns a fixed set of sizes, scales+center-crops the result down to the slot's actual
  // output dimensions client-side before storing it as this slot's generated asset. The
  // crop box only selects *what to look at* — the output shape is the slot's own target
  // size (editable below), not whatever aspect ratio the box happens to be.
  async function generateAsset(slot: CutterSlot, box: BoxState) {
    if (!screenshot) return;
    updateBox(slot.id, { generating: true, generateError: null });
    try {
      const refBlob = await cropRectRaw(box.rect);
      const targetW = Math.max(1, Math.round(box.outputWidth));
      const targetH = Math.max(1, Math.round(box.outputHeight));

      const form = new FormData();
      form.append("image", refBlob, "reference.png");
      form.append("width", String(targetW));
      form.append("height", String(targetH));
      form.append("label", slot.label);

      const res = await fetch("/api/cutter/generate", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Generation failed.");
      if (!data?.imageBase64) throw new Error("No image returned.");

      const resultBitmap = await createImageBitmap(base64ToBlob(data.imageBase64));
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unsupported");
      // Cover + center-crop: the returned image is one of a few fixed aspect ratios, not
      // necessarily matching the frame's, so scale to fill and crop the overflow.
      const scale = Math.max(targetW / resultBitmap.width, targetH / resultBitmap.height);
      const drawW = resultBitmap.width * scale;
      const drawH = resultBitmap.height * scale;
      ctx.drawImage(resultBitmap, (targetW - drawW) / 2, (targetH - drawH) / 2, drawW, drawH);

      const finalBlob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png")
      );
      const file = new File([finalBlob], slot.filename, { type: "image/png" });
      const url = URL.createObjectURL(file);
      updateBox(slot.id, { generated: { url, file }, generating: false });
    } catch (err) {
      updateBox(slot.id, {
        generating: false,
        generateError: err instanceof Error ? err.message : "Generation failed.",
      });
    }
  }

  // Live preview of the selected slot's actual output (crop + background removal if on),
  // debounced so dragging a box or a slider doesn't re-run the pipeline on every event.
  useEffect(() => {
    const box = selectedSlot ? boxes[selectedSlot] : undefined;
    const slot = selectedSlot ? CUTTER_SLOTS.find((s) => s.id === selectedSlot) : undefined;
    if (!box || !slot || !screenshot || box.generated) {
      setPreviewLoading(false);
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);
    const timer = setTimeout(async () => {
      try {
        const file = await cropSlot(slot, box);
        if (cancelled) return;
        const url = URL.createObjectURL(file);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
      } catch {
        if (!cancelled) setPreviewUrl(null);
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, PREVIEW_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSlot, selectedSlot ? boxes[selectedSlot] : null, screenshot]);

  async function buildFiles(): Promise<{ slot: CutterSlot; file: File }[]> {
    const results: { slot: CutterSlot; file: File }[] = [];
    for (const [slotId, box] of Object.entries(boxes)) {
      const slot = CUTTER_SLOTS.find((s) => s.id === slotId);
      if (!slot) continue;
      const file = box.generated ? box.generated.file : await cropSlot(slot, box);
      results.push({ slot, file });
    }
    return results;
  }

  async function handleDownload() {
    if (!screenshot || boxCount === 0) return;
    setExporting(true);
    try {
      const files = await buildFiles();
      const zip = new JSZip();
      files.forEach(({ slot, file }) => zip.file(slot.filename, file));
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "asset-pack.zip";
      a.click();
      URL.revokeObjectURL(url);
      setStatus(`Downloaded ${files.length} asset${files.length === 1 ? "" : "s"}.`);
    } finally {
      setExporting(false);
    }
  }

  async function handleApply() {
    if (!screenshot || boxCount === 0) return;
    setExporting(true);
    try {
      const files = await buildFiles();
      const targets: AssetPackTarget[] = files.map(({ slot, file }) =>
        slot.target === "brandKit"
          ? { target: "brandKit", key: slot.key as keyof BrandKit, file }
          : { target: "assetOverrides", key: slot.key as keyof AssetOverrides, file }
      );
      applyAssetPack(targets);
      setStatus(`Applied ${files.length} asset${files.length === 1 ? "" : "s"} to the store.`);
    } finally {
      setExporting(false);
    }
  }

  const boxCount = Object.keys(boxes).length;
  const selectedBox = selectedSlot ? boxes[selectedSlot] : undefined;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="fixed inset-6 z-50 flex flex-col overflow-hidden rounded-2xl bg-white shadow-2xl md:inset-10"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-[#f0f0f0] px-6 py-4">
              <div>
                <p className="text-[15px] font-semibold text-[#1e1b4b]">Screenshot cutter</p>
                <p className="text-[12px] text-[#a3a3a3]">
                  Upload a webstore screenshot, mark crop regions, export a ready-to-upload asset pack.
                </p>
              </div>
              <button
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#a3a3a3] hover:bg-[#f4f4f5] hover:text-[#1e1b4b]"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex min-h-0 flex-1">
              {/* Image / dropzone pane */}
              <div className="flex-1 overflow-auto bg-[#fafafa] p-6">
                {!screenshot ? (
                  <div
                    className="flex h-full min-h-[400px] w-full items-center justify-center rounded-xl border border-dashed transition-all duration-150"
                    style={{
                      borderColor: dragOver ? "rgba(129,140,248,0.9)" : "rgba(113,113,122,0.4)",
                      backgroundColor: dragOver ? "#f0f0ff" : "#ffffff",
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false);
                    }}
                    onDrop={handleDrop}
                    onClick={() => inputRef.current?.click()}
                  >
                    <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleInputChange} />
                    <div className="flex flex-col items-center gap-3 text-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f4f4f5]">
                        <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
                          <path d="M8 3v10M3 8h10" stroke="#71717A" strokeWidth="1.5" strokeLinecap="round" />
                        </svg>
                      </div>
                      <div>
                        <p className="text-[13px] font-medium text-[#18181b]">Drop a webstore screenshot</p>
                        <p className="mt-1 text-[12px] text-[#a3a3a3]">or click to browse — PNG / JPG</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    ref={containerRef}
                    className="relative mx-auto"
                    style={{ width: "100%", maxWidth: screenshot.naturalWidth }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      ref={imgRef}
                      src={screenshot.url}
                      alt=""
                      className="block w-full select-none"
                      draggable={false}
                    />
                    {CUTTER_SLOTS.filter((s) => boxes[s.id]).map((slot) => (
                      <CropBox
                        key={slot.id}
                        rect={boxes[slot.id].rect}
                        onChange={(r) => updateBox(slot.id, { rect: r })}
                        selected={selectedSlot === slot.id}
                        onSelect={() => setSelectedSlot(slot.id)}
                        label={slot.label}
                        containerRef={containerRef}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Slot list pane */}
              <div className="flex w-[280px] shrink-0 flex-col border-l border-[#f0f0f0]">
                {screenshot && (
                  <div className="shrink-0 border-b border-[#f0f0f0] p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#a3a3a3]">Preview</p>
                      {selectedBox?.generated && (
                        <span className="rounded-full bg-[#818cf8]/10 px-2 py-0.5 text-[10px] font-medium text-[#818cf8]">
                          Generated
                        </span>
                      )}
                    </div>
                    <div
                      className="relative flex h-[140px] items-center justify-center overflow-hidden rounded-lg border border-[#e4e4e7]"
                      style={{
                        backgroundImage:
                          "linear-gradient(45deg, #e4e4e7 25%, transparent 25%), linear-gradient(-45deg, #e4e4e7 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e4e4e7 75%), linear-gradient(-45deg, transparent 75%, #e4e4e7 75%)",
                        backgroundSize: "12px 12px",
                        backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0px",
                        backgroundColor: "#ffffff",
                      }}
                    >
                      {!selectedSlot ? (
                        <p className="px-4 text-center text-[11px] text-[#a3a3a3]">Select a slot to preview</p>
                      ) : selectedBox?.generated ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={selectedBox.generated.url} alt="" className="max-h-full max-w-full object-contain p-2" />
                      ) : previewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={previewUrl} alt="" className="max-h-full max-w-full object-contain p-2" />
                      ) : (
                        <p className="px-4 text-center text-[11px] text-[#a3a3a3]">
                          {previewLoading ? "Rendering…" : "Draw a crop to preview"}
                        </p>
                      )}
                    </div>
                    {selectedBox?.generated && (
                      <button
                        onClick={() => selectedSlot && updateBox(selectedSlot, { generated: null })}
                        className="mt-2 text-[11px] text-[#a3a3a3] hover:text-[#1e1b4b]"
                      >
                        Revert to crop
                      </button>
                    )}
                  </div>
                )}
                <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                  {!screenshot ? (
                    <p className="text-[12px] text-[#a3a3a3]">Upload a screenshot to start marking slots.</p>
                  ) : (
                    GROUPS.map((group) => (
                      <div key={group} className="mb-4 flex flex-col gap-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#a3a3a3]">{group}</p>
                        {CUTTER_SLOTS.filter((s) => s.group === group).map((slot) => {
                          const box = boxes[slot.id];
                          const isSelected = selectedSlot === slot.id;
                          return (
                            <div key={slot.id} className="flex flex-col gap-1.5">
                              <button
                                onClick={() => selectSlot(slot)}
                                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                                  isSelected ? "border-[#818cf8] bg-[#f0f0ff]" : "border-[#e4e4e7] bg-white hover:bg-[#fafafa]"
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-[12px] font-medium text-[#1e1b4b]">{slot.label}</p>
                                  {box && (
                                    <p className="text-[10px] text-[#a3a3a3]">
                                      {Math.round(box.rect.w * screenshot.naturalWidth)} × {Math.round(box.rect.h * screenshot.naturalHeight)}
                                    </p>
                                  )}
                                </div>
                                {box && (
                                  <span
                                    role="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      removeSlot(slot.id);
                                    }}
                                    className="shrink-0 text-[11px] text-[#a3a3a3] hover:text-[#ef4444]"
                                  >
                                    Remove
                                  </span>
                                )}
                              </button>

                              {isSelected && box && (
                                <div className="flex flex-col gap-2 rounded-lg bg-[#f9f9fb] p-2.5 pl-3">
                                  <label className="flex cursor-pointer items-center justify-between gap-2">
                                    <span className="text-[11px] text-[#7B7B7B]">Remove background</span>
                                    <input
                                      type="checkbox"
                                      checked={box.removeBg}
                                      onChange={(e) => updateBox(slot.id, { removeBg: e.target.checked })}
                                      className="h-3.5 w-3.5 rounded border-[#e4e4e7] accent-[#818cf8]"
                                    />
                                  </label>
                                  {box.removeBg && (
                                    <div className="flex flex-col gap-2">
                                      <div className="flex flex-col gap-1">
                                        <div className="flex items-center justify-between">
                                          <p className="text-[10px] font-medium text-[#7B7B7B]">Tolerance</p>
                                          <p className="text-[10px] text-[#a3a3a3]">{box.tolerance}</p>
                                        </div>
                                        <input
                                          type="range"
                                          min={0}
                                          max={100}
                                          step={1}
                                          value={box.tolerance}
                                          onChange={(e) => updateBox(slot.id, { tolerance: Number(e.target.value) })}
                                          className="w-full accent-[#818cf8]"
                                        />
                                      </div>
                                      <div className="flex flex-col gap-1">
                                        <div className="flex items-center justify-between">
                                          <p className="text-[10px] font-medium text-[#7B7B7B]">Edge choke</p>
                                          <p className="text-[10px] text-[#a3a3a3]">{box.choke}px</p>
                                        </div>
                                        <input
                                          type="range"
                                          min={0}
                                          max={6}
                                          step={1}
                                          value={box.choke}
                                          onChange={(e) => updateBox(slot.id, { choke: Number(e.target.value) })}
                                          className="w-full accent-[#818cf8]"
                                        />
                                      </div>
                                      <p className="text-[10px] leading-snug text-[#a3a3a3]">
                                        Tolerance matches the background color; choke trims a little further at the edge to erase
                                        JPEG fringing. Leave a small margin around the asset. Check the preview above.
                                      </p>
                                    </div>
                                  )}

                                  <div className="flex flex-col gap-1.5 border-t border-[#e4e4e7] pt-2">
                                    <p className="text-[10px] font-medium text-[#7B7B7B]">Output size</p>
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="number"
                                        min={1}
                                        value={box.outputWidth}
                                        onChange={(e) => updateBox(slot.id, { outputWidth: Math.max(1, Number(e.target.value) || 1) })}
                                        className="h-7 w-full min-w-0 rounded-md border border-[#e4e4e7] bg-white px-2 text-[11px] text-[#1e1b4b] outline-none focus:border-[#818cf8]"
                                      />
                                      <span className="shrink-0 text-[10px] text-[#a3a3a3]">×</span>
                                      <input
                                        type="number"
                                        min={1}
                                        value={box.outputHeight}
                                        onChange={(e) => updateBox(slot.id, { outputHeight: Math.max(1, Number(e.target.value) || 1) })}
                                        className="h-7 w-full min-w-0 rounded-md border border-[#e4e4e7] bg-white px-2 text-[11px] text-[#1e1b4b] outline-none focus:border-[#818cf8]"
                                      />
                                      <span className="shrink-0 text-[10px] text-[#a3a3a3]">px</span>
                                    </div>
                                    <p className="text-[10px] leading-snug text-[#a3a3a3]">
                                      Defaults to this slot's real size in the store ({slot.defaultOutputWidth}×{slot.defaultOutputHeight}).
                                      This is the shape generation targets — independent of the crop box above, which only picks what
                                      content to reference.
                                    </p>
                                    <button
                                      onClick={() => generateAsset(slot, box)}
                                      disabled={box.generating}
                                      className="flex h-8 w-full items-center justify-center rounded-md border border-[#818cf8]/40 bg-[#818cf8]/10 text-[11px] font-medium text-[#6366f1] transition-opacity disabled:opacity-50"
                                    >
                                      {box.generating ? "Generating…" : "Generate asset"}
                                    </button>
                                    {box.generateError && (
                                      <p className="text-[10px] leading-snug text-[#ef4444]">{box.generateError}</p>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))
                  )}
                </div>

                {/* Footer actions */}
                <div className="flex flex-col gap-2 border-t border-[#f0f0f0] px-4 py-4">
                  {status && <p className="text-[11px] text-[#7B7B7B]">{status}</p>}
                  <button
                    onClick={handleDownload}
                    disabled={!screenshot || boxCount === 0 || exporting}
                    className="flex h-9 w-full items-center justify-center rounded-md bg-[#818cf8] text-[13px] font-medium text-white transition-opacity disabled:opacity-40"
                  >
                    {exporting ? "Working…" : `Download zip (${boxCount})`}
                  </button>
                  <button
                    onClick={handleApply}
                    disabled={!screenshot || boxCount === 0 || exporting}
                    className="flex h-9 w-full items-center justify-center rounded-md border border-[#e4e4e7] text-[13px] font-medium text-[#1e1b4b] disabled:opacity-40"
                  >
                    Apply to store
                  </button>
                  {screenshot && (
                    <button onClick={handleReset} className="text-[11px] text-[#a3a3a3] hover:text-[#ef4444]">
                      Remove screenshot
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
