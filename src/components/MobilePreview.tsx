"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import PhoneFrame from "./PhoneFrame";
import { useEditorStore } from "@/store/editorStore";
import { DEFAULT_ASSETS } from "@/lib/defaults";
import type { Block } from "@/store/editorStore";

// Bundle card assets
const BUNDLE_PRICE_BTN =
  "https://www.figma.com/api/mcp/asset/1b86623c-ded4-4044-bc2b-e7667ce09423";
const BADGE_EMBLEM =
  "https://www.figma.com/api/mcp/asset/4645b7dd-d3c7-4db1-b564-d75d59972ae1";
const BADGE_SALE =
  "https://www.figma.com/api/mcp/asset/77e081a6-9575-4700-9cec-4433f0e1bfc8";

const CUSTOM_FONT_FAMILY = "StoreOfferFont";

function hexToRgba(hex: string, opacityPercent: number): string {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const bigint = parseInt(full, 16) || 0;
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r}, ${g}, ${b}, ${opacityPercent / 100})`;
}

export default function MobilePreview() {
  const { brandKit, assetOverrides, headerBlock, footerBlock, items } = useEditorStore();
  const blocks: Block[] = [
    headerBlock,
    ...items.flatMap((item) =>
      item.kind === "offer" ? [item.block] : item.section.offers
    ),
    footerBlock,
  ];
  const [offerFont, setOfferFont] = useState<string>("'Lilita One', cursive");

  const resolvedAssets = {
    logo: brandKit.logo || DEFAULT_ASSETS.logo,
    background: brandKit.backgroundImage || DEFAULT_ASSETS.background,
    buttonImage: brandKit.buttonImage || DEFAULT_ASSETS.buttonImage,
    badge: brandKit.badge || DEFAULT_ASSETS.badge,
    emblem: brandKit.emblem || DEFAULT_ASSETS.emblem,
    rightRibbon: brandKit.rightRibbon || DEFAULT_ASSETS.rightRibbon,
    profileImage: brandKit.profileImage || DEFAULT_ASSETS.profileImage,
    font: brandKit.font || DEFAULT_ASSETS.font,
    balanceIcon: assetOverrides.balanceIcon || DEFAULT_ASSETS.balanceIcon,
    bundle1Background: assetOverrides.bundle1Background || DEFAULT_ASSETS.bundle1Background,
    bundle2Background: assetOverrides.bundle2Background || DEFAULT_ASSETS.bundle2Background,
    bundle3Background: assetOverrides.bundle3Background || DEFAULT_ASSETS.bundle3Background,
    productMain: assetOverrides.productMain || DEFAULT_ASSETS.productMain,
    productSubs: DEFAULT_ASSETS.productSubs.map(
      (def, i) => assetOverrides[`productSub${i + 1}` as keyof typeof assetOverrides] || def
    ),
  };

  useEffect(() => {
    if (!resolvedAssets.font) {
      setOfferFont("'Lilita One', cursive");
      return;
    }
    const fontFace = new FontFace(CUSTOM_FONT_FAMILY, `url(${resolvedAssets.font})`);
    fontFace.load().then((loaded) => {
      document.fonts.add(loaded);
      setOfferFont(`'${CUSTOM_FONT_FAMILY}', cursive`);
    }).catch(() => {
      setOfferFont("'Lilita One', cursive");
    });
  }, [resolvedAssets.font]);

  return (
    <PhoneFrame>
      <BlocksScreen resolvedAssets={resolvedAssets} blocks={blocks} offerFont={offerFont} />
    </PhoneFrame>
  );
}

/* ─── Resolved assets type ─── */
interface ResolvedAssets {
  logo: string;
  background: string;
  buttonImage: string;
  badge: string;
  emblem: string;
  rightRibbon: string;
  profileImage: string;
  font: string | null;
  balanceIcon: string;
  bundle1Background: string;
  bundle2Background: string;
  bundle3Background: string;
  productMain: string;
  productSubs: string[];
}

/* ─── Blocks preview screen ─── */
function BlocksScreen({
  resolvedAssets,
  blocks,
  offerFont,
}: {
  resolvedAssets: ResolvedAssets;
  blocks: Block[];
  offerFont: string;
}) {
  const bgSrc = resolvedAssets.background;
  const priceButtonSrc = resolvedAssets.buttonImage;
  const rightRibbonSrc = resolvedAssets.rightRibbon;

  const headerBlock = blocks.find((b) => b.type === "header");
  const hasHeader = !!headerBlock;
  const hasFooter = blocks.some((b) => b.type === "footer");
  const headerConfig = headerBlock?.headerConfig;
  const bundleBlocks = blocks.filter(
    (b) => b.type === "bundle-1" || b.type === "bundle-2" || b.type === "bundle-3" || b.type === "bundle-4"
  );

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Background */}
      <AnimatePresence mode="sync">
        <motion.div
          key={bgSrc}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={bgSrc} alt="" className="h-full w-full object-cover" />
        </motion.div>
      </AnimatePresence>

      {/* Block stack */}
      <div className="absolute inset-0 z-10 flex flex-col overflow-hidden">
        {/* Header bar */}
        <AnimatePresence>
          {hasHeader && (
            <motion.div
              key="header"
              className="shrink-0 overflow-hidden"
              style={{ height: 100, backgroundColor: "rgba(0,0,0,0.4)" }}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
            >
              {/* Bottom-aligned content */}
              <div className="flex h-full flex-col justify-end px-[14px]">
                <div className="flex items-center">
                  {/* Left: avatar + name/balance */}
                  <div className="flex items-center gap-[8px]">
                    {/* Avatar circle */}
                    <div
                      className="shrink-0 rounded-full"
                      style={{
                        width: 48,
                        height: 48,
                        background: "linear-gradient(90deg, #36253c 0%, #36253c 100%)",
                        overflow: "hidden",
                        position: "relative",
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolvedAssets.profileImage}
                        alt=""
                        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", pointerEvents: "none" }}
                      />
                    </div>

                    {/* Name + balance column */}
                    <div className="flex flex-col gap-[3px]">
                      {headerConfig?.showPlayerName !== false && (
                        <p
                          className="leading-none"
                          style={{
                            fontFamily: offerFont,
                            fontSize: 12,
                            color: "#fefbf8",
                            textShadow: "0 1px 3px rgba(0,0,0,0.6)",
                          }}
                        >
                          {headerConfig?.playerName ?? "Royal_Princess"}
                        </p>
                      )}
                      {headerConfig?.showBalance !== false && (
                        <div className="flex items-center gap-[4px]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={headerConfig?.balanceImage ?? resolvedAssets.balanceIcon}
                            alt=""
                            style={{ width: 18, height: 17, objectFit: "contain" }}
                          />
                          <span
                            className="leading-none"
                            style={{
                              fontFamily: offerFont,
                              fontSize: 13,
                              color: "#fefbf8",
                              textShadow: "0 1px 3px rgba(0,0,0,0.6)",
                            }}
                          >
                            {headerConfig?.balanceAmount ?? "500,000,000"}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: game logo slot — fixed 64x64 so hiding the logo never reflows the row's height */}
                  <div style={{ width: 64, height: 64, marginLeft: "auto" }}>
                    {headerConfig?.showLogo !== false && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={resolvedAssets.logo}
                        alt="Logo"
                        style={{ width: 64, height: 64, objectFit: "contain" }}
                      />
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bundle cards — scrolls under the header, which stays fixed as a sibling above */}
        <div className="no-scrollbar flex min-h-0 flex-1 flex-col items-center justify-start gap-3 overflow-y-auto px-3 pb-2 pt-4">
          <AnimatePresence>
            {bundleBlocks.length === 0 && blocks.length === 0 && (
              <motion.div
                key="default-bundle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <ScaledBundle origWidth={343} origHeight={171.5}>
                  <BundleCard
                    priceButton={priceButtonSrc}
                    offerFont={offerFont}
                    badge={resolvedAssets.badge}
                      resolvedAssets={resolvedAssets}
                    emblem={resolvedAssets.emblem}
                    rightRibbon={rightRibbonSrc}
                  />
                </ScaledBundle>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {bundleBlocks.map((b, i) => (
              <motion.div
                key={b.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24, delay: i * 0.04 }}
              >
                {b.type === "bundle-1" && (
                  <ScaledBundle origWidth={343} origHeight={171.5}>
                    <BundleCard
                      bgImage={b.config.bgImage}
                      hideBgImage={b.config.hideBgImage}
                      bgColor={b.config.bgColor}
                      cornerRadius={b.config.cornerRadius}
                      layout={b.config.layout}
                      leftDecoration={b.config.leftDecoration}
                      rightDecoration={b.config.rightDecoration}
                      priceButton={priceButtonSrc}
                      buttonAmount={b.config.buttonAmount}
                      buttonOffsetX={b.config.buttonOffsetX}
                      buttonOffsetY={b.config.buttonOffsetY}
                      buttonScale={b.config.buttonScale}
                      buttonFontSize={b.config.buttonFontSize}
                      buttonAmountColor={b.config.buttonAmountColor}
                      productImageScale={b.config.productImageScale}
                      productAmountScale={b.config.productAmountScale}
                      productOffsetX={b.config.productOffsetX}
                      productOffsetY={b.config.productOffsetY}
                      productAmountColor={b.config.productAmountColor}
                      productAmountShadow={b.config.productAmountShadow}
                      badgeScale={b.config.badgeScale}
                      badgeOffsetX={b.config.badgeOffsetX}
                      badgeOffsetY={b.config.badgeOffsetY}
                      ribbonScale={b.config.ribbonScale}
                      ribbonOffsetX={b.config.ribbonOffsetX}
                      ribbonOffsetY={b.config.ribbonOffsetY}
                      emblemScale={b.config.emblemScale}
                      emblemOffsetX={b.config.emblemOffsetX}
                      emblemOffsetY={b.config.emblemOffsetY}
                      offerFont={offerFont}
                      mainProduct={b.config.mainProduct}
                      subProducts={b.config.subProducts}
                      badge={resolvedAssets.badge}
                      resolvedAssets={resolvedAssets}
                      emblem={resolvedAssets.emblem}
                      rightRibbon={rightRibbonSrc}
                      shadowEnabled={b.config.shadowEnabled}
                      shadowColor={b.config.shadowColor}
                      shadowOpacity={b.config.shadowOpacity}
                      shadowOffsetY={b.config.shadowOffsetY}
                    />
                  </ScaledBundle>
                )}
                {b.type === "bundle-2" && (
                  <ScaledBundle origWidth={343} origHeight={164}>
                    <BundleRow
                      count={2}
                      bgImage={b.config.bgImage}
                      hideBgImage={b.config.hideBgImage}
                      bgColor={b.config.bgColor}
                      cornerRadius={b.config.cornerRadius}
                      priceButton={priceButtonSrc}
                      buttonAmount={b.config.buttonAmount}
                      buttonOffsetX={b.config.buttonOffsetX}
                      buttonOffsetY={b.config.buttonOffsetY}
                      buttonScale={b.config.buttonScale}
                      buttonFontSize={b.config.buttonFontSize}
                      buttonAmountColor={b.config.buttonAmountColor}
                      productImageScale={b.config.productImageScale}
                      productAmountScale={b.config.productAmountScale}
                      productOffsetX={b.config.productOffsetX}
                      productOffsetY={b.config.productOffsetY}
                      productAmountColor={b.config.productAmountColor}
                      productAmountShadow={b.config.productAmountShadow}
                      badgeScale={b.config.badgeScale}
                      badgeOffsetX={b.config.badgeOffsetX}
                      badgeOffsetY={b.config.badgeOffsetY}
                      ribbonScale={b.config.ribbonScale}
                      ribbonOffsetX={b.config.ribbonOffsetX}
                      ribbonOffsetY={b.config.ribbonOffsetY}
                      emblemScale={b.config.emblemScale}
                      emblemOffsetX={b.config.emblemOffsetX}
                      emblemOffsetY={b.config.emblemOffsetY}
                      offerFont={offerFont}
                      mainProduct={b.config.mainProduct}
                      secondProduct={b.config.subProducts[0]}
                      badge={resolvedAssets.badge}
                      resolvedAssets={resolvedAssets}
                      emblem={resolvedAssets.emblem}
                      rightRibbon={rightRibbonSrc}
                      leftDecoration={b.config.leftDecoration}
                      rightDecoration={b.config.rightDecoration}
                      shadowEnabled={b.config.shadowEnabled}
                      shadowColor={b.config.shadowColor}
                      shadowOpacity={b.config.shadowOpacity}
                      shadowOffsetY={b.config.shadowOffsetY}
                    />
                  </ScaledBundle>
                )}
                {b.type === "bundle-3" && (
                  <ScaledBundle origWidth={338} origHeight={164}>
                    <BundleRow
                      count={3}
                      bgImage={b.config.bgImage}
                      hideBgImage={b.config.hideBgImage}
                      bgColor={b.config.bgColor}
                      cornerRadius={b.config.cornerRadius}
                      priceButton={priceButtonSrc}
                      buttonAmount={b.config.buttonAmount}
                      buttonOffsetX={b.config.buttonOffsetX}
                      buttonOffsetY={b.config.buttonOffsetY}
                      buttonScale={b.config.buttonScale}
                      buttonFontSize={b.config.buttonFontSize}
                      buttonAmountColor={b.config.buttonAmountColor}
                      productImageScale={b.config.productImageScale}
                      productAmountScale={b.config.productAmountScale}
                      productOffsetX={b.config.productOffsetX}
                      productOffsetY={b.config.productOffsetY}
                      productAmountColor={b.config.productAmountColor}
                      productAmountShadow={b.config.productAmountShadow}
                      offerFont={offerFont}
                      mainProduct={b.config.mainProduct}
                      badge={resolvedAssets.badge}
                      resolvedAssets={resolvedAssets}
                      emblem={resolvedAssets.emblem}
                      rightRibbon={rightRibbonSrc}
                      leftDecoration={b.config.leftDecoration}
                      rightDecoration={b.config.rightDecoration}
                      badgeScale={b.config.badgeScale}
                      badgeOffsetX={b.config.badgeOffsetX}
                      badgeOffsetY={b.config.badgeOffsetY}
                      ribbonScale={b.config.ribbonScale}
                      ribbonOffsetX={b.config.ribbonOffsetX}
                      ribbonOffsetY={b.config.ribbonOffsetY}
                      emblemScale={b.config.emblemScale}
                      emblemOffsetX={b.config.emblemOffsetX}
                      emblemOffsetY={b.config.emblemOffsetY}
                      shadowEnabled={b.config.shadowEnabled}
                      shadowColor={b.config.shadowColor}
                      shadowOpacity={b.config.shadowOpacity}
                      shadowOffsetY={b.config.shadowOffsetY}
                    />
                  </ScaledBundle>
                )}
                {b.type === "bundle-4" && (
                  <ScaledBundle origWidth={338} origHeight={80}>
                    <BundleRow
                      count={4}
                      bgImage={b.config.bgImage}
                      hideBgImage={b.config.hideBgImage}
                      priceButton={priceButtonSrc}
                      buttonAmount={b.config.buttonAmount}
                      offerFont={offerFont}
                      mainProduct={b.config.mainProduct}
                      badge={resolvedAssets.badge}
                      resolvedAssets={resolvedAssets}
                      emblem={resolvedAssets.emblem}
                      rightRibbon={rightRibbonSrc}
                      leftDecoration={b.config.leftDecoration}
                      rightDecoration={b.config.rightDecoration}
                      badgeScale={b.config.badgeScale}
                      badgeOffsetX={b.config.badgeOffsetX}
                      badgeOffsetY={b.config.badgeOffsetY}
                      ribbonScale={b.config.ribbonScale}
                      ribbonOffsetX={b.config.ribbonOffsetX}
                      ribbonOffsetY={b.config.ribbonOffsetY}
                      emblemScale={b.config.emblemScale}
                      emblemOffsetX={b.config.emblemOffsetX}
                      emblemOffsetY={b.config.emblemOffsetY}
                    />
                  </ScaledBundle>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

      </div>
    </div>
  );
}

/* ─── Scale bundles to fit the phone's usable width (343px → ~284px) ─── */
const BUNDLE_SCALE = 284 / 343; // ≈ 0.828

function ScaledBundle({
  origWidth,
  origHeight,
  children,
}: {
  origWidth: number;
  origHeight: number;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      layout
      style={{ width: origWidth * BUNDLE_SCALE, height: origHeight * BUNDLE_SCALE, position: "relative" }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      <div style={{ position: "absolute", top: 0, left: 0, transform: `scale(${BUNDLE_SCALE})`, transformOrigin: "top left" }}>
        {children}
      </div>
    </motion.div>
  );
}

/* ─── Bundle card ─── */
interface BundleCardProps {
  bgImage?: string | null;
  hideBgImage?: boolean;
  bgColor?: string;
  cornerRadius?: number;
  layout?: "main-sub" | "all-main" | "all-sub";
  leftDecoration?: "emblem" | null;
  rightDecoration?: "badge" | "rightRibbon" | null;
  priceButton?: string;
  buttonAmount?: string;
  buttonOffsetX?: number;
  buttonOffsetY?: number;
  buttonScale?: number;
  buttonFontSize?: number;
  buttonAmountColor?: string;
  productImageScale?: number;
  productAmountScale?: number;
  productOffsetX?: number;
  productOffsetY?: number;
  productAmountColor?: string;
  productAmountShadow?: boolean;
  badgeScale?: number;
  badgeOffsetX?: number;
  badgeOffsetY?: number;
  ribbonScale?: number;
  ribbonOffsetX?: number;
  ribbonOffsetY?: number;
  emblemScale?: number;
  emblemOffsetX?: number;
  emblemOffsetY?: number;
  offerFont?: string;
  mainProduct?: { image: string | null; amount: string; showSale?: boolean; saleAmount?: string };
  subProducts?: { image: string | null; amount: string; showSale?: boolean; saleAmount?: string; visible?: boolean }[];
  badge?: string;
  emblem?: string;
  rightRibbon?: string;
  shadowEnabled?: boolean;
  shadowColor?: string;
  shadowOpacity?: number;
  shadowOffsetY?: number;
  resolvedAssets: ResolvedAssets;
}

function BundleCard({
  bgImage,
  hideBgImage = false,
  bgColor = "#E7CF88",
  cornerRadius = 12,
  layout = "main-sub",
  leftDecoration = null,
  rightDecoration = null,
  priceButton,
  buttonAmount = "$99.90",
  shadowEnabled = false,
  shadowColor = "#000000",
  shadowOpacity = 40,
  shadowOffsetY = 8,
  buttonOffsetX = 0,
  buttonOffsetY = 0,
  buttonScale = 100,
  buttonFontSize = 18,
  buttonAmountColor = "#FFFFFF",
  productImageScale = 100,
  productAmountScale = 100,
  productOffsetX = 0,
  productOffsetY = 0,
  productAmountColor = "#FFFFFF",
  productAmountShadow = true,
  badgeScale = 100,
  badgeOffsetX = 0,
  badgeOffsetY = 0,
  ribbonScale = 100,
  ribbonOffsetX = 0,
  ribbonOffsetY = 0,
  emblemScale = 100,
  emblemOffsetX = 0,
  emblemOffsetY = 0,
  offerFont = "'Lilita One', cursive",
  mainProduct,
  subProducts,
  badge,
  emblem,
  rightRibbon,
  resolvedAssets,
}: BundleCardProps) {
  const priceBtnSrc = priceButton ?? BUNDLE_PRICE_BTN;
  const mainSrc = mainProduct?.image ?? resolvedAssets.productMain;
  const mainAmount = mainProduct?.amount ?? "200,000";

  // Track the price button image's natural aspect ratio and its box width so the
  // price text can be centered on the actual rendered (contain-fit) image, not the box.
  // Scaling the height (and letting width follow the aspect ratio) keeps the button's
  // original proportions no matter the size slider value.
  const BUTTON_HEIGHT = 40 * (buttonScale / 100);
  const buttonBoxRef = useRef<HTMLDivElement>(null);
  const [imgAspect, setImgAspect] = useState<number | null>(null);
  const [boxWidth, setBoxWidth] = useState(343);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled && img.naturalHeight > 0) setImgAspect(img.naturalWidth / img.naturalHeight);
    };
    img.src = priceBtnSrc;
    return () => {
      cancelled = true;
    };
  }, [priceBtnSrc]);

  useEffect(() => {
    const el = buttonBoxRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) setBoxWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const renderedImgWidth = imgAspect ? Math.min(boxWidth, BUTTON_HEIGHT * imgAspect) : boxWidth;
  const imgLeft = (boxWidth - renderedImgWidth) / 2;

  const subItems = resolvedAssets.productSubs
    .map((fallback, i) => ({
      src: subProducts?.[i]?.image ?? fallback,
      amount: subProducts?.[i]?.amount ?? "200,000",
      showSale: subProducts?.[i]?.showSale ?? false,
      saleAmount: subProducts?.[i]?.saleAmount ?? "100,000",
      visible: subProducts?.[i]?.visible ?? true,
    }))
    .filter((sub) => sub.visible);
  // "All main" only has 3 sub slots (Product 2/3/4) — hiding one should shrink the
  // row, not backfill from Product 5/6, which are never exposed in that layout's panel.
  const allMainSubItems = [0, 1, 2]
    .map((i) => ({
      src: subProducts?.[i]?.image ?? resolvedAssets.productSubs[i],
      amount: subProducts?.[i]?.amount ?? "200,000",
      showSale: subProducts?.[i]?.showSale ?? false,
      saleAmount: subProducts?.[i]?.saleAmount ?? "100,000",
      visible: subProducts?.[i]?.visible ?? true,
    }))
    .filter((sub) => sub.visible);
  const productImageScaleFactor = productImageScale / 100;
  const productAmountScaleFactor = productAmountScale / 100;
  const amountTextShadow = productAmountShadow ? "0 1px 2px rgba(0,0,0,0.5)" : "none";

  return (
    <motion.div
      className="relative"
      style={{ width: 343, height: 171.5, boxShadow: shadowEnabled ? `0 ${shadowOffsetY}px 20px ${hexToRgba(shadowColor, shadowOpacity)}` : "none" }}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      {/* Single background — full rounded rect, extends behind button */}
      <AnimatePresence mode="sync">
        <motion.div
          key={hideBgImage ? "no-image" : bgImage ?? resolvedAssets.bundle1Background}
          className="absolute inset-0 overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          style={{ background: bgColor, borderRadius: cornerRadius }}
        >
          {!hideBgImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={bgImage ?? resolvedAssets.bundle1Background} alt="" className="h-full w-full object-cover" />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Products — offer frame area */}
      <div
        className="absolute inset-x-0 top-0 flex items-center justify-center px-3"
        style={{ height: 131.5, transform: `translate(${productOffsetX}px, ${productOffsetY}px)` }}
      >

        {/* ── Main + Sub ── */}
        {layout === "main-sub" && (
          <>
            <div className="flex shrink-0 flex-col items-center gap-1" style={{ width: 80 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mainSrc} alt="" className="object-contain" style={{ width: 68 * productImageScaleFactor, height: 68 * productImageScaleFactor }} />
              <p className="leading-none" style={{ fontFamily: offerFont, fontSize: 16 * productAmountScaleFactor, color: productAmountColor, textShadow: amountTextShadow }}>{mainAmount}</p>
              {mainProduct?.showSale && (
                <p className="leading-none text-[#ff4747] line-through" style={{ fontFamily: offerFont, fontSize: 12 * productAmountScaleFactor }}>{mainProduct.saleAmount}</p>
              )}
            </div>
            <div className="flex flex-wrap content-center gap-x-2 gap-y-2" style={{ width: 204, marginLeft: 12 }}>
              {subItems.map((sub, i) => (
                <div key={i} className="flex flex-col items-start">
                  <div className="flex items-center gap-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={sub.src} alt="" className="object-contain" style={{ width: 32 * productImageScaleFactor, height: 32 * productImageScaleFactor }} />
                    <span className="leading-none" style={{ fontFamily: offerFont, fontSize: 14 * productAmountScaleFactor, color: productAmountColor, textShadow: amountTextShadow }}>{sub.amount}</span>
                  </div>
                  {sub.showSale && (
                    <span className="leading-none text-[#ff4747] line-through" style={{ fontFamily: offerFont, fontSize: 11 * productAmountScaleFactor, marginLeft: 34 }}>{sub.saleAmount}</span>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {/* ── All main: 4 main-sized items ── */}
        {layout === "all-main" && (
          <div className="flex items-center justify-center">
            {[
              { src: mainSrc, amount: mainAmount, showSale: mainProduct?.showSale ?? false, saleAmount: mainProduct?.saleAmount ?? "100,000" },
              ...allMainSubItems,
            ].map((item, i) => (
              <div key={i} className="flex flex-col items-center gap-1" style={{ width: 85 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.src} alt="" style={{ width: 76 * productImageScaleFactor, height: 76 * productImageScaleFactor }} className="object-contain" />
                <p className="leading-none" style={{ fontFamily: offerFont, fontSize: 16 * productAmountScaleFactor, color: productAmountColor, textShadow: amountTextShadow }}>{item.amount}</p>
                <p
                  className="leading-none line-through"
                  style={{ fontFamily: offerFont, fontSize: 12 * productAmountScaleFactor, color: item.showSale ? "#ff4747" : "rgba(255,71,71,0)" }}
                >
                  {item.saleAmount}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* ── All sub: full-width wrap of sub items at 40px ── */}
        {layout === "all-sub" && (
          <div className="flex flex-wrap content-center items-center justify-center gap-x-2 gap-y-1" style={{ width: 329 }}>
            {subItems.map((sub, i) => (
              <div key={i} className="flex items-center gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sub.src} alt="" className="object-contain" style={{ width: 40 * productImageScaleFactor, height: 40 * productImageScaleFactor }} />
                <span className="leading-none" style={{ fontFamily: offerFont, fontSize: 14 * productAmountScaleFactor, color: productAmountColor, textShadow: amountTextShadow }}>{sub.amount}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Price button */}
      <motion.div
        ref={buttonBoxRef}
        className="absolute overflow-hidden"
        animate={{
          top: 123.5 - (BUTTON_HEIGHT - 40) / 2,
          left: 0,
          right: 0,
          borderTopLeftRadius: 0,
          borderTopRightRadius: 0,
          borderBottomLeftRadius: 12,
          borderBottomRightRadius: 12,
        }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        style={{ height: BUTTON_HEIGHT, x: buttonOffsetX, y: buttonOffsetY }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={priceBtnSrc}
          alt=""
          className="absolute inset-0 h-full w-full object-contain"
          style={{ objectPosition: "center" }}
        />
        <div
          className="absolute top-0 flex h-full items-center justify-center"
          style={{ left: imgLeft, width: renderedImgWidth }}
        >
          <span className="[text-shadow:0_0_2px_black]" style={{ fontFamily: offerFont, fontSize: buttonFontSize, color: buttonAmountColor }}>
            {buttonAmount}
          </span>
        </div>
      </motion.div>

      {/* Left slot: Emblem — always 1:1 at a 40px base size, scale/position configurable */}
      <AnimatePresence>
        {leftDecoration === "emblem" && emblem && (
          <motion.img
            key="emblem"
            src={emblem}
            alt=""
            className="absolute object-contain"
            style={{
              width: 40 * (emblemScale / 100),
              height: 40 * (emblemScale / 100),
              left: -11,
              top: -8,
              x: emblemOffsetX,
              y: emblemOffsetY,
            }}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>

      {/* Right slot: Badge (Sale) or Ribbon — mutually exclusive, always 1:1 at a 40px base size */}
      <AnimatePresence>
        {rightDecoration === "badge" && badge && (
          <motion.img
            key="badge"
            src={badge}
            alt=""
            className="absolute object-contain"
            style={{
              width: 40 * (badgeScale / 100),
              height: 40 * (badgeScale / 100),
              right: -11,
              top: -8,
              x: badgeOffsetX,
              y: badgeOffsetY,
            }}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          />
        )}
        {rightDecoration === "rightRibbon" && rightRibbon && (
          <motion.img
            key="rightRibbon"
            src={rightRibbon}
            alt=""
            className="absolute object-contain"
            style={{
              width: 40 * (ribbonScale / 100),
              height: 40 * (ribbonScale / 100),
              right: -11,
              top: -8,
              x: ribbonOffsetX,
              y: ribbonOffsetY,
            }}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/* ─── Bundle row (2 or 3 compact cards) ─── */
function BundleRow({
  count,
  bgImage,
  hideBgImage = false,
  bgColor = "#E7CF88",
  cornerRadius = 12,
  priceButton,
  buttonAmount = "$99.90",
  buttonOffsetX = 0,
  buttonOffsetY = 0,
  buttonScale = 100,
  buttonFontSize = 18,
  buttonAmountColor = "#FFFFFF",
  productImageScale = 100,
  productAmountScale = 100,
  productOffsetX = 0,
  productOffsetY = 0,
  productAmountColor = "#FFFFFF",
  productAmountShadow = true,
  badgeScale = 100,
  badgeOffsetX = 0,
  badgeOffsetY = 0,
  ribbonScale = 100,
  ribbonOffsetX = 0,
  ribbonOffsetY = 0,
  emblemScale = 100,
  emblemOffsetX = 0,
  emblemOffsetY = 0,
  offerFont = "'Lilita One', cursive",
  mainProduct,
  secondProduct,
  badge,
  emblem,
  rightRibbon,
  leftDecoration = null,
  rightDecoration = null,
  shadowEnabled = false,
  shadowColor = "#000000",
  shadowOpacity = 40,
  shadowOffsetY = 8,
  resolvedAssets,
}: {
  count: 2 | 3 | 4;
  bgImage?: string | null;
  hideBgImage?: boolean;
  bgColor?: string;
  cornerRadius?: number;
  priceButton?: string;
  buttonAmount?: string;
  buttonOffsetX?: number;
  buttonOffsetY?: number;
  buttonScale?: number;
  buttonFontSize?: number;
  buttonAmountColor?: string;
  productImageScale?: number;
  productAmountScale?: number;
  productOffsetX?: number;
  productOffsetY?: number;
  productAmountColor?: string;
  productAmountShadow?: boolean;
  badgeScale?: number;
  badgeOffsetX?: number;
  badgeOffsetY?: number;
  ribbonScale?: number;
  ribbonOffsetX?: number;
  ribbonOffsetY?: number;
  emblemScale?: number;
  emblemOffsetX?: number;
  emblemOffsetY?: number;
  offerFont?: string;
  mainProduct?: { image: string | null; amount: string; showSale?: boolean; saleAmount?: string };
  secondProduct?: { image: string | null; amount: string; showSale?: boolean; saleAmount?: string; visible?: boolean } | null;
  badge?: string;
  emblem?: string;
  rightRibbon?: string;
  leftDecoration?: "emblem" | null;
  rightDecoration?: "badge" | "rightRibbon" | null;
  shadowEnabled?: boolean;
  shadowColor?: string;
  shadowOpacity?: number;
  shadowOffsetY?: number;
  resolvedAssets: ResolvedAssets;
}) {
  const cards = Array.from({ length: count });
  const mainSrc = mainProduct?.image ?? resolvedAssets.productMain;
  const mainAmount = mainProduct?.amount ?? "200,000";
  const showSecondProduct = count === 2 && (secondProduct?.visible ?? false);
  // "2 in a row" is locked to a 1:1 square frame, independent of the 3/4-in-a-row sizing below.
  const CARD_2_SIZE = 164;
  const cardSz = count === 4 ? 80 : count === 3 ? 108 : CARD_2_SIZE;
  const cardH  = count === 4 ? 80 : count === 3 ? 164 : CARD_2_SIZE;
  const btnTop = count === 4 ? 60 : count === 3 ? 138 : 124;
  const btnH   = count === 4 ? 20 : count === 3 ? 26  : 40;
  const imgSz  = count === 4 ? 32 : 68;
  const gap    = count === 4 ? 6  : count === 3 ? 14  : 15;

  // "2 in a row" gets full parameter parity with "1 in a row" (position/scale/color/shadow);
  // 3/4-in-a-row keep their original compact hardcoded look untouched.
  const productImageScaleFactor = productImageScale / 100;
  const productAmountScaleFactor = productAmountScale / 100;
  const amountTextShadow = productAmountShadow ? "0 1px 2px rgba(0,0,0,0.5)" : "none";
  const scaledBtnH = btnH * (buttonScale / 100);
  const adjustedBtnTop = btnTop - (scaledBtnH - btnH) / 2;

  return (
    <div className="flex" style={{ width: count === 4 ? 338 : count === 3 ? 338 : 343, gap, justifyContent: "flex-start" }}>
      {cards.map((_, i) => {
        const cardProduct = mainProduct;
        const cardSrc = mainSrc;
        const cardAmount = mainAmount;
        return (
        <div
          key={i}
          className="relative"
          style={{
            width: count === 2 ? CARD_2_SIZE : cardSz,
            height: count === 2 ? CARD_2_SIZE : cardH,
            boxShadow: shadowEnabled ? `0 ${shadowOffsetY}px 20px ${hexToRgba(shadowColor, shadowOpacity)}` : "none",
          }}
        >
          <>
              {/* Background — image is fit (not cropped) to fill the card exactly */}
              <div className="absolute inset-0 overflow-hidden" style={{ background: bgColor, borderRadius: cornerRadius }}>
                {!hideBgImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={bgImage ?? (count === 3 ? resolvedAssets.bundle3Background : resolvedAssets.bundle2Background)}
                    alt=""
                    className="h-full w-full"
                    style={{ objectFit: "fill", objectPosition: "center" }}
                  />
                )}
              </div>

              {/* Product — position/scale/color/shadow all configurable; bundle-2 can show up to 2 items per card via auto layout */}
              <div
                className="absolute left-1/2 flex items-start justify-center gap-2"
                style={{ top: 10 + productOffsetY, width: "100%", transform: `translate(calc(-50% + ${productOffsetX}px), 0)` }}
              >
                <div className="flex shrink-0 flex-col items-center gap-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={cardSrc} alt="" className="shrink-0 object-contain" style={{ width: (showSecondProduct ? 44 : imgSz) * productImageScaleFactor, height: (showSecondProduct ? 44 : imgSz) * productImageScaleFactor }} />
                  <p className="leading-none" style={{ fontFamily: offerFont, fontSize: (showSecondProduct ? 11 : count === 4 ? 8 : 16) * productAmountScaleFactor, color: productAmountColor, textShadow: amountTextShadow }}>{cardAmount}</p>
                  {cardProduct?.showSale && (
                    <p className="leading-none line-through" style={{ fontFamily: offerFont, fontSize: (showSecondProduct ? 8 : count === 4 ? 7 : 12) * productAmountScaleFactor, color: "#ff4747" }}>{cardProduct.saleAmount ?? "100,000"}</p>
                  )}
                </div>
                {showSecondProduct && (
                  <div className="flex shrink-0 flex-col items-center gap-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={secondProduct?.image ?? resolvedAssets.productSubs[0]} alt="" className="shrink-0 object-contain" style={{ width: 44 * productImageScaleFactor, height: 44 * productImageScaleFactor }} />
                    <p className="leading-none" style={{ fontFamily: offerFont, fontSize: 11 * productAmountScaleFactor, color: productAmountColor, textShadow: amountTextShadow }}>{secondProduct?.amount ?? "200,000"}</p>
                    {secondProduct?.showSale && (
                      <p className="leading-none line-through" style={{ fontFamily: offerFont, fontSize: 8 * productAmountScaleFactor, color: "#ff4747" }}>{secondProduct?.saleAmount ?? "100,000"}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Button — real button image, position/scale/font/color all configurable */}
              <div
                className="absolute inset-x-0 overflow-hidden"
                style={{
                  top: adjustedBtnTop,
                  height: scaledBtnH,
                  borderBottomLeftRadius: cornerRadius,
                  borderBottomRightRadius: cornerRadius,
                  transform: `translate(${buttonOffsetX}px, ${buttonOffsetY}px)`,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={priceButton ?? DEFAULT_ASSETS.buttonImage} alt="" className="absolute inset-0 h-full w-full object-contain" />
                <div className="relative flex h-full items-center justify-center">
                  <span className="[text-shadow:0_0_2px_black]" style={{ fontFamily: offerFont, fontSize: buttonFontSize, color: buttonAmountColor }}>
                    {buttonAmount}
                  </span>
                </div>
              </div>
          </>

          {/* Left slot: Emblem — always 1:1 at a 40px base size, scale/position configurable (all counts) */}
          <AnimatePresence>
            {leftDecoration === "emblem" && emblem && (
              <motion.img
                key="emblem"
                src={emblem}
                alt=""
                className="absolute object-contain"
                style={{
                  width: 40 * (emblemScale / 100),
                  height: 40 * (emblemScale / 100),
                  left: -11,
                  top: -8,
                  x: emblemOffsetX,
                  y: emblemOffsetY,
                }}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.7 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
              />
            )}
          </AnimatePresence>

          {/* Right slot: Badge (Sale) or Ribbon — mutually exclusive, always 1:1 at a 40px base size (all counts) */}
          <AnimatePresence>
            {rightDecoration === "badge" && badge && (
              <motion.img
                key="badge"
                src={badge}
                alt=""
                className="absolute object-contain"
                style={{
                  width: 40 * (badgeScale / 100),
                  height: 40 * (badgeScale / 100),
                  right: -11,
                  top: -8,
                  x: badgeOffsetX,
                  y: badgeOffsetY,
                }}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.7 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
              />
            )}
            {rightDecoration === "rightRibbon" && rightRibbon && (
              <motion.img
                key="rightRibbon"
                src={rightRibbon}
                alt=""
                className="absolute object-contain"
                style={{
                  width: 40 * (ribbonScale / 100),
                  height: 40 * (ribbonScale / 100),
                  right: -11,
                  top: -8,
                  x: ribbonOffsetX,
                  y: ribbonOffsetY,
                }}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.7 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
              />
            )}
          </AnimatePresence>
        </div>
        );
      })}
    </div>
  );
}
