"use client";

import { useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronDown } from "lucide-react";
import UploadCard from "./UploadCard";
import { useEditorStore, findBlockAnywhere } from "@/store/editorStore";
import type { BundleLayout, ProductItem, Block, HeaderConfig } from "@/store/editorStore";
import { DEFAULT_ASSETS } from "@/lib/defaults";

const DRAWER_WIDTH = 350;

export default function ConfigDrawer() {
  const { headerBlock, footerBlock, items, activeBlock, activeTab, setActiveBlock, updateBlock, updateHeaderConfig, assetOverrides } = useEditorStore();

  // Default product images (fallback display when no upload, or when an asset pack overrides them)
  const mainImgDefault = assetOverrides.productMain || DEFAULT_ASSETS.productMain;
  const subImgDefaults = DEFAULT_ASSETS.productSubs.map(
    (def, i) => assetOverrides[`productSub${i + 1}` as keyof typeof assetOverrides] || def
  );

  const block = activeTab === "blocks" ? findBlockAnywhere(headerBlock, footerBlock, items, activeBlock) : undefined;
  const isBundle = block?.type.startsWith("bundle");
  const isHeader = block?.type === "header";

  return (
    <AnimatePresence>
      {block && (
        <motion.div
          key="config-drawer"
          initial={{ x: DRAWER_WIDTH }}
          animate={{ x: 0 }}
          exit={{ x: DRAWER_WIDTH }}
          transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
          className="absolute right-0 top-0 z-20 h-full overflow-y-auto border-l border-[#E8E8E8] bg-white"
          style={{ width: DRAWER_WIDTH }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={block.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex flex-col"
            >
              {/* Header */}
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#f0f0f0] bg-white px-4 py-3">
                <div>
                  <p className="text-[13px] font-semibold text-[#1e1b4b]">{block.label}</p>
                  <p className="text-[11px] text-[#a3a3a3]">Block settings</p>
                </div>
                <button
                  onClick={() => setActiveBlock("")}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-[#a3a3a3] hover:bg-[#f4f4f5] hover:text-[#1e1b4b]"
                  aria-label="Close"
                >
                  <X size={13} />
                </button>
              </div>

              {/* Body */}
              <div className="flex flex-col divide-y divide-[#f0f0f0]">
                {isHeader && block ? (
                  <HeaderSettings
                    block={block}
                    onChange={(cfg) => updateHeaderConfig(cfg)}
                  />
                ) : isBundle ? (
                  <>
                    {/* ── Layout ── */}
                    <section className="flex flex-col gap-3 px-4 py-4">
                      <SectionLabel>Layout</SectionLabel>
                      {block.type === "bundle-2" || block.type === "bundle-3" ? (
                        <div className="flex h-9 w-full items-center rounded-lg border border-[#e4e4e7] bg-[#f9f9fa] px-3 text-[13px] text-[#7B7B7B]">
                          All main
                        </div>
                      ) : (
                        <div className="relative">
                          <select
                            value={block.config.layout}
                            onChange={(e) =>
                              updateBlock(block.id, { layout: e.target.value as BundleLayout })
                            }
                            className="w-full appearance-none rounded-lg border border-[#e4e4e7] bg-white px-3 py-2 pr-8 text-[13px] text-[#1e1b4b] outline-none focus:border-[#818cf8] focus:ring-1 focus:ring-[#818cf8]/30 cursor-pointer"
                          >
                            <option value="all-main">All main</option>
                            <option value="all-sub">All sub</option>
                            <option value="main-sub">Main + Sub</option>
                          </select>
                          <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#a3a3a3]">
                            <ChevronDown size={13} />
                          </div>
                        </div>
                      )}
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-medium text-[#7B7B7B]">Corner radius</p>
                          <p className="text-[11px] text-[#a3a3a3]">{block.config.cornerRadius ?? 12}px</p>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={40}
                          step={1}
                          value={block.config.cornerRadius ?? 12}
                          onChange={(e) => updateBlock(block.id, { cornerRadius: Number(e.target.value) })}
                          className="w-full accent-[#818cf8]"
                        />
                      </div>
                      <ToggleRow
                        label="Drop shadow"
                        checked={block.config.shadowEnabled ?? false}
                        onChange={(v) => updateBlock(block.id, { shadowEnabled: v })}
                      />
                      {block.config.shadowEnabled && (
                        <>
                          <div>
                            <p className="mb-2 text-[11px] font-medium text-[#7B7B7B]">Shadow color</p>
                            <div className="flex items-center gap-3">
                              <label
                                className="relative h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[#e4e4e7]"
                                style={{ backgroundColor: block.config.shadowColor ?? "#000000" }}
                              >
                                <input
                                  type="color"
                                  value={block.config.shadowColor ?? "#000000"}
                                  onChange={(e) => updateBlock(block.id, { shadowColor: e.target.value })}
                                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                                />
                              </label>
                              <input
                                type="text"
                                value={block.config.shadowColor ?? "#000000"}
                                onChange={(e) => updateBlock(block.id, { shadowColor: e.target.value })}
                                className="h-9 flex-1 rounded-lg border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#1e1b4b] outline-none transition-colors focus:border-[#818cf8] focus:ring-1 focus:ring-[#818cf8]/30"
                                placeholder="#000000"
                              />
                            </div>
                          </div>
                          <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between">
                              <p className="text-[11px] font-medium text-[#7B7B7B]">Shadow Y position</p>
                              <p className="text-[11px] text-[#a3a3a3]">{block.config.shadowOffsetY ?? 8}px</p>
                            </div>
                            <input
                              type="range"
                              min={-20}
                              max={40}
                              step={1}
                              value={block.config.shadowOffsetY ?? 8}
                              onChange={(e) => updateBlock(block.id, { shadowOffsetY: Number(e.target.value) })}
                              className="w-full accent-[#818cf8]"
                            />
                          </div>
                          <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between">
                              <p className="text-[11px] font-medium text-[#7B7B7B]">Shadow opacity</p>
                              <p className="text-[11px] text-[#a3a3a3]">{block.config.shadowOpacity ?? 40}%</p>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={1}
                              value={block.config.shadowOpacity ?? 40}
                              onChange={(e) => updateBlock(block.id, { shadowOpacity: Number(e.target.value) })}
                              className="w-full accent-[#818cf8]"
                            />
                          </div>
                        </>
                      )}
                    </section>

                    {/* ── Background ── */}
                    <section className="flex flex-col gap-3 px-4 py-4">
                      <SectionLabel>Background</SectionLabel>
                      <UploadCard
                        label="Background image"
                        value={block.config.bgImage || (
                          block.type === "bundle-1" ? (assetOverrides.bundle1Background || DEFAULT_ASSETS.bundle1Background) :
                          block.type === "bundle-3" ? (assetOverrides.bundle3Background || DEFAULT_ASSETS.bundle3Background) :
                          (assetOverrides.bundle2Background || DEFAULT_ASSETS.bundle2Background)
                        )}
                        onUpload={(f) => updateBlock(block.id, { bgImage: URL.createObjectURL(f) })}
                        onRemove={() => updateBlock(block.id, { bgImage: null })}
                      />
                      <div>
                        <p className="mb-2 text-[11px] font-medium text-[#7B7B7B]">Color</p>
                        <div className="flex items-center gap-3">
                          <label
                            className="relative h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[#e4e4e7]"
                            style={{ backgroundColor: block.config.bgColor }}
                          >
                            <input
                              type="color"
                              value={block.config.bgColor}
                              onChange={(e) => updateBlock(block.id, { bgColor: e.target.value })}
                              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                            />
                          </label>
                          <input
                            type="text"
                            value={block.config.bgColor}
                            onChange={(e) => updateBlock(block.id, { bgColor: e.target.value })}
                            className="h-9 flex-1 rounded-lg border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#1e1b4b] outline-none transition-colors focus:border-[#818cf8] focus:ring-1 focus:ring-[#818cf8]/30"
                            placeholder="#E7CF88"
                          />
                        </div>
                      </div>
                    </section>

                    {/* ── Ribbons ── */}
                    <section className="flex flex-col gap-3 px-4 py-4">
                      <SectionLabel>Badges</SectionLabel>
                      <ToggleRow
                        label="Sale"
                        checked={block.config.rightDecoration === "badge"}
                        onChange={(v) => updateBlock(block.id, { rightDecoration: v ? "badge" : null })}
                      />
                      {block.config.rightDecoration === "badge" && (
                        <BadgeAdjustSliders
                          scale={block.config.badgeScale ?? 100}
                          offsetX={block.config.badgeOffsetX ?? 0}
                          offsetY={block.config.badgeOffsetY ?? 0}
                          onScaleChange={(v) => updateBlock(block.id, { badgeScale: v })}
                          onOffsetXChange={(v) => updateBlock(block.id, { badgeOffsetX: v })}
                          onOffsetYChange={(v) => updateBlock(block.id, { badgeOffsetY: v })}
                        />
                      )}
                      <ToggleRow
                        label="Ribbon"
                        checked={block.config.rightDecoration === "rightRibbon"}
                        onChange={(v) => updateBlock(block.id, { rightDecoration: v ? "rightRibbon" : null })}
                      />
                      {block.config.rightDecoration === "rightRibbon" && (
                        <BadgeAdjustSliders
                          scale={block.config.ribbonScale ?? 100}
                          offsetX={block.config.ribbonOffsetX ?? 0}
                          offsetY={block.config.ribbonOffsetY ?? 0}
                          onScaleChange={(v) => updateBlock(block.id, { ribbonScale: v })}
                          onOffsetXChange={(v) => updateBlock(block.id, { ribbonOffsetX: v })}
                          onOffsetYChange={(v) => updateBlock(block.id, { ribbonOffsetY: v })}
                        />
                      )}
                      <ToggleRow
                        label="Emblem"
                        checked={block.config.leftDecoration === "emblem"}
                        onChange={(v) => updateBlock(block.id, { leftDecoration: v ? "emblem" : null })}
                      />
                      {block.config.leftDecoration === "emblem" && (
                        <BadgeAdjustSliders
                          scale={block.config.emblemScale ?? 100}
                          offsetX={block.config.emblemOffsetX ?? 0}
                          offsetY={block.config.emblemOffsetY ?? 0}
                          onScaleChange={(v) => updateBlock(block.id, { emblemScale: v })}
                          onOffsetXChange={(v) => updateBlock(block.id, { emblemOffsetX: v })}
                          onOffsetYChange={(v) => updateBlock(block.id, { emblemOffsetY: v })}
                        />
                      )}
                    </section>

                    {/* ── Button ── */}
                    <section className="flex flex-col gap-3 px-4 py-4">
                      <SectionLabel>Button</SectionLabel>
                      <input
                        type="text"
                        value={block.config.buttonAmount}
                        onChange={(e) => updateBlock(block.id, { buttonAmount: e.target.value })}
                        className="h-9 w-full rounded-lg border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#1e1b4b] outline-none transition-colors focus:border-[#818cf8] focus:ring-1 focus:ring-[#818cf8]/30"
                        placeholder="e.g. $99.90"
                      />
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-medium text-[#7B7B7B]">X position</p>
                          <p className="text-[11px] text-[#a3a3a3]">{block.config.buttonOffsetX ?? 0}px</p>
                        </div>
                        <input
                          type="range"
                          min={-160}
                          max={160}
                          step={1}
                          value={block.config.buttonOffsetX ?? 0}
                          onChange={(e) => updateBlock(block.id, { buttonOffsetX: Number(e.target.value) })}
                          className="w-full accent-[#818cf8]"
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-medium text-[#7B7B7B]">Y position</p>
                          <p className="text-[11px] text-[#a3a3a3]">{block.config.buttonOffsetY ?? 0}px</p>
                        </div>
                        <input
                          type="range"
                          min={-80}
                          max={80}
                          step={1}
                          value={block.config.buttonOffsetY ?? 0}
                          onChange={(e) => updateBlock(block.id, { buttonOffsetY: Number(e.target.value) })}
                          className="w-full accent-[#818cf8]"
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-medium text-[#7B7B7B]">Image size</p>
                          <p className="text-[11px] text-[#a3a3a3]">{block.config.buttonScale ?? 100}%</p>
                        </div>
                        <input
                          type="range"
                          min={50}
                          max={150}
                          step={1}
                          value={block.config.buttonScale ?? 100}
                          onChange={(e) => updateBlock(block.id, { buttonScale: Number(e.target.value) })}
                          className="w-full accent-[#818cf8]"
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-medium text-[#7B7B7B]">Font size</p>
                          <p className="text-[11px] text-[#a3a3a3]">{block.config.buttonFontSize ?? 18}px</p>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={28}
                          step={1}
                          value={block.config.buttonFontSize ?? 18}
                          onChange={(e) => updateBlock(block.id, { buttonFontSize: Number(e.target.value) })}
                          className="w-full accent-[#818cf8]"
                        />
                      </div>
                      <div>
                        <p className="mb-2 text-[11px] font-medium text-[#7B7B7B]">Price color</p>
                        <div className="flex items-center gap-3">
                          <label
                            className="relative h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[#e4e4e7]"
                            style={{ backgroundColor: block.config.buttonAmountColor ?? "#FFFFFF" }}
                          >
                            <input
                              type="color"
                              value={block.config.buttonAmountColor ?? "#FFFFFF"}
                              onChange={(e) => updateBlock(block.id, { buttonAmountColor: e.target.value })}
                              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                            />
                          </label>
                          <input
                            type="text"
                            value={block.config.buttonAmountColor ?? "#FFFFFF"}
                            onChange={(e) => updateBlock(block.id, { buttonAmountColor: e.target.value })}
                            className="h-9 flex-1 rounded-lg border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#1e1b4b] outline-none transition-colors focus:border-[#818cf8] focus:ring-1 focus:ring-[#818cf8]/30"
                            placeholder="#FFFFFF"
                          />
                        </div>
                      </div>
                    </section>

                    {/* ── Products ── */}
                    <section className="flex flex-col gap-4 px-4 py-4">
                      <SectionLabel>Products</SectionLabel>

                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-medium text-[#7B7B7B]">X position</p>
                          <p className="text-[11px] text-[#a3a3a3]">{block.config.productOffsetX ?? 0}px</p>
                        </div>
                        <input
                          type="range"
                          min={-160}
                          max={160}
                          step={1}
                          value={block.config.productOffsetX ?? 0}
                          onChange={(e) => updateBlock(block.id, { productOffsetX: Number(e.target.value) })}
                          className="w-full accent-[#818cf8]"
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-medium text-[#7B7B7B]">Y position</p>
                          <p className="text-[11px] text-[#a3a3a3]">{block.config.productOffsetY ?? 0}px</p>
                        </div>
                        <input
                          type="range"
                          min={-80}
                          max={80}
                          step={1}
                          value={block.config.productOffsetY ?? 0}
                          onChange={(e) => updateBlock(block.id, { productOffsetY: Number(e.target.value) })}
                          className="w-full accent-[#818cf8]"
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-medium text-[#7B7B7B]">Image scale</p>
                          <p className="text-[11px] text-[#a3a3a3]">{block.config.productImageScale ?? 100}%</p>
                        </div>
                        <input
                          type="range"
                          min={50}
                          max={150}
                          step={1}
                          value={block.config.productImageScale ?? 100}
                          onChange={(e) => updateBlock(block.id, { productImageScale: Number(e.target.value) })}
                          className="w-full accent-[#818cf8]"
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-medium text-[#7B7B7B]">Amount scale</p>
                          <p className="text-[11px] text-[#a3a3a3]">{block.config.productAmountScale ?? 100}%</p>
                        </div>
                        <input
                          type="range"
                          min={50}
                          max={150}
                          step={1}
                          value={block.config.productAmountScale ?? 100}
                          onChange={(e) => updateBlock(block.id, { productAmountScale: Number(e.target.value) })}
                          className="w-full accent-[#818cf8]"
                        />
                      </div>
                      <div>
                        <p className="mb-2 text-[11px] font-medium text-[#7B7B7B]">Amount color</p>
                        <div className="flex items-center gap-3">
                          <label
                            className="relative h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[#e4e4e7]"
                            style={{ backgroundColor: block.config.productAmountColor ?? "#FFFFFF" }}
                          >
                            <input
                              type="color"
                              value={block.config.productAmountColor ?? "#FFFFFF"}
                              onChange={(e) => updateBlock(block.id, { productAmountColor: e.target.value })}
                              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                            />
                          </label>
                          <input
                            type="text"
                            value={block.config.productAmountColor ?? "#FFFFFF"}
                            onChange={(e) => updateBlock(block.id, { productAmountColor: e.target.value })}
                            className="h-9 flex-1 rounded-lg border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#1e1b4b] outline-none transition-colors focus:border-[#818cf8] focus:ring-1 focus:ring-[#818cf8]/30"
                            placeholder="#FFFFFF"
                          />
                        </div>
                      </div>
                      <ToggleRow
                        label="Amount shadow"
                        checked={block.config.productAmountShadow ?? true}
                        onChange={(v) => updateBlock(block.id, { productAmountShadow: v })}
                      />

                      {/* Bundle 2: 1 or 2 products mirrored the same way in each comp */}
                      {block.type === "bundle-2" && (
                        <>
                          <div className="flex flex-col gap-2">
                            <p className="text-[11px] font-medium text-[#7B7B7B]">Product 1</p>
                            <ProductRow
                              product={block.config.mainProduct}
                              defaultImage={mainImgDefault}
                              onImageChange={(img) => updateBlock(block.id, { mainProduct: { ...block.config.mainProduct, image: img } })}
                              onAmountChange={(amt) => updateBlock(block.id, { mainProduct: { ...block.config.mainProduct, amount: amt } })}
                              onSaleChange={(show, sale) => updateBlock(block.id, { mainProduct: { ...block.config.mainProduct, showSale: show, saleAmount: sale } })}
                            />
                          </div>
                          <ToggleRow
                            label="Product 2"
                            checked={block.config.subProducts[0]?.visible ?? false}
                            onChange={(v) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === 0 ? { ...s, visible: v } : s) })}
                          />
                          {block.config.subProducts[0]?.visible && (
                            <div className="flex flex-col gap-2">
                              <ProductRow
                                product={block.config.subProducts[0]}
                                defaultImage={subImgDefaults[0]}
                                hideSale
                                onImageChange={(img) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === 0 ? { ...s, image: img } : s) })}
                                onAmountChange={(amt) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === 0 ? { ...s, amount: amt } : s) })}
                                onSaleChange={(show, sale) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === 0 ? { ...s, showSale: show, saleAmount: sale } : s) })}
                              />
                            </div>
                          )}
                        </>
                      )}

                      {/* Main + Sub: 1 main + 6 sub */}
                      {block.type !== "bundle-2" && block.config.layout === "main-sub" && (
                        <>
                          <div className="flex flex-col gap-2">
                            <p className="text-[11px] font-medium text-[#7B7B7B]">Main product</p>
                            <ProductRow
                              product={block.config.mainProduct}
                              defaultImage={mainImgDefault}
                              onImageChange={(img) => updateBlock(block.id, { mainProduct: { ...block.config.mainProduct, image: img } })}
                              onAmountChange={(amt) => updateBlock(block.id, { mainProduct: { ...block.config.mainProduct, amount: amt } })}
                              onSaleChange={(show, sale) => updateBlock(block.id, { mainProduct: { ...block.config.mainProduct, showSale: show, saleAmount: sale } })}
                            />
                          </div>
                          <div className="flex flex-col gap-2">
                            <p className="text-[11px] font-medium text-[#7B7B7B]">Sub items</p>
                            {block.config.subProducts.map((sub, i) => (
                              <ProductRow
                                key={i}
                                product={sub}
                                defaultImage={subImgDefaults[i]}
                                hideSale
                                onImageChange={(img) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === i ? { ...s, image: img } : s) })}
                                onAmountChange={(amt) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === i ? { ...s, amount: amt } : s) })}
                                onSaleChange={(show, sale) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === i ? { ...s, showSale: show, saleAmount: sale } : s) })}
                                onVisibleChange={(v) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === i ? { ...s, visible: v } : s) })}
                              />
                            ))}
                          </div>
                        </>
                      )}

                      {/* All main: 4 main-sized product slots */}
                      {block.type !== "bundle-2" && block.type !== "bundle-3" && block.config.layout === "all-main" && (
                        <div className="flex flex-col gap-2">
                          <p className="text-[11px] font-medium text-[#7B7B7B]">Product 1</p>
                          <ProductRow
                            product={block.config.mainProduct}
                            defaultImage={mainImgDefault}
                            onImageChange={(img) => updateBlock(block.id, { mainProduct: { ...block.config.mainProduct, image: img } })}
                            onAmountChange={(amt) => updateBlock(block.id, { mainProduct: { ...block.config.mainProduct, amount: amt } })}
                            onSaleChange={(show, sale) => updateBlock(block.id, { mainProduct: { ...block.config.mainProduct, showSale: show, saleAmount: sale } })}
                          />
                          {[0, 1, 2].map((i) => (
                            <div key={i} className="flex flex-col gap-1">
                              <p className="text-[11px] font-medium text-[#7B7B7B]">Product {i + 2}</p>
                              <ProductRow
                                product={block.config.subProducts[i]}
                                defaultImage={subImgDefaults[i]}
                                hideSale
                                onImageChange={(img) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === i ? { ...s, image: img } : s) })}
                                onAmountChange={(amt) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === i ? { ...s, amount: amt } : s) })}
                                onSaleChange={(show, sale) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === i ? { ...s, showSale: show, saleAmount: sale } : s) })}
                                onVisibleChange={(v) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === i ? { ...s, visible: v } : s) })}
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Bundle 3: single product, mirrored across the row */}
                      {block.type === "bundle-3" && (
                        <div className="flex flex-col gap-2">
                          <p className="text-[11px] font-medium text-[#7B7B7B]">Product 1</p>
                          <ProductRow
                            product={block.config.mainProduct}
                            defaultImage={mainImgDefault}
                            onImageChange={(img) => updateBlock(block.id, { mainProduct: { ...block.config.mainProduct, image: img } })}
                            onAmountChange={(amt) => updateBlock(block.id, { mainProduct: { ...block.config.mainProduct, amount: amt } })}
                            onSaleChange={(show, sale) => updateBlock(block.id, { mainProduct: { ...block.config.mainProduct, showSale: show, saleAmount: sale } })}
                          />
                        </div>
                      )}

                      {/* All sub: 6 sub product slots */}
                      {block.config.layout === "all-sub" && (
                        <div className="flex flex-col gap-2">
                          <p className="text-[11px] font-medium text-[#7B7B7B]">Sub items</p>
                          {block.config.subProducts.map((sub, i) => (
                            <ProductRow
                              key={i}
                              product={sub}
                              defaultImage={subImgDefaults[i]}
                              hideSale
                              onImageChange={(img) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === i ? { ...s, image: img } : s) })}
                              onAmountChange={(amt) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === i ? { ...s, amount: amt } : s) })}
                              onSaleChange={(show, sale) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === i ? { ...s, showSale: show, saleAmount: sale } : s) })}
                              onVisibleChange={(v) => updateBlock(block.id, { subProducts: block.config.subProducts.map((s, idx) => idx === i ? { ...s, visible: v } : s) })}
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  </>
                ) : (
                  <div className="px-4 py-4">
                    <p className="text-[12px] text-[#a3a3a3]">
                      No settings available for this block yet.
                    </p>
                  </div>
                )}

              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ─── Header settings ─── */
function HeaderSettings({ block, onChange }: { block: Block; onChange: (cfg: Partial<HeaderConfig>) => void }) {
  const cfg = block.headerConfig;
  const balanceInputRef = useRef<HTMLInputElement>(null);
  const assetOverrides = useEditorStore((s) => s.assetOverrides);
  const balanceIconDefault = assetOverrides.balanceIcon || DEFAULT_ASSETS.balanceIcon;

  return (
    <>
      {/* Player name */}
      <section className="flex flex-col gap-3 px-4 py-4">
        <SectionLabel>Player name</SectionLabel>
        <ToggleRow label="Show player name" checked={cfg.showPlayerName} onChange={(v) => onChange({ showPlayerName: v })} />
        <input
          type="text"
          value={cfg.playerName}
          onChange={(e) => onChange({ playerName: e.target.value })}
          className="h-9 w-full rounded-lg border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#1e1b4b] outline-none transition-colors focus:border-[#818cf8] focus:ring-1 focus:ring-[#818cf8]/30"
          placeholder="Player name"
        />
      </section>

      {/* Logo */}
      <section className="flex flex-col gap-3 px-4 py-4">
        <SectionLabel>Logo</SectionLabel>
        <ToggleRow label="Show logo" checked={cfg.showLogo} onChange={(v) => onChange({ showLogo: v })} />
      </section>

      {/* Balance */}
      <section className="flex flex-col gap-3 px-4 py-4">
        <SectionLabel>Balance</SectionLabel>
        <ToggleRow label="Show balance" checked={cfg.showBalance} onChange={(v) => onChange({ showBalance: v })} />
        {/* Balance icon */}
        <div>
          <p className="mb-2 text-[11px] font-medium text-[#7B7B7B]">Icon</p>
          <div className="flex items-center gap-3">
            <div
              className="group relative h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[#e4e4e7] bg-[#f4f4f5]"
              onClick={() => balanceInputRef.current?.click()}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cfg.balanceImage ?? balanceIconDefault} alt="" className="h-full w-full object-contain p-0.5" />
              <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/30">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="opacity-0 transition-opacity group-hover:opacity-100">
                  <path d="M8.5 1.5a1.414 1.414 0 0 1 2 2L3.5 10.5l-3 .5.5-3 7.5-6.5Z" stroke="white" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <input ref={balanceInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onChange({ balanceImage: URL.createObjectURL(file) });
                e.target.value = "";
              }} />
            </div>
            <p className="text-[12px] text-[#7B7B7B]">Click to change icon</p>
          </div>
        </div>
        {/* Balance amount */}
        <div>
          <p className="mb-2 text-[11px] font-medium text-[#7B7B7B]">Amount</p>
          <input
            type="text"
            value={cfg.balanceAmount}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 12);
              const formatted = digits === "" ? "" : Number(digits).toLocaleString();
              onChange({ balanceAmount: formatted });
            }}
            className="h-9 w-full rounded-lg border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#1e1b4b] outline-none transition-colors focus:border-[#818cf8] focus:ring-1 focus:ring-[#818cf8]/30"
            placeholder="e.g. 500,000,000"
            inputMode="numeric"
          />
        </div>
      </section>
    </>
  );
}

/* ─── Section label ─── */
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#a3a3a3]">
      {children}
    </p>
  );
}

/* ─── Product row ─── */
interface ProductRowProps {
  product: ProductItem;
  defaultImage: string;
  onImageChange: (url: string) => void;
  onAmountChange: (amount: string) => void;
  onSaleChange: (showSale: boolean, saleAmount: string) => void;
  hideSale?: boolean;
  onVisibleChange?: (visible: boolean) => void;
}

function ProductRow({ product, defaultImage, onImageChange, onAmountChange, onSaleChange, hideSale, onVisibleChange }: ProductRowProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const displayImage = product.image || defaultImage;
  const visible = product.visible ?? true;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2.5">
        {/* Clickable image thumbnail */}
        <div
          className="group relative h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[#e4e4e7] bg-[#f4f4f5]"
          onClick={() => inputRef.current?.click()}
          title="Replace image"
          style={{ opacity: visible ? 1 : 0.4 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={displayImage} alt="" className="h-full w-full object-contain p-0.5" />
          <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/30">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="opacity-0 transition-opacity group-hover:opacity-100">
              <path d="M8.5 1.5a1.414 1.414 0 0 1 2 2L3.5 10.5l-3 .5.5-3 7.5-6.5Z" stroke="white" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImageChange(URL.createObjectURL(file));
            e.target.value = "";
          }} />
        </div>

        {/* Amount input */}
        <input
          type="text"
          value={product.amount}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").slice(0, 9);
            const formatted = digits === "" ? "" : Number(digits).toLocaleString();
            onAmountChange(formatted);
          }}
          className="h-9 flex-1 rounded-lg border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#1e1b4b] outline-none transition-colors focus:border-[#818cf8] focus:ring-1 focus:ring-[#818cf8]/30"
          placeholder="Amount"
          inputMode="numeric"
          style={{ opacity: visible ? 1 : 0.4 }}
        />

        {onVisibleChange && (
          <button
            type="button"
            role="switch"
            aria-checked={visible}
            onClick={() => onVisibleChange(!visible)}
            title={visible ? "Hide item" : "Show item"}
            className="relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200 focus:outline-none"
            style={{ backgroundColor: visible ? "#818cf8" : "#e4e4e7" }}
          >
            <motion.div
              className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm"
              animate={{ x: visible ? 17 : 2 }}
              transition={{ type: "spring", stiffness: 500, damping: 35 }}
            />
          </button>
        )}
      </div>

      {/* Sale price row */}
      {!hideSale && (
        <div className="flex flex-col gap-1.5 pl-[2px]">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={product.showSale}
              onChange={(e) => onSaleChange(e.target.checked, product.saleAmount)}
              className="h-3.5 w-3.5 rounded border-[#e4e4e7] accent-[#818cf8]"
            />
            <span className="text-[12px] text-[#7B7B7B]">Sale</span>
          </label>
          {product.showSale && (
            <input
              type="text"
              value={product.saleAmount}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 9);
                const formatted = digits === "" ? "" : Number(digits).toLocaleString();
                onSaleChange(true, formatted);
              }}
              className="h-9 w-full rounded-lg border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#1e1b4b] outline-none transition-colors focus:border-[#818cf8] focus:ring-1 focus:ring-[#818cf8]/30"
              placeholder="Sale amount"
              inputMode="numeric"
            />
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Badge scale/position sliders (shared by Sale/Ribbon/Emblem) ─── */
function BadgeAdjustSliders({
  scale,
  offsetX,
  offsetY,
  onScaleChange,
  onOffsetXChange,
  onOffsetYChange,
}: {
  scale: number;
  offsetX: number;
  offsetY: number;
  onScaleChange: (v: number) => void;
  onOffsetXChange: (v: number) => void;
  onOffsetYChange: (v: number) => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-[#f9f9fb] p-2.5 pl-3">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-medium text-[#7B7B7B]">Scale</p>
          <p className="text-[10px] text-[#a3a3a3]">{scale}%</p>
        </div>
        <input
          type="range"
          min={50}
          max={150}
          step={1}
          value={scale}
          onChange={(e) => onScaleChange(Number(e.target.value))}
          className="w-full accent-[#818cf8]"
        />
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-medium text-[#7B7B7B]">X position</p>
          <p className="text-[10px] text-[#a3a3a3]">{offsetX}px</p>
        </div>
        <input
          type="range"
          min={-40}
          max={40}
          step={1}
          value={offsetX}
          onChange={(e) => onOffsetXChange(Number(e.target.value))}
          className="w-full accent-[#818cf8]"
        />
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-medium text-[#7B7B7B]">Y position</p>
          <p className="text-[10px] text-[#a3a3a3]">{offsetY}px</p>
        </div>
        <input
          type="range"
          min={-40}
          max={40}
          step={1}
          value={offsetY}
          onChange={(e) => onOffsetYChange(Number(e.target.value))}
          className="w-full accent-[#818cf8]"
        />
      </div>
    </div>
  );
}

/* ─── Toggle row ─── */
function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[13px] text-[#404040]">{label}</span>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200 focus:outline-none"
        style={{ backgroundColor: checked ? "#818cf8" : "#e4e4e7" }}
      >
        <motion.div
          className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm"
          animate={{ x: checked ? 17 : 2 }}
          transition={{ type: "spring", stiffness: 500, damping: 35 }}
        />
      </button>
    </div>
  );
}
