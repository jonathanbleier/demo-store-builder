"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import JSZip from "jszip";
import CropBox, { type Rect } from "./CropBox";
import EraserCanvas from "./EraserCanvas";
import ColorPicker from "./ColorPicker";
import { CUTTER_SLOTS, type CutterSlot } from "@/lib/cutterSlots";
import { removeBackgroundFromEdges, DEFAULT_TOLERANCE, DEFAULT_CHOKE } from "@/lib/bgRemoval";
import { diffusionFill } from "@/lib/inpaintComposite";
import { useEditorStore } from "@/store/editorStore";
import type { AssetPackTarget, BrandKit, AssetOverrides } from "@/store/editorStore";

interface Screenshot {
  url: string;
  naturalWidth: number;
  naturalHeight: number;
}

interface EraseRect {
  id: string;
  rect: Rect; // fraction of the crop box's own area, not the whole screenshot
}

interface BoxState {
  rect: Rect;
  removeBg: boolean;
  tolerance: number;
  choke: number;
  outputWidth: number;
  outputHeight: number;
  eraseRects: EraseRect[];
  // Step 1 — Clean: only the marked erase rects are patched in, at the frame's exact size.
  cleaned: { url: string; file: File } | null;
  cleaning: boolean;
  cleanError: string | null;
  // Step 2 — Generate: full recreation at the slot's output size, using `cleaned` as the
  // reference when it exists so a clean pass can feed into a generate pass.
  generated: { url: string; file: File } | null;
  generating: boolean;
  generateError: string | null;
  // Freeform extra instructions appended to the Generate prompt (e.g. "make the gems teal").
  extraPrompt: string;
  // Step 3 — Polish: freehand eraser applied on top of whatever was showing (crop, cleaned,
  // or generated). Takes priority over all of them once set.
  polished: { url: string; file: File } | null;
}

let _eraseIdSeq = 0;
function uid() {
  return `erase-${++_eraseIdSeq}`;
}

const DEFAULT_ERASE_RECT: Rect = { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };

function base64ToBlob(base64: string, type = "image/png"): Blob {
  const byteChars = atob(base64);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) byteNumbers[i] = byteChars.charCodeAt(i);
  return new Blob([new Uint8Array(byteNumbers)], { type });
}

// gpt-image-1 tends to pad an "isolated asset" well inside its transparent canvas rather than
// filling it edge-to-edge. Stretching the whole returned bitmap to the frame's ratio just
// stretches that padding too, so the real content still reads as small and off-ratio. Finding
// the actual opaque content's bounding box and stretching *that* to the target size is what
// makes the generated asset actually fill the frame.
function trimTransparentBounds(bitmap: ImageBitmap): { x: number; y: number; w: number; h: number } {
  const full = { x: 0, y: 0, w: bitmap.width, h: bitmap.height };
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return full;
  ctx.drawImage(bitmap, 0, 0);
  const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
  const ALPHA_THRESHOLD = 10;
  let minX = bitmap.width;
  let minY = bitmap.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < bitmap.height; y++) {
    for (let x = 0; x < bitmap.width; x++) {
      if (data[(y * bitmap.width + x) * 4 + 3] > ALPHA_THRESHOLD) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  // Nothing above the threshold (e.g. the model ignored "transparent background") — fall back
  // to the untrimmed bitmap rather than collapsing to a zero-size crop.
  if (maxX < minX || maxY < minY) return full;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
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
  const [selectedEraseId, setSelectedEraseId] = useState<string | null>(null);
  const [eraserActive, setEraserActive] = useState(false);
  const [eraserSource, setEraserSource] = useState<{ url: string; filename: string } | null>(null);
  // Armed by the swatches section's eyedropper — the next click on the screenshot samples that
  // pixel's color into swatchDraft below instead of interacting with whatever crop box is
  // underneath.
  const [pickingSwatch, setPickingSwatch] = useState(false);
  // Scratch value for the swatches section's ColorPicker — not tied to any real field, just a
  // workbench for sampling/mixing a color or gradient before saving it to the shared palette.
  const [swatchDraft, setSwatchDraft] = useState("#E7CF88");

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  // The scrollable viewport around the image — measured to compute the "fit" zoom level so a
  // freshly uploaded screenshot (which can be much taller than the modal, e.g. a full mobile
  // store page) starts fully visible with no scrolling.
  const paneRef = useRef<HTMLDivElement>(null);
  // Each slot's own CropBox DOM node — nested erase-rects use these as their containerRef
  // so their coordinates are relative to the crop box itself, not the whole screenshot.
  const boxNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Absolute display scale — 1 = actual pixel size. Reset to "fit" whenever a new screenshot
  // loads; CropBox reads its container's live bounding rect, so it tracks any zoom level with
  // no changes of its own.
  const [zoom, setZoom] = useState(1);
  const ZOOM_STEP = 1.25;
  const MIN_ZOOM = 0.05;
  const MAX_ZOOM = 4;
  const PANE_PADDING = 24; // matches the pane's p-6

  function computeFitScale(shot: Screenshot | null): number {
    const pane = paneRef.current;
    if (!pane || !shot) return 1;
    const availW = Math.max(50, pane.clientWidth - PANE_PADDING * 2);
    const availH = Math.max(50, pane.clientHeight - PANE_PADDING * 2);
    return Math.min(availW / shot.naturalWidth, availH / shot.naturalHeight);
  }

  function zoomIn() {
    setZoom((z) => Math.min(MAX_ZOOM, z * ZOOM_STEP));
  }
  function zoomOut() {
    setZoom((z) => Math.max(MIN_ZOOM, z / ZOOM_STEP));
  }
  function zoomToFit() {
    setZoom(computeFitScale(screenshot));
  }

  // Reads the pixel under a click in screen coordinates (via containerRef's own live bounding
  // box, so it's correct at any zoom level) into the swatch picker's draft value — from there
  // the picker's own "+" saves it (as-is, or after mixing it into a gradient) to the shared palette.
  function sampleSwatchAt(clientX: number, clientY: number) {
    if (!screenshot || !containerRef.current || !imgRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    if (relX < 0 || relX > 1 || relY < 0 || relY > 1) return;
    const px = Math.min(screenshot.naturalWidth - 1, Math.max(0, Math.round(relX * screenshot.naturalWidth)));
    const py = Math.min(screenshot.naturalHeight - 1, Math.max(0, Math.round(relY * screenshot.naturalHeight)));
    const canvas = document.createElement("canvas");
    canvas.width = screenshot.naturalWidth;
    canvas.height = screenshot.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(imgRef.current, 0, 0, screenshot.naturalWidth, screenshot.naturalHeight);
    const [r, g, b] = ctx.getImageData(px, py, 1, 1).data;
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    setSwatchDraft(hex);
    setPickingSwatch(false);
  }

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Every new screenshot starts fully visible — otherwise a tall mobile-store capture would
  // render at 1:1 and immediately need scrolling before the user can even see the whole thing.
  useEffect(() => {
    if (!screenshot) return;
    setZoom(computeFitScale(screenshot));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screenshot]);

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
    setSelectedEraseId(null);
    setEraserActive(false);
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
              eraseRects: [],
              cleaned: null,
              cleaning: false,
              cleanError: null,
              generated: null,
              generating: false,
              generateError: null,
              extraPrompt: "",
              polished: null,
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
    setSelectedEraseId(null);
  }

  function updateBox(slotId: string, patch: Partial<BoxState>) {
    setBoxes((prev) => (prev[slotId] ? { ...prev, [slotId]: { ...prev[slotId], ...patch } } : prev));
  }

  function addEraseRect(slotId: string) {
    const id = uid();
    setBoxes((prev) =>
      prev[slotId]
        ? { ...prev, [slotId]: { ...prev[slotId], eraseRects: [...prev[slotId].eraseRects, { id, rect: { ...DEFAULT_ERASE_RECT } }] } }
        : prev
    );
    setSelectedEraseId(id);
  }

  function updateEraseRect(slotId: string, eraseId: string, rect: Rect) {
    setBoxes((prev) =>
      prev[slotId]
        ? { ...prev, [slotId]: { ...prev[slotId], eraseRects: prev[slotId].eraseRects.map((e) => (e.id === eraseId ? { ...e, rect } : e)) } }
        : prev
    );
  }

  function removeEraseRect(slotId: string, eraseId: string) {
    setBoxes((prev) =>
      prev[slotId]
        ? { ...prev, [slotId]: { ...prev[slotId], eraseRects: prev[slotId].eraseRects.filter((e) => e.id !== eraseId) } }
        : prev
    );
    setSelectedEraseId((prev) => (prev === eraseId ? null : prev));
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
  async function cropRectRaw(rect: Rect): Promise<{ blob: Blob; width: number; height: number }> {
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
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png")
    );
    return { blob, width: canvas.width, height: canvas.height };
  }

  // Step 1 — Clean: fills the marked erase regions with a smooth diffusion continuation of the
  // pristine original's own surrounding pixels — no API call, no generative model. gpt-image-1
  // was tried first, but even asked to leave everything else alone, it regenerates the whole
  // frame and can invent texture that isn't there (e.g. sunburst rays over a plain gradient);
  // that's wrong *content*, not just a wrong tint, so no amount of color-correction fixes it.
  // These backgrounds are almost always flat colors or simple gradients, where a harmonic fill
  // reconstructs the true background exactly, deterministically and instantly. Every pixel
  // outside the marked areas is untouched — the frame's size and aspect ratio never change.
  async function cleanAsset(slot: CutterSlot, box: BoxState) {
    if (!screenshot || box.eraseRects.length === 0) return;
    updateBox(slot.id, { cleaning: true, cleanError: null });
    try {
      const { blob: refBlob, width: refW, height: refH } = await cropRectRaw(box.rect);
      const refBitmap = await createImageBitmap(refBlob);

      const canvas = document.createElement("canvas");
      canvas.width = refW;
      canvas.height = refH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unsupported");
      ctx.drawImage(refBitmap, 0, 0, refW, refH);
      const imageData = ctx.getImageData(0, 0, refW, refH);

      diffusionFill(
        imageData,
        box.eraseRects.map(({ rect }) => ({
          x: rect.x * refW,
          y: rect.y * refH,
          w: rect.w * refW,
          h: rect.h * refH,
        }))
      );
      ctx.putImageData(imageData, 0, 0);

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png")
      );
      const file = new File([blob], slot.filename, { type: "image/png" });
      const url = URL.createObjectURL(file);
      // A fresh clean invalidates any prior full-recreate result, since that was generated
      // from the old (uncleaned) reference.
      updateBox(slot.id, { cleaned: { url, file }, cleaning: false, generated: null, polished: null });
    } catch (err) {
      updateBox(slot.id, {
        cleaning: false,
        cleanError: err instanceof Error ? err.message : "Cleaning failed.",
      });
    }
  }

  // Step 2 — Generate: full recreation at the slot's output size. Uses the cleaned result as
  // its reference when one exists (so Clean can feed into Generate), otherwise the raw crop.
  async function generateAsset(slot: CutterSlot, box: BoxState) {
    if (!screenshot) return;
    updateBox(slot.id, { generating: true, generateError: null });
    try {
      let refBlob: Blob;
      let refW: number;
      let refH: number;
      if (box.cleaned) {
        refBlob = box.cleaned.file;
        const bitmap = await createImageBitmap(refBlob);
        refW = bitmap.width;
        refH = bitmap.height;
      } else {
        ({ blob: refBlob, width: refW, height: refH } = await cropRectRaw(box.rect));
      }

      const form = new FormData();
      form.append("image", refBlob, "reference.png");
      // Bucket the OpenAI output size off the reference's own aspect ratio so the model sees
      // (and is asked to preserve) the frame in roughly its real proportions.
      form.append("width", String(refW));
      form.append("height", String(refH));
      form.append("label", slot.label);
      if (box.extraPrompt.trim()) form.append("extraPrompt", box.extraPrompt.trim());

      const res = await fetch("/api/cutter/generate", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Generation failed.");
      if (!data?.imageBase64) throw new Error("No image returned.");

      const resultBitmap = await createImageBitmap(base64ToBlob(data.imageBase64));
      const bounds = trimTransparentBounds(resultBitmap);
      const targetW = Math.max(1, Math.round(box.outputWidth));
      const targetH = Math.max(1, Math.round(box.outputHeight));
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unsupported");
      // Stretch the trimmed content (not the whole padded canvas) to fill the frame exactly —
      // no content is cropped away, but no transparent padding survives into the output either.
      ctx.drawImage(resultBitmap, bounds.x, bounds.y, bounds.w, bounds.h, 0, 0, targetW, targetH);

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png")
      );
      const file = new File([blob], slot.filename, { type: "image/png" });
      const url = URL.createObjectURL(file);
      updateBox(slot.id, { generated: { url, file }, generating: false, polished: null });
    } catch (err) {
      updateBox(slot.id, {
        generating: false,
        generateError: err instanceof Error ? err.message : "Generation failed.",
      });
    }
  }

  // Draws the frame's own blue border and (if any) the erase rects in red directly onto the
  // crop preview, so the small panel shows exactly what a Clean call would act on — matching
  // the blue/red coloring in the main image pane — before spending an API call.
  async function buildPreviewFile(slot: CutterSlot, box: BoxState): Promise<File> {
    const file = await cropSlot(slot, box);
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unsupported");
    ctx.drawImage(bitmap, 0, 0);

    ctx.strokeStyle = "#818cf8";
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, canvas.width - 3, canvas.height - 3);

    if (box.eraseRects.length > 0) {
      ctx.fillStyle = "rgba(239,68,68,0.35)";
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 2;
      for (const { rect } of box.eraseRects) {
        const x = rect.x * canvas.width;
        const y = rect.y * canvas.height;
        const w = rect.w * canvas.width;
        const h = rect.h * canvas.height;
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
      }
    }

    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png")
    );
    return new File([blob], slot.filename, { type: "image/png" });
  }

  // Live preview of the selected slot's actual output (crop + background removal if on),
  // debounced so dragging a box or a slider doesn't re-run the pipeline on every event.
  useEffect(() => {
    const box = selectedSlot ? boxes[selectedSlot] : undefined;
    const slot = selectedSlot ? CUTTER_SLOTS.find((s) => s.id === selectedSlot) : undefined;
    if (!box || !slot || !screenshot || box.generated || box.cleaned) {
      setPreviewLoading(false);
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);
    const timer = setTimeout(async () => {
      try {
        const file = await buildPreviewFile(slot, box);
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
      const file = box.polished
        ? box.polished.file
        : box.generated
        ? box.generated.file
        : box.cleaned
        ? box.cleaned.file
        : await cropSlot(slot, box);
      results.push({ slot, file });
    }
    return results;
  }

  // Step 3 — Polish: opens the freehand eraser on whatever is currently the selected slot's
  // best result (generated > cleaned > a fresh true crop — never the overlaid live preview,
  // which has the blue/red frame markers burned in for visualization only).
  async function openEraser() {
    if (!selectedSlot || !selectedBox) return;
    const slot = CUTTER_SLOTS.find((s) => s.id === selectedSlot);
    if (!slot) return;
    const file = selectedBox.generated?.file ?? selectedBox.cleaned?.file ?? (await cropSlot(slot, selectedBox));
    const url = URL.createObjectURL(file);
    setEraserSource({ url, filename: slot.filename });
    setEraserActive(true);
  }

  function closeEraser() {
    setEraserSource((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
    setEraserActive(false);
  }

  function handleEraserCommit(file: File) {
    if (!selectedSlot) return;
    const url = URL.createObjectURL(file);
    updateBox(selectedSlot, { polished: { url, file } });
    closeEraser();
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
              <div className="relative flex-1 overflow-hidden bg-[#fafafa]">
              <div ref={paneRef} className="h-full w-full overflow-auto p-6">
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
                    style={{ width: screenshot.naturalWidth * zoom, height: screenshot.naturalHeight * zoom }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      ref={imgRef}
                      src={screenshot.url}
                      alt=""
                      className="block h-full w-full select-none"
                      draggable={false}
                    />
                    {pickingSwatch && (
                      <div
                        className="absolute inset-0 z-30"
                        style={{ cursor: "crosshair" }}
                        onClick={(e) => sampleSwatchAt(e.clientX, e.clientY)}
                      />
                    )}
                    {CUTTER_SLOTS.filter((s) => boxes[s.id]).map((slot) => {
                      const box = boxes[slot.id];
                      const isSelected = selectedSlot === slot.id;
                      return (
                        <CropBox
                          key={slot.id}
                          ref={(el) => {
                            boxNodeRefs.current[slot.id] = el;
                          }}
                          rect={box.rect}
                          onChange={(r) => updateBox(slot.id, { rect: r, polished: null })}
                          selected={isSelected}
                          onSelect={() => setSelectedSlot(slot.id)}
                          label={slot.label}
                          containerRef={containerRef}
                        >
                          {isSelected &&
                            box.eraseRects.map((er) => (
                              <CropBox
                                key={er.id}
                                rect={er.rect}
                                onChange={(r) => updateEraseRect(slot.id, er.id, r)}
                                selected={selectedEraseId === er.id}
                                onSelect={() => setSelectedEraseId(er.id)}
                                label="Erase"
                                color="#ef4444"
                                containerRef={{ current: boxNodeRefs.current[slot.id] ?? null }}
                              />
                            ))}
                        </CropBox>
                      );
                    })}
                  </div>
                )}
              </div>

              {screenshot && (
                <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
                  <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-[#e4e4e7] bg-white px-1.5 py-1 shadow-md">
                    <button
                      onClick={zoomOut}
                      aria-label="Zoom out"
                      className="flex h-6 w-6 items-center justify-center rounded-full text-[#7B7B7B] hover:bg-[#f4f4f5] hover:text-[#1e1b4b]"
                    >
                      −
                    </button>
                    <span className="w-10 text-center text-[11px] font-medium text-[#7B7B7B] tabular-nums">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      onClick={zoomIn}
                      aria-label="Zoom in"
                      className="flex h-6 w-6 items-center justify-center rounded-full text-[#7B7B7B] hover:bg-[#f4f4f5] hover:text-[#1e1b4b]"
                    >
                      +
                    </button>
                    <div className="mx-0.5 h-4 w-px bg-[#e4e4e7]" />
                    <button
                      onClick={zoomToFit}
                      className="rounded-full px-2 text-[11px] font-medium text-[#7B7B7B] hover:bg-[#f4f4f5] hover:text-[#1e1b4b]"
                    >
                      Fit
                    </button>
                  </div>
                </div>
              )}
              </div>

              {/* Slot list pane */}
              <div className="flex w-[280px] shrink-0 flex-col border-l border-[#f0f0f0]">
                {screenshot && (
                  <div className="shrink-0 border-b border-[#f0f0f0] p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#a3a3a3]">Preview</p>
                      {selectedBox?.polished ? (
                        <span className="rounded-full bg-[#818cf8]/10 px-2 py-0.5 text-[10px] font-medium text-[#818cf8]">
                          Polished
                        </span>
                      ) : selectedBox?.generated ? (
                        <span className="rounded-full bg-[#818cf8]/10 px-2 py-0.5 text-[10px] font-medium text-[#818cf8]">
                          Generated
                        </span>
                      ) : (
                        selectedBox?.cleaned && (
                          <span className="rounded-full bg-[#ef4444]/10 px-2 py-0.5 text-[10px] font-medium text-[#ef4444]">
                            Cleaned
                          </span>
                        )
                      )}
                    </div>

                    {eraserActive && eraserSource ? (
                      <EraserCanvas
                        imageUrl={eraserSource.url}
                        filename={eraserSource.filename}
                        onCommit={handleEraserCommit}
                        onCancel={closeEraser}
                      />
                    ) : (
                      <>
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
                          ) : selectedBox?.polished ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={selectedBox.polished.url} alt="" className="max-h-full max-w-full object-contain p-2" />
                          ) : selectedBox?.generated ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={selectedBox.generated.url} alt="" className="max-h-full max-w-full object-contain p-2" />
                          ) : selectedBox?.cleaned ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={selectedBox.cleaned.url} alt="" className="max-h-full max-w-full object-contain p-2" />
                          ) : previewUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={previewUrl} alt="" className="max-h-full max-w-full object-contain p-2" />
                          ) : (
                            <p className="px-4 text-center text-[11px] text-[#a3a3a3]">
                              {previewLoading ? "Rendering…" : "Draw a crop to preview"}
                            </p>
                          )}
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          {selectedBox?.polished ? (
                            <button
                              onClick={() => selectedSlot && updateBox(selectedSlot, { polished: null })}
                              className="text-[11px] text-[#a3a3a3] hover:text-[#1e1b4b]"
                            >
                              {selectedBox.generated ? "Revert to generated" : selectedBox.cleaned ? "Revert to cleaned" : "Revert to crop"}
                            </button>
                          ) : selectedBox?.generated ? (
                            <button
                              onClick={() => selectedSlot && updateBox(selectedSlot, { generated: null })}
                              className="text-[11px] text-[#a3a3a3] hover:text-[#1e1b4b]"
                            >
                              {selectedBox.cleaned ? "Revert to cleaned" : "Revert to crop"}
                            </button>
                          ) : selectedBox?.cleaned ? (
                            <button
                              onClick={() => selectedSlot && updateBox(selectedSlot, { cleaned: null })}
                              className="text-[11px] text-[#a3a3a3] hover:text-[#1e1b4b]"
                            >
                              Revert to crop
                            </button>
                          ) : (
                            <span />
                          )}
                          {selectedSlot && (
                            <button
                              onClick={openEraser}
                              className="text-[11px] font-medium text-[#6366f1] hover:text-[#4f46e5]"
                            >
                              Polish with eraser
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Color swatches — shared with every bundle's Color picker elsewhere in the app */}
                <div className="shrink-0 border-b border-[#f0f0f0] p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#a3a3a3]">Color swatches</p>
                    <button
                      onClick={() => setPickingSwatch((p) => !p)}
                      disabled={!screenshot}
                      aria-label="Sample a color from the screenshot"
                      title={screenshot ? "Sample a color from the screenshot" : "Upload a screenshot first"}
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        pickingSwatch
                          ? "border-[#818cf8]/40 bg-[#818cf8]/10 text-[#818cf8]"
                          : "border-[#e4e4e7] text-[#7B7B7B] hover:bg-[#fafafa]"
                      }`}
                    >
                      <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                        <path
                          d="M11.3 2.3a2 2 0 0 1 2.83 2.83l-1.1 1.1 1.06 1.06-1.06 1.06-1.06-1.06-5.6 5.6-2.5.7.7-2.5 5.6-5.6-1.06-1.06L10.2 3.4l1.1-1.1Z"
                          stroke="currentColor"
                          strokeWidth="1.2"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </div>
                  {pickingSwatch && (
                    <p className="mb-2 text-[10px] leading-snug text-[#818cf8]">
                      Click anywhere on the screenshot to sample that pixel&apos;s color.
                    </p>
                  )}
                  <ColorPicker value={swatchDraft} onChange={setSwatchDraft} placeholder="#E7CF88" />
                  <p className="mt-2 text-[10px] leading-snug text-[#a3a3a3]">
                    A workbench, not a real field — sample or mix a solid color or gradient, then hit + to save it.
                    Saved swatches show up in every bundle&apos;s Color picker.
                  </p>
                </div>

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
                                      onChange={(e) => updateBox(slot.id, { removeBg: e.target.checked, polished: null })}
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
                                          onChange={(e) => updateBox(slot.id, { tolerance: Number(e.target.value), polished: null })}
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
                                          onChange={(e) => updateBox(slot.id, { choke: Number(e.target.value), polished: null })}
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
                                        disabled={box.eraseRects.length > 0}
                                        value={box.outputWidth}
                                        onChange={(e) => updateBox(slot.id, { outputWidth: Math.max(1, Number(e.target.value) || 1) })}
                                        className="h-7 w-full min-w-0 rounded-md border border-[#e4e4e7] bg-white px-2 text-[11px] text-[#1e1b4b] outline-none focus:border-[#818cf8] disabled:bg-[#f4f4f5] disabled:text-[#a3a3a3]"
                                      />
                                      <span className="shrink-0 text-[10px] text-[#a3a3a3]">×</span>
                                      <input
                                        type="number"
                                        min={1}
                                        disabled={box.eraseRects.length > 0}
                                        value={box.outputHeight}
                                        onChange={(e) => updateBox(slot.id, { outputHeight: Math.max(1, Number(e.target.value) || 1) })}
                                        className="h-7 w-full min-w-0 rounded-md border border-[#e4e4e7] bg-white px-2 text-[11px] text-[#1e1b4b] outline-none focus:border-[#818cf8] disabled:bg-[#f4f4f5] disabled:text-[#a3a3a3]"
                                      />
                                      <span className="shrink-0 text-[10px] text-[#a3a3a3]">px</span>
                                    </div>
                                    <p className="text-[10px] leading-snug text-[#a3a3a3]">
                                      {box.eraseRects.length > 0
                                        ? "Not used while cleaning elements — the output keeps the frame's exact selection size below, untouched outside the marked areas."
                                        : `Defaults to this slot's real size in the store (${slot.defaultOutputWidth}×${slot.defaultOutputHeight}). This is the shape generation targets — independent of the crop box above, which only picks what content to reference.`}
                                    </p>
                                  </div>

                                  <div className="flex flex-col gap-1.5 border-t border-[#e4e4e7] pt-2">
                                    <div className="flex items-center justify-between">
                                      <p className="text-[10px] font-medium text-[#7B7B7B]">Step 1 — Clean elements</p>
                                      <button
                                        onClick={() => addEraseRect(slot.id)}
                                        className="text-[11px] font-medium text-[#6366f1] hover:text-[#4f46e5]"
                                      >
                                        + Add area to remove
                                      </button>
                                    </div>
                                    {box.eraseRects.length > 0 && (
                                      <div className="flex flex-col gap-1">
                                        {box.eraseRects.map((er, i) => (
                                          <button
                                            key={er.id}
                                            onClick={() => setSelectedEraseId(er.id)}
                                            className={`flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left transition-colors ${
                                              selectedEraseId === er.id
                                                ? "border-[#ef4444]/40 bg-[#ef4444]/5"
                                                : "border-[#e4e4e7] bg-white hover:bg-[#fafafa]"
                                            }`}
                                          >
                                            <span className="text-[11px] text-[#404040]">Area {i + 1}</span>
                                            <span
                                              role="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                removeEraseRect(slot.id, er.id);
                                              }}
                                              className="text-[11px] text-[#a3a3a3] hover:text-[#ef4444]"
                                            >
                                              Remove
                                            </span>
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                    <p className="text-[10px] leading-snug text-[#a3a3a3]">
                                      Drag red boxes onto anything inside the frame you want erased (e.g. the products baked into a
                                      bundle screenshot). Those areas are smoothly filled in from the surrounding background — no AI
                                      call, works best on flat colors and gradients. Every other pixel stays exactly as-is.
                                    </p>
                                    <button
                                      onClick={() => cleanAsset(slot, box)}
                                      disabled={box.eraseRects.length === 0 || box.cleaning}
                                      className="flex h-8 w-full items-center justify-center rounded-md border border-[#ef4444]/40 bg-[#ef4444]/10 text-[11px] font-medium text-[#ef4444] transition-opacity disabled:opacity-50"
                                    >
                                      {box.cleaning ? "Cleaning…" : box.cleaned ? "Clean again" : "Clean"}
                                    </button>
                                    {box.cleanError && (
                                      <p className="text-[10px] leading-snug text-[#ef4444]">{box.cleanError}</p>
                                    )}
                                  </div>

                                  <div className="flex flex-col gap-1.5 border-t border-[#e4e4e7] pt-2">
                                    <p className="text-[10px] font-medium text-[#7B7B7B]">Step 2 — Generate</p>
                                    <p className="text-[10px] leading-snug text-[#a3a3a3]">
                                      {box.cleaned
                                        ? "Recreates a fresh asset from the cleaned result above, at this slot's output size."
                                        : "Recreates a fresh, isolated asset from the frame selection, at this slot's output size."}
                                    </p>
                                    <textarea
                                      value={box.extraPrompt}
                                      onChange={(e) => updateBox(slot.id, { extraPrompt: e.target.value })}
                                      placeholder="Optional — add context for the result, e.g. &quot;make the gems teal&quot; or &quot;remove the sparkle icon&quot;"
                                      rows={2}
                                      className="w-full resize-none rounded-md border border-[#e4e4e7] bg-white px-2 py-1.5 text-[11px] leading-snug text-[#1e1b4b] outline-none transition-colors placeholder:text-[#a3a3a3] focus:border-[#818cf8] focus:ring-1 focus:ring-[#818cf8]/30"
                                    />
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
