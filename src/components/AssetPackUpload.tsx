"use client";

import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { parseAssetPack, type AssetPackMatch } from "@/lib/assetPack";
import type { AssetPackKeyRef, AssetPackTarget } from "@/store/editorStore";

export default function AssetPackUpload({
  onApply,
  onReset,
}: {
  onApply: (assets: AssetPackTarget[]) => void;
  onReset: (keys: AssetPackKeyRef[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [matches, setMatches] = useState<AssetPackMatch[]>([]);
  const [unmatched, setUnmatched] = useState<string[]>([]);
  const [pendingFilename, setPendingFilename] = useState<string>("");
  const [applied, setApplied] = useState<{ filename: string; keys: AssetPackKeyRef[] } | null>(null);

  const hasFile = loading || !!error || matches.length > 0 || unmatched.length > 0 || !!applied;

  async function handleFile(file: File) {
    setError(null);
    setApplied(null);
    setLoading(true);
    setPendingFilename(file.name);
    try {
      const result = await parseAssetPack(file);
      setMatches(result.matches);
      setUnmatched(result.unmatched);
    } catch {
      setError("Couldn't read that file — make sure it's a .zip archive.");
      setMatches([]);
      setUnmatched([]);
    } finally {
      setLoading(false);
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  function clearReview() {
    matches.forEach((m) => URL.revokeObjectURL(m.previewUrl));
    setMatches([]);
    setUnmatched([]);
    setError(null);
    setPendingFilename("");
  }

  function handleReplaceAll() {
    onApply(matches.map((m) => ({ target: m.target, key: m.key, file: m.file } as AssetPackTarget)));
    setApplied({ filename: pendingFilename, keys: matches.map((m) => ({ target: m.target, key: m.key } as AssetPackKeyRef)) });
    clearReview();
  }

  function handleRemove() {
    if (applied) {
      onReset(applied.keys);
      setApplied(null);
    } else {
      clearReview();
    }
  }

  const hasResult = matches.length > 0 || unmatched.length > 0;

  return (
    <div className="flex flex-col gap-2">
      <div
        className="relative flex h-20 w-full items-center justify-between rounded-xl border border-dashed bg-white px-[22px] py-[14px] transition-all duration-150"
        style={{
          borderColor: dragging ? "rgba(129,140,248,0.9)" : "rgba(113,113,122,0.4)",
          backgroundColor: dragging ? "#f0f0ff" : "#ffffff",
          transform: dragging ? "scale(1.01)" : "scale(1)",
          cursor: hasFile ? "default" : "pointer",
        }}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
        onDrop={handleDrop}
        onClick={hasFile ? undefined : () => inputRef.current?.click()}
      >
        <input ref={inputRef} type="file" accept=".zip" className="hidden" onChange={handleChange} />
        <div className="flex items-center gap-3">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M3 4h10M6 4v8M10 4v8" stroke="#71717A" strokeOpacity="0.7" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-[12px] font-medium leading-4 text-[#18181b]">Asset pack</p>
            {hasFile && !error && (
              <p className="mt-0.5 max-w-[110px] truncate text-[11px] text-[#7B7B7B]">
                {loading ? "Reading .zip…" : applied ? applied.filename : pendingFilename}
              </p>
            )}
          </div>
        </div>
        {hasFile ? (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); handleRemove(); }}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-[#e4e4e7] px-2.5 text-[12px] text-[#7B7B7B] hover:border-[#fca5a5] hover:bg-[#fef2f2] hover:text-[#ef4444]"
          >
            Remove
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
            className="flex h-9 shrink-0 items-center gap-2 rounded-md border border-[#e4e4e7] bg-white px-3 py-2 text-[14px] font-medium text-[#18181b] shadow-[0px_1px_2px_rgba(0,0,0,0.06),0px_1px_3px_rgba(0,0,0,0.1)]"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M8 3v10M3 8h10" stroke="#18181B" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            Upload
          </button>
        )}
      </div>

      {applied && (
        <p className="px-1 text-[11px] text-[#a3a3a3]">
          Replaced {applied.keys.length} asset{applied.keys.length === 1 ? "" : "s"}. Remove the file to go back to defaults.
        </p>
      )}

      {error && <p className="px-1 text-[11px] text-[#ef4444]">{error}</p>}

      <AnimatePresence>
        {hasResult && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden rounded-xl border border-[#e4e4e7] bg-[#fafafa]"
          >
            <div className="flex flex-col gap-2 p-3">
              {matches.map((m) => (
                <div key={`${m.target}:${m.key}`} className="flex items-center gap-2.5 rounded-lg bg-white px-2.5 py-2">
                  {m.key === "font" ? (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#e4e4e7] bg-[#f4f4f5] text-[11px] font-semibold text-[#7B7B7B]">
                      Aa
                    </div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.previewUrl} alt="" className="h-8 w-8 shrink-0 rounded-md border border-[#e4e4e7] object-cover" />
                  )}
                  <p className="flex-1 truncate text-[12px] text-[#7B7B7B]">{m.filename}</p>
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" className="shrink-0">
                    <path d="M3 8h10M9 4l4 4-4 4" stroke="#a3a3a3" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="shrink-0 text-[12px] font-medium text-[#1e1b4b]">{m.label}</span>
                </div>
              ))}

              {unmatched.length > 0 && (
                <p className="px-1 text-[11px] text-[#a3a3a3]">
                  Not recognized: {unmatched.join(", ")}
                </p>
              )}

              {matches.length === 0 ? (
                <p className="px-1 text-[11px] text-[#a3a3a3]">
                  No recognizable assets found. See the naming reference above for expected filenames.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleReplaceAll}
                  className="flex h-9 w-full items-center justify-center rounded-md bg-[#818cf8] text-[13px] font-medium text-white transition-opacity hover:opacity-90"
                >
                  {`Replace all (${matches.length})`}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
