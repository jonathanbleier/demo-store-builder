"use client";

import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ComponentRow from "./ComponentRow";
import type { BlockType } from "@/store/editorStore";

interface AddOfferModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (type: BlockType, label: string) => void;
  anchorEl?: HTMLElement | null;
}

const OFFER_ROWS: { type: BlockType; title: string; subtitle: string; iconBg: string; count: 1 | 2 | 3 | 4 }[] = [
  { type: "bundle-1", title: "Bundle / 1 in a row", subtitle: "Offers", iconBg: "#ddd6fe", count: 1 },
  { type: "bundle-2", title: "Bundle / 2 in a row", subtitle: "Offers", iconBg: "#ddd6fe", count: 2 },
  { type: "bundle-3", title: "Bundle / 3 in a row", subtitle: "Offers", iconBg: "#ddd6fe", count: 3 },
];

export default function AddOfferModal({ open, onClose, onAdd, anchorEl }: AddOfferModalProps) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  function handleAdd(type: BlockType, label: string) {
    onAdd(type, label);
    onClose();
  }

  const rect = anchorEl?.getBoundingClientRect();
  const top = rect ? rect.top : 100;
  const left = rect ? rect.right + 12 : 432;

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Invisible close layer — no blur/backdrop */}
          <div className="fixed inset-0 z-40" onClick={onClose} />

          {/* Floating panel anchored next to Add button */}
          <motion.div
            className="fixed z-50 overflow-hidden bg-white"
            style={{
              width: 320,
              borderRadius: 20,
              top,
              left,
              boxShadow: "0 8px 32px rgba(0,0,0,0.14), 0 2px 8px rgba(0,0,0,0.08)",
            }}
            initial={{ opacity: 0, scale: 0.96, x: -8 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.96, x: -8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#f0f0f0] px-6 py-4">
              <p className="text-[18px] font-semibold tracking-[-0.3px] text-[#1e1b4b]">Add Offer</p>
              <button
                onClick={onClose}
                className="flex h-7 w-7 items-center justify-center rounded-md text-[#7B7B7B] transition-colors hover:bg-[#f4f4f5] hover:text-[#1e1b4b]"
                aria-label="Close"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M12 4 4 12M4 4l8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="py-2">
              <p className="px-4 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#a3a3a3]">
                Offers
              </p>
              {OFFER_ROWS.map((row) => (
                <ComponentRow
                  key={row.type}
                  title={row.title}
                  subtitle={row.subtitle}
                  iconBg={row.iconBg}
                  count={row.count}
                  onAdd={() => handleAdd(row.type, row.title)}
                />
              ))}
            </div>

            <div className="h-3" />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
