// Canonical slot list for the screenshot cutter — filenames must match the aliases
// `matchAssetKey` in assetPack.ts recognizes, so exported zips round-trip cleanly
// through the existing Asset Pack upload.
export interface CutterSlot {
  id: string;
  label: string;
  filename: string;
  target: "brandKit" | "assetOverrides";
  key: string;
  group: "Brand Kit" | "Bundle defaults";
  // Whether this slot is composited over other art (icon/badge/product cutout — wants
  // a transparent background) vs. a full-bleed backdrop image that should stay opaque.
  defaultRemoveBg: boolean;
  // The pixel dimensions this slot actually renders at in the store (matches the real
  // default asset under public/defaults). Generation targets these, not whatever shape
  // the user's crop box happens to be — the box only selects reference content to send.
  defaultOutputWidth: number;
  defaultOutputHeight: number;
}

export const CUTTER_SLOTS: CutterSlot[] = [
  { id: "logo", label: "Logo", filename: "logo.png", target: "brandKit", key: "logo", group: "Brand Kit", defaultRemoveBg: true, defaultOutputWidth: 64, defaultOutputHeight: 64 },
  { id: "background", label: "Background", filename: "background.png", target: "brandKit", key: "backgroundImage", group: "Brand Kit", defaultRemoveBg: false, defaultOutputWidth: 750, defaultOutputHeight: 1624 },
  { id: "button", label: "Button", filename: "button.png", target: "brandKit", key: "buttonImage", group: "Brand Kit", defaultRemoveBg: true, defaultOutputWidth: 280, defaultOutputHeight: 80 },
  { id: "badge", label: "Sale badge", filename: "badge.png", target: "brandKit", key: "badge", group: "Brand Kit", defaultRemoveBg: true, defaultOutputWidth: 64, defaultOutputHeight: 64 },
  { id: "emblem", label: "Emblem", filename: "emblem.png", target: "brandKit", key: "emblem", group: "Brand Kit", defaultRemoveBg: true, defaultOutputWidth: 64, defaultOutputHeight: 64 },
  { id: "ribbon", label: "Ribbon", filename: "ribbon.png", target: "brandKit", key: "rightRibbon", group: "Brand Kit", defaultRemoveBg: true, defaultOutputWidth: 68, defaultOutputHeight: 67 },
  { id: "profile", label: "Profile", filename: "profile.png", target: "brandKit", key: "profileImage", group: "Brand Kit", defaultRemoveBg: true, defaultOutputWidth: 128, defaultOutputHeight: 128 },
  { id: "balance", label: "Balance icon", filename: "balance.png", target: "assetOverrides", key: "balanceIcon", group: "Bundle defaults", defaultRemoveBg: true, defaultOutputWidth: 42, defaultOutputHeight: 40 },
  { id: "bundle1background", label: "Bundle 1 background", filename: "bundle1background.png", target: "assetOverrides", key: "bundle1Background", group: "Bundle defaults", defaultRemoveBg: false, defaultOutputWidth: 800, defaultOutputHeight: 400 },
  { id: "bundle2background", label: "Bundle 2 background", filename: "bundle2background.png", target: "assetOverrides", key: "bundle2Background", group: "Bundle defaults", defaultRemoveBg: false, defaultOutputWidth: 800, defaultOutputHeight: 400 },
  { id: "bundle3background", label: "Bundle 3 background", filename: "bundle3background.png", target: "assetOverrides", key: "bundle3Background", group: "Bundle defaults", defaultRemoveBg: false, defaultOutputWidth: 250, defaultOutputHeight: 400 },
  { id: "productmain", label: "Product main", filename: "productmain.png", target: "assetOverrides", key: "productMain", group: "Bundle defaults", defaultRemoveBg: true, defaultOutputWidth: 200, defaultOutputHeight: 200 },
  { id: "sub1", label: "Sub 1", filename: "sub1.png", target: "assetOverrides", key: "productSub1", group: "Bundle defaults", defaultRemoveBg: true, defaultOutputWidth: 200, defaultOutputHeight: 200 },
  { id: "sub2", label: "Sub 2", filename: "sub2.png", target: "assetOverrides", key: "productSub2", group: "Bundle defaults", defaultRemoveBg: true, defaultOutputWidth: 200, defaultOutputHeight: 200 },
  { id: "sub3", label: "Sub 3", filename: "sub3.png", target: "assetOverrides", key: "productSub3", group: "Bundle defaults", defaultRemoveBg: true, defaultOutputWidth: 200, defaultOutputHeight: 200 },
  { id: "sub4", label: "Sub 4", filename: "sub4.png", target: "assetOverrides", key: "productSub4", group: "Bundle defaults", defaultRemoveBg: true, defaultOutputWidth: 200, defaultOutputHeight: 200 },
  { id: "sub5", label: "Sub 5", filename: "sub5.png", target: "assetOverrides", key: "productSub5", group: "Bundle defaults", defaultRemoveBg: true, defaultOutputWidth: 200, defaultOutputHeight: 200 },
  { id: "sub6", label: "Sub 6", filename: "sub6.png", target: "assetOverrides", key: "productSub6", group: "Bundle defaults", defaultRemoveBg: true, defaultOutputWidth: 200, defaultOutputHeight: 200 },
];
