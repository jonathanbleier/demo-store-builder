"use client";

import { useRef, useState } from "react";
import { CirclePlus, RotateCcw } from "lucide-react";
import UploadCard from "./UploadCard";
import AssetPackTab from "./AssetPackTab";
import BlocksTab from "./BlocksTab";
import Tooltip from "./Tooltip";
import AddOfferModal from "./AddOfferModal";
import CutterModal from "./CutterModal";
import { useEditorStore } from "@/store/editorStore";
import type { BrandKit, BlockType } from "@/store/editorStore";
import { DEFAULT_ASSETS } from "@/lib/defaults";

const APPCHARGE_LOGO = "/appcharge.svg";

export default function Sidebar() {
  const { activeTab, setActiveTab, brandKit, uploadAsset, applyAssetPack, resetAssetPack, addOffer, resetToDefaults, setActiveBlock } = useEditorStore();
  const addBtnRef = useRef<HTMLButtonElement>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [cutterOpen, setCutterOpen] = useState(false);
  // Bumped on every reset and used as a `key` below — forces the tab content (and any
  // local component state nested in it: upload widgets, font picker, etc.) to fully
  // remount instead of just re-rendering with reset store values, so nothing stale lingers.
  const [resetKey, setResetKey] = useState(0);
  // Arm-then-confirm on the button itself instead of window.confirm() — native dialogs
  // get silently suppressed by Chrome after repeated use ("prevent this page from
  // creating additional dialogs"), which made Reset look like a no-op.
  const [confirmingReset, setConfirmingReset] = useState(false);
  const confirmTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleResetClick() {
    if (!confirmingReset) {
      setConfirmingReset(true);
      confirmTimeoutRef.current = setTimeout(() => setConfirmingReset(false), 3000);
      return;
    }
    if (confirmTimeoutRef.current) clearTimeout(confirmTimeoutRef.current);
    setConfirmingReset(false);
    resetToDefaults();
    setModalOpen(false);
    setCutterOpen(false);
    setResetKey((k) => k + 1);
  }

  return (
    <aside className="flex h-full flex-col overflow-hidden bg-[#F7F7F7]">

      {/* ── Fixed zone: logo + tabs + title row ── */}
      <div className="shrink-0 pl-7 pt-8">

        {/* Logo */}
        <div className="mb-6 flex items-center gap-[5px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={APPCHARGE_LOGO}
            alt="Appcharge"
            style={{ width: 111, height: 22 }}
            className="object-contain"
          />
          <span className="text-[17px] font-extrabold uppercase tracking-[-0.4px] text-[#1e1b4b] opacity-90">
            DEMOtool
          </span>
        </div>

        {/* Tab switcher — top part of the merged card */}
        <div className="rounded-t-[20px] border border-b-0 border-[#E8E8E8] bg-white p-4 shadow-sm">
          <div className="flex gap-1.5">
            <Tooltip content="Blocks" side="bottom">
              <button
                onClick={() => setActiveTab("blocks")}
                className={`flex h-9 w-9 items-center justify-center rounded-md border-[0.5px] transition-colors duration-150 ${
                  activeTab === "blocks"
                    ? "border-[#e4e4e7] bg-[#f4f4f5] text-[#1e1b4b]"
                    : "border-[#e4e4e7] bg-white text-[#7B7B7B] hover:bg-[#f9f9fa]"
                }`}
                aria-label="Blocks"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <rect x="1" y="1" width="6" height="6" rx="1" fill="currentColor" opacity="0.8" />
                  <rect x="9" y="1" width="6" height="6" rx="1" fill="currentColor" opacity="0.8" />
                  <rect x="1" y="9" width="6" height="6" rx="1" fill="currentColor" opacity="0.8" />
                  <rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" opacity="0.8" />
                </svg>
              </button>
            </Tooltip>

            <Tooltip content="Brand Kit" side="bottom">
              <button
                onClick={() => setActiveTab("brand-kit")}
                className={`flex h-9 w-9 items-center justify-center rounded-md border-[0.5px] transition-colors duration-150 ${
                  activeTab === "brand-kit"
                    ? "border-[#e4e4e7] bg-[#f4f4f5] text-[#1e1b4b]"
                    : "border-[#e4e4e7] bg-white text-[#7B7B7B] hover:bg-[#f9f9fa]"
                }`}
                aria-label="Brand Kit"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M2 8C2 4.686 4.686 2 8 2s6 2.686 6 6c0 1.657-1.343 3-3 3H9.5a1 1 0 0 0-1 1c0 .265.105.52.293.707A1 1 0 0 1 8 14c-3.314 0-6-2.686-6-6Z"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <circle cx="5.5" cy="9.5" r="1" fill="currentColor" />
                  <circle cx="5.5" cy="6.5" r="1" fill="currentColor" />
                  <circle cx="8" cy="5" r="1" fill="currentColor" />
                  <circle cx="10.5" cy="6.5" r="1" fill="currentColor" />
                </svg>
              </button>
            </Tooltip>

            <Tooltip content="Asset Pack" side="bottom">
              <button
                onClick={() => setActiveTab("asset-pack")}
                className={`flex h-9 w-9 items-center justify-center rounded-md border-[0.5px] transition-colors duration-150 ${
                  activeTab === "asset-pack"
                    ? "border-[#e4e4e7] bg-[#f4f4f5] text-[#1e1b4b]"
                    : "border-[#e4e4e7] bg-white text-[#7B7B7B] hover:bg-[#f9f9fa]"
                }`}
                aria-label="Asset Pack"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h4A1.5 1.5 0 0 1 9 4.5v4A1.5 1.5 0 0 1 7.5 10h-4A1.5 1.5 0 0 1 2 8.5v-4Z" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M7 7.5A1.5 1.5 0 0 1 8.5 6h4A1.5 1.5 0 0 1 14 7.5v4a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 7 11.5v-4Z" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="1.4" />
                </svg>
              </button>
            </Tooltip>

            <Tooltip content="Cutter" side="bottom">
              <button
                onClick={() => { setActiveBlock(""); setCutterOpen(true); }}
                className="flex h-9 w-9 items-center justify-center rounded-md border-[0.5px] border-[#e4e4e7] bg-white text-[#7B7B7B] transition-colors duration-150 hover:bg-[#f9f9fa]"
                aria-label="Cutter"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <circle cx="4" cy="4" r="1.75" stroke="currentColor" strokeWidth="1.4" />
                  <circle cx="4" cy="12" r="1.75" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M5.3 5.1 13 12M13 4l-7.7 6.9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
              </button>
            </Tooltip>

            <Tooltip content={confirmingReset ? "Click again to confirm" : "Reset to defaults"} side="bottom">
              <button
                onClick={handleResetClick}
                onBlur={() => setConfirmingReset(false)}
                className={`flex h-9 items-center justify-center gap-1.5 rounded-md px-2.5 text-white transition-colors duration-150 ${
                  confirmingReset ? "bg-[#ef4444] hover:bg-[#dc2626]" : "bg-[#818cf8] hover:bg-[#6f7ce8]"
                }`}
                aria-label="Reset to defaults"
              >
                <RotateCcw size={15} />
                {confirmingReset && <span className="whitespace-nowrap text-[12px] font-medium">Sure?</span>}
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Title row — seamlessly connected to the tab card above */}
        <div className="border-x border-b-0 border-[#E8E8E8] bg-white px-6 py-3">
          {activeTab === "blocks" ? (
            <div className="flex items-center justify-between">
              <div className="flex flex-col gap-[2px]">
                <p className="text-[14px] font-normal leading-5 text-[#404040]">
                  Royal Blast
                </p>
                <p className="text-sm text-[#71717a]">Version 01</p>
              </div>
              <button
                ref={addBtnRef}
                onClick={() => setModalOpen(true)}
                className="flex h-9 items-center gap-1.5 rounded-lg bg-[#818cf8] px-4 py-2 text-[14px] font-medium text-white"
              >
                Add
                <CirclePlus size={12} />
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-[2px]">
              <p className="text-[14px] font-normal leading-5 text-[#404040]">
                {activeTab === "brand-kit" ? "Brand Kit" : "Asset Pack"}
              </p>
              <p className="text-sm text-[#71717a]">Version 01</p>
            </div>
          )}
        </div>
      </div>

      {/* ── Scrollable zone ── */}
      <div className="panel-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto pl-7 pb-6">
        {activeTab === "blocks" ? (
          <BlocksTab key={resetKey} />
        ) : activeTab === "brand-kit" ? (
          <BrandKitTab key={resetKey} assets={brandKit} onUpload={uploadAsset} />
        ) : (
          <AssetPackTab key={resetKey} onApply={applyAssetPack} onReset={resetAssetPack} />
        )}
      </div>

      {/* Add Offer Modal */}
      <AddOfferModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onAdd={(type: BlockType, label: string) => addOffer(type, label)}
        anchorEl={addBtnRef.current}
      />

      {/* Screenshot Cutter Modal */}
      <CutterModal key={resetKey} open={cutterOpen} onClose={() => setCutterOpen(false)} />
    </aside>
  );
}

/* ─── Brand Kit tab — scrollable content only ─── */
function BrandKitTab({
  assets,
  onUpload,
}: {
  assets: BrandKit;
  onUpload: (key: keyof BrandKit, file: File | null) => void;
}) {
  return (
    <div className="rounded-b-[20px] border border-t-0 border-[#E8E8E8] bg-white shadow-sm">
      <div className="flex flex-col gap-3 px-6 pb-6 pt-3">
        <UploadCard
          label="Background image"
          value={assets.backgroundImage || DEFAULT_ASSETS.background}
          onUpload={(f) => onUpload("backgroundImage", f)}
          onRemove={() => onUpload("backgroundImage", null)}
          thumbWidth={24}
          thumbHeight={50}
        />
        <UploadCard
          label="Logo"
          value={assets.logo || DEFAULT_ASSETS.logo}
          onUpload={(f) => onUpload("logo", f)}
          onRemove={() => onUpload("logo", null)}
        />
        <UploadCard
          label="Profile image"
          value={assets.profileImage || DEFAULT_ASSETS.profileImage}
          onUpload={(f) => onUpload("profileImage", f)}
          onRemove={() => onUpload("profileImage", null)}
        />
        <UploadCard
          label="Button image"
          value={assets.buttonImage || DEFAULT_ASSETS.buttonImage}
          onUpload={(f) => onUpload("buttonImage", f)}
          onRemove={() => onUpload("buttonImage", null)}
        />
        <UploadCard
          label="Sale Badge"
          value={assets.badge || DEFAULT_ASSETS.badge}
          onUpload={(f) => onUpload("badge", f)}
          onRemove={() => onUpload("badge", null)}
        />
        <UploadCard
          label="Emblem"
          value={assets.emblem || DEFAULT_ASSETS.emblem}
          onUpload={(f) => onUpload("emblem", f)}
          onRemove={() => onUpload("emblem", null)}
        />
        <UploadCard
          label="Ribbon"
          value={assets.rightRibbon || DEFAULT_ASSETS.rightRibbon}
          onUpload={(f) => onUpload("rightRibbon", f)}
          onRemove={() => onUpload("rightRibbon", null)}
        />
        <FontUploadCard
          value={assets.font || DEFAULT_ASSETS.font}
          defaultFilename="StoreOfferFont.ttf"
          onUpload={(f) => onUpload("font", f)}
          onRemove={() => onUpload("font", null)}
        />
      </div>
    </div>
  );
}

/* ─── Font upload card ─── */
function FontUploadCard({
  value,
  defaultFilename,
  onUpload,
  onRemove,
}: {
  value: string | null;
  defaultFilename?: string;
  onUpload: (f: File) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [filename, setFilename] = useState("");
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) { setFilename(file.name); onUpload(file); }
    e.target.value = "";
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
    if (file) { setFilename(file.name); onUpload(file); }
  }

  const borderColor = dragging
    ? "rgba(129,140,248,0.9)"
    : hovered ? "rgba(113,113,122,0.65)" : "rgba(113,113,122,0.4)";
  const bg = dragging ? "#f0f0ff" : hovered ? "#f9f9fb" : "#ffffff";

  return (
    <div
      className="relative flex h-20 w-full items-center justify-between rounded-xl border border-dashed bg-white px-[22px] py-[14px] transition-all duration-150"
      style={{
        borderColor,
        backgroundColor: bg,
        transform: dragging ? "scale(1.01)" : "scale(1)",
        cursor: "pointer",
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
    >
      <input ref={inputRef} type="file" accept=".ttf,.otf,.woff,.woff2" className="hidden" onChange={handleChange} />

      <div className="flex items-center gap-3">
        <div className="flex h-6 w-6 shrink-0 items-center justify-center">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M3 4h10M6 4v8M10 4v8" stroke="#71717A" strokeOpacity="0.7" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        </div>
        <div>
          <p className="text-[12px] font-medium leading-4 text-[#18181b]">Font</p>
          {value && (
            <p className="mt-0.5 max-w-[140px] truncate text-[11px] text-[#7B7B7B]">
              {filename || defaultFilename}
            </p>
          )}
        </div>
      </div>

      {!value ? (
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
      ) : (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onRemove(); setFilename(""); }}
          className="flex h-7 items-center gap-1.5 rounded-md border border-[#e4e4e7] px-2.5 text-[12px] text-[#7B7B7B] hover:border-[#fca5a5] hover:bg-[#fef2f2] hover:text-[#ef4444]"
        >
          Remove
        </button>
      )}
    </div>
  );
}
