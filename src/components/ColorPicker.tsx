"use client";

import { useEffect, useRef, useState } from "react";
import { useEditorStore } from "@/store/editorStore";

const GRADIENT_RE = /^linear-gradient\((\d+)deg,\s*(#[0-9a-fA-F]{3,8}),\s*(#[0-9a-fA-F]{3,8})\)$/;
const HEX_RE = /^#[0-9a-fA-F]{3,8}$/;

function parseGradient(value: string): { angle: number; from: string; to: string } | null {
  const m = value.match(GRADIENT_RE);
  if (!m) return null;
  return { angle: Number(m[1]), from: m[2], to: m[3] };
}

function buildGradient(angle: number, from: string, to: string): string {
  return `linear-gradient(${angle}deg, ${from}, ${to})`;
}

interface ColorPickerProps {
  value: string;
  onChange: (value: string) => void;
  /** Whether this field's CSS property actually supports a gradient — off for shadow/text colors. */
  allowGradient?: boolean;
  placeholder?: string;
}

export default function ColorPicker({ value, onChange, allowGradient = true, placeholder = "#000000" }: ColorPickerProps) {
  const { savedSwatches, addSwatch, removeSwatch } = useEditorStore();
  const parsed = allowGradient ? parseGradient(value) : null;
  const [tab, setTab] = useState<"solid" | "gradient">(parsed ? "gradient" : "solid");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Closes the popover on any click outside it — the standard "modal-lite" popover pattern
  // used instead of a full backdrop so the rest of the panel stays interactive.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Local fallback stops so switching to the Gradient tab has something sensible to show
  // before the user has ever set one — reuses the current solid color as the gradient's start.
  const gradient = parsed ?? { angle: 135, from: HEX_RE.test(value) ? value : "#E7CF88", to: "#8E6D56" };
  const swatchBackground = parsed ? buildGradient(parsed.angle, parsed.from, parsed.to) : HEX_RE.test(value) ? value : placeholder;

  function setSolid(hex: string) {
    setTab("solid");
    onChange(hex);
  }

  function setGradient(next: Partial<{ angle: number; from: string; to: string }>) {
    const merged = { ...gradient, ...next };
    setTab("gradient");
    onChange(buildGradient(merged.angle, merged.from, merged.to));
  }

  function applySwatch(swatch: string) {
    const swatchGradient = parseGradient(swatch);
    setTab(swatchGradient ? "gradient" : "solid");
    onChange(swatch);
  }

  return (
    <div ref={rootRef} className="relative">
      {/* Compact trigger — the swatch opens the full picker below; the text field stays for
          quick manual edits without opening anything. */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label="Open color picker"
          className={`h-9 w-9 shrink-0 rounded-lg border transition-shadow ${
            open ? "border-[#818cf8] ring-2 ring-[#818cf8]/30" : "border-[#e4e4e7]"
          }`}
          style={{ background: swatchBackground }}
        />
        <input
          type="text"
          value={value}
          onChange={(e) => setSolid(e.target.value)}
          className="h-9 flex-1 rounded-lg border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#1e1b4b] outline-none transition-colors focus:border-[#818cf8] focus:ring-1 focus:ring-[#818cf8]/30"
          placeholder={placeholder}
        />
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 flex flex-col gap-2 rounded-lg border border-[#e4e4e7] bg-white p-3 shadow-lg">
          {allowGradient && (
            <div className="flex gap-1 rounded-md bg-[#f4f4f5] p-0.5">
              <button
                type="button"
                onClick={() => setSolid(HEX_RE.test(value) ? value : gradient.from)}
                className={`flex-1 rounded-[5px] py-1 text-[11px] font-medium transition-colors ${
                  tab === "solid" ? "bg-white text-[#1e1b4b] shadow-sm" : "text-[#7B7B7B]"
                }`}
              >
                Solid
              </button>
              <button
                type="button"
                onClick={() => setGradient({})}
                className={`flex-1 rounded-[5px] py-1 text-[11px] font-medium transition-colors ${
                  tab === "gradient" ? "bg-white text-[#1e1b4b] shadow-sm" : "text-[#7B7B7B]"
                }`}
              >
                Gradient
              </button>
            </div>
          )}

          {tab === "solid" || !allowGradient ? (
            <label className="relative flex h-9 w-full cursor-pointer items-center overflow-hidden rounded-lg border border-[#e4e4e7]">
              <div className="pointer-events-none absolute inset-0" style={{ backgroundColor: HEX_RE.test(value) ? value : placeholder }} />
              <input
                type="color"
                value={HEX_RE.test(value) ? value : placeholder}
                onChange={(e) => setSolid(e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <label
                  className="relative h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[#e4e4e7]"
                  style={{ backgroundColor: gradient.from }}
                >
                  <input
                    type="color"
                    value={gradient.from}
                    onChange={(e) => setGradient({ from: e.target.value })}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
                <label
                  className="relative h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[#e4e4e7]"
                  style={{ backgroundColor: gradient.to }}
                >
                  <input
                    type="color"
                    value={gradient.to}
                    onChange={(e) => setGradient({ to: e.target.value })}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
                <div
                  className="h-9 flex-1 rounded-lg border border-[#e4e4e7]"
                  style={{ background: buildGradient(gradient.angle, gradient.from, gradient.to) }}
                />
              </div>
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-medium text-[#7B7B7B]">Angle</p>
                <p className="text-[10px] text-[#a3a3a3]">{gradient.angle}°</p>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={gradient.angle}
                onChange={(e) => setGradient({ angle: Number(e.target.value) })}
                className="w-full accent-[#818cf8]"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 border-t border-[#f0f0f0] pt-2">
            {savedSwatches.map((swatch) => (
              <div key={swatch} className="group relative">
                <button
                  type="button"
                  onClick={() => applySwatch(swatch)}
                  title={swatch}
                  className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${
                    swatch === value ? "border-[#818cf8] ring-2 ring-[#818cf8]/30" : "border-[#e4e4e7]"
                  }`}
                  style={{ background: swatch }}
                />
                <button
                  type="button"
                  onClick={() => removeSwatch(swatch)}
                  aria-label="Remove swatch"
                  className="absolute -right-1 -top-1 hidden h-3.5 w-3.5 items-center justify-center rounded-full bg-[#71717a] text-white group-hover:flex"
                >
                  <svg width="7" height="7" viewBox="0 0 8 8" fill="none">
                    <path d="M1 1l6 6M7 1l-6 6" stroke="white" strokeWidth="1.3" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => addSwatch(value)}
              title="Save current color as a swatch"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-dashed border-[#a3a3a3] text-[#7B7B7B] hover:border-[#818cf8] hover:text-[#818cf8]"
            >
              <svg width="9" height="9" viewBox="0 0 8 8" fill="none">
                <path d="M4 0v8M0 4h8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
