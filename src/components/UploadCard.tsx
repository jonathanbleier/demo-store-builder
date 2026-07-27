"use client";

import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

function IconInfo() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="8" cy="8" r="6.5" stroke="#71717A" strokeOpacity="0.7" />
      <path d="M8 7v4" stroke="#71717A" strokeOpacity="0.7" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="8" cy="5.5" r="0.75" fill="#71717A" fillOpacity="0.7" />
    </svg>
  );
}

function IconPlus() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M8 3v10M3 8h10" stroke="#18181B" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg width="9" height="9" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M1 3h10M4 3V2a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1M10 3l-.8 7a1 1 0 0 1-1 .9H3.8a1 1 0 0 1-1-.9L2 3" stroke="white" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface UploadCardProps {
  label: string;
  value: string | null;
  filename?: string;
  onUpload: (file: File) => void;
  onRemove?: () => void;
  /** Thumbnail box size in px — defaults to a 90x50 landscape swatch. Pass a size matching
   * the asset's real usage ratio (e.g. the phone frame's 320x680 for a background image) so
   * the preview isn't misleadingly cropped into the wrong orientation. */
  thumbWidth?: number;
  thumbHeight?: number;
}

export default function UploadCard({
  label,
  value,
  filename,
  onUpload,
  onRemove,
  thumbWidth = 90,
  thumbHeight = 50,
}: UploadCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [thumbHovered, setThumbHovered] = useState(false);
  const [cardHovered, setCardHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [storedFilename, setStoredFilename] = useState<string>("");

  function triggerInput() {
    inputRef.current?.click();
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      setStoredFilename(file.name);
      onUpload(file);
    }
    e.target.value = "";
  }

  function handleRemove(e: React.MouseEvent) {
    e.stopPropagation();
    onRemove?.();
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    setDragging(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      setStoredFilename(file.name);
      onUpload(file);
    }
  }

  const hasValue = !!value;
  const displayFilename = filename ?? storedFilename;
  const active = dragging || (cardHovered && !hasValue);

  return (
    <motion.div
      className="relative flex h-20 w-full items-center justify-between rounded-xl border border-dashed bg-white px-[22px] py-[14px]"
      animate={{
        borderColor: dragging
          ? "rgba(129,140,248,0.9)"
          : active
          ? "rgba(113,113,122,0.65)"
          : "rgba(113,113,122,0.4)",
        backgroundColor: dragging ? "#f0f0ff" : active ? "#f9f9fb" : "#ffffff",
        scale: dragging ? 1.01 : 1,
      }}
      transition={{ duration: 0.14, ease: "easeOut" }}
      onHoverStart={() => setCardHovered(true)}
      onHoverEnd={() => setCardHovered(false)}
      onClick={!hasValue ? triggerInput : undefined}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{ cursor: hasValue ? "default" : "pointer" }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleChange}
      />

      {/* Left: info icon + label */}
      <div className="flex items-center gap-3">
        <div className="flex h-6 w-6 shrink-0 items-center justify-center">
          <IconInfo />
        </div>
        <p className="text-[12px] font-medium leading-4 text-[#18181b] whitespace-nowrap">
          {label}
        </p>
      </div>

      {/* Right: Upload button OR thumbnail */}
      <AnimatePresence mode="wait">
        {!hasValue ? (
          /* Empty state — Upload button */
          <motion.button
            key="upload-btn"
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={(e) => { e.stopPropagation(); triggerInput(); }}
            className="flex h-9 shrink-0 items-center gap-2 rounded-md border border-[#e4e4e7] bg-white px-3 py-2 text-[14px] font-medium text-[#18181b] shadow-[0px_1px_2px_rgba(0,0,0,0.06),0px_1px_3px_rgba(0,0,0,0.1)]"
          >
            <IconPlus />
            Upload
          </motion.button>
        ) : (
          /* Loaded state — thumbnail */
          <motion.div
            key="thumbnail"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="relative shrink-0 cursor-pointer overflow-hidden rounded-md border border-[#e4e4e7]"
            style={{ width: thumbWidth, height: thumbHeight }}
            onMouseEnter={() => setThumbHovered(true)}
            onMouseLeave={() => setThumbHovered(false)}
            onClick={triggerInput}
          >
            {/* Thumbnail image */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt={label}
              className="h-full w-full object-cover"
            />

            {/* Hover overlay */}
            <AnimatePresence>
              {thumbHovered && (
                <motion.div
                  className="absolute inset-0 flex items-end rounded-md bg-black/40 p-[10px]"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14 }}
                >
                  <p className="truncate text-[12px] font-medium leading-none text-white [text-shadow:0px_1px_2px_rgba(0,0,0,0.2)] w-[calc(100%-20px)]">
                    {displayFilename}
                  </p>

                  {/* Trash button */}
                  {onRemove && (
                    <motion.button
                      type="button"
                      onClick={handleRemove}
                      className="absolute right-[7px] top-[7px] flex h-[22px] w-[15px] items-center justify-center rounded-[3.5px] bg-white/30"
                      whileHover={{ backgroundColor: "rgba(255,255,255,0.5)" }}
                      transition={{ duration: 0.12 }}
                    >
                      <IconTrash />
                    </motion.button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
