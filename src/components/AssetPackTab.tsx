"use client";

import AssetPackUpload from "./AssetPackUpload";
import type { AssetPackKeyRef, AssetPackTarget } from "@/store/editorStore";

const REFERENCE_GROUPS: { title: string; rows: { filename: string; label: string }[] }[] = [
  {
    title: "Brand Kit",
    rows: [
      { filename: "logo.png", label: "logo" },
      { filename: "background.png", label: "background" },
      { filename: "button.png", label: "button" },
      { filename: "badge.png", label: "badge" },
      { filename: "emblem.png", label: "emblem" },
      { filename: "ribbon.png", label: "ribbon" },
      { filename: "profile.png", label: "profile" },
      { filename: "font.ttf", label: "font" },
    ],
  },
  {
    title: "Bundle defaults",
    rows: [
      { filename: "balance.png", label: "balance" },
      { filename: "bundle1background.png", label: "bundle1background" },
      { filename: "bundle2background.png", label: "bundle2background" },
      { filename: "bundle3background.png", label: "bundle3background" },
      { filename: "productmain.png", label: "productmain" },
      { filename: "sub1.png … sub6.png", label: "sub1 … sub6" },
    ],
  },
];

export default function AssetPackTab({
  onApply,
  onReset,
}: {
  onApply: (assets: AssetPackTarget[]) => void;
  onReset: (keys: AssetPackKeyRef[]) => void;
}) {
  return (
    <div className="rounded-b-[20px] border border-t-0 border-[#E8E8E8] bg-white shadow-sm">
      <div className="flex flex-col gap-4 px-6 pb-6 pt-3">
        <p className="text-[12px] leading-relaxed text-[#7B7B7B]">
          Upload a .zip with your theme&apos;s images (and optionally a font). Files are matched to a
          slot by their filename, and only the assets included in the pack get replaced — everything
          else keeps its current asset.
        </p>

        <AssetPackUpload onApply={onApply} onReset={onReset} />

        <div className="flex flex-col gap-3 rounded-xl border border-[#e4e4e7] bg-[#fafafa] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#a3a3a3]">
            Recognized filenames
          </p>
          {REFERENCE_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-1.5">
              <p className="text-[11px] font-medium text-[#404040]">{group.title}</p>
              {group.rows.map((row) => (
                <div key={row.filename} className="flex items-center justify-between gap-2">
                  <code className="text-[11px] text-[#7B7B7B]">{row.filename}</code>
                  <span className="text-[11px] text-[#a3a3a3]">{row.label}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
