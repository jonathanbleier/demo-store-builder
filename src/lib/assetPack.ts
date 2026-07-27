import JSZip from "jszip";
import type { AssetOverrides, AssetPackTarget, BrandKit } from "@/store/editorStore";

// Filenames are matched by keyword after stripping punctuation/spaces and lowercasing,
// e.g. "Right-Ribbon (1).png" -> "rightribbon1" still matches "rightribbon".
type TaggedKey =
  | { target: "brandKit"; key: keyof BrandKit }
  | { target: "assetOverrides"; key: keyof AssetOverrides };

const ASSET_ALIASES: { aliases: string[]; tagged: TaggedKey }[] = [
  { aliases: ["logo"], tagged: { target: "brandKit", key: "logo" } },
  { aliases: ["backgroundimage", "background", "bgimage", "bg"], tagged: { target: "brandKit", key: "backgroundImage" } },
  { aliases: ["buttonimage", "button", "btn"], tagged: { target: "brandKit", key: "buttonImage" } },
  { aliases: ["salebadge", "badge", "sale"], tagged: { target: "brandKit", key: "badge" } },
  { aliases: ["emblem"], tagged: { target: "brandKit", key: "emblem" } },
  { aliases: ["rightribbon", "ribbon"], tagged: { target: "brandKit", key: "rightRibbon" } },
  { aliases: ["profileimage", "profile", "avatar"], tagged: { target: "brandKit", key: "profileImage" } },
  { aliases: ["balanceicon", "balance", "currencyicon", "currency", "coinicon"], tagged: { target: "assetOverrides", key: "balanceIcon" } },
  { aliases: ["bundle1background", "bundle1bg"], tagged: { target: "assetOverrides", key: "bundle1Background" } },
  { aliases: ["bundle2background", "bundle2bg", "bundlebackground", "bundlebg", "cardbackground", "cardbg"], tagged: { target: "assetOverrides", key: "bundle2Background" } },
  { aliases: ["bundle3background", "bundle3bg"], tagged: { target: "assetOverrides", key: "bundle3Background" } },
  { aliases: ["productmain", "mainproduct", "mainimage"], tagged: { target: "assetOverrides", key: "productMain" } },
  { aliases: ["productsub1", "subproduct1", "sub1"], tagged: { target: "assetOverrides", key: "productSub1" } },
  { aliases: ["productsub2", "subproduct2", "sub2"], tagged: { target: "assetOverrides", key: "productSub2" } },
  { aliases: ["productsub3", "subproduct3", "sub3"], tagged: { target: "assetOverrides", key: "productSub3" } },
  { aliases: ["productsub4", "subproduct4", "sub4"], tagged: { target: "assetOverrides", key: "productSub4" } },
  { aliases: ["productsub5", "subproduct5", "sub5"], tagged: { target: "assetOverrides", key: "productSub5" } },
  { aliases: ["productsub6", "subproduct6", "sub6"], tagged: { target: "assetOverrides", key: "productSub6" } },
];

const FONT_EXTENSIONS = ["ttf", "otf", "woff", "woff2"];
const IMAGE_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
  gif: "image/gif",
};
const FONT_MIME: Record<string, string> = {
  ttf: "font/ttf",
  otf: "font/otf",
  woff: "font/woff",
  woff2: "font/woff2",
};

function normalize(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function matchAssetKey(filename: string): TaggedKey | null {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (FONT_EXTENSIONS.includes(ext)) return { target: "brandKit", key: "font" };
  const base = normalize(filename.replace(/\.[^.]+$/, ""));
  // Pick the longest matching alias (most specific wins), not just the first array entry that
  // matches — e.g. "bundlebackground" must resolve to bundle2Background, not the generic
  // "background" alias for brandKit's backgroundImage, even though both are substrings of it.
  let best: { tagged: TaggedKey; aliasLength: number } | null = null;
  for (const { aliases, tagged } of ASSET_ALIASES) {
    for (const alias of aliases) {
      if (base.includes(alias) && (!best || alias.length > best.aliasLength)) {
        best = { tagged, aliasLength: alias.length };
      }
    }
  }
  return best?.tagged ?? null;
}

function guessMime(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  return IMAGE_MIME[ext] ?? FONT_MIME[ext] ?? "application/octet-stream";
}

export interface AssetPackMatch {
  target: AssetPackTarget["target"];
  key: string;
  label: string;
  filename: string;
  file: File;
  previewUrl: string;
}

export interface AssetPackResult {
  matches: AssetPackMatch[];
  unmatched: string[];
}

export const ASSET_LABELS: Record<string, string> = {
  logo: "logo",
  backgroundImage: "background",
  buttonImage: "button",
  badge: "badge",
  emblem: "emblem",
  rightRibbon: "ribbon",
  profileImage: "profile",
  font: "font",
  balanceIcon: "balance",
  bundle1Background: "bundle1background",
  bundle2Background: "bundle2background",
  bundle3Background: "bundle3background",
  productMain: "productmain",
  productSub1: "sub1",
  productSub2: "sub2",
  productSub3: "sub3",
  productSub4: "sub4",
  productSub5: "sub5",
  productSub6: "sub6",
};

export async function parseAssetPack(zipFile: File): Promise<AssetPackResult> {
  const zip = await JSZip.loadAsync(zipFile);
  const matches: AssetPackMatch[] = [];
  const unmatched: string[] = [];
  const seenKeys = new Set<string>();

  const entries = Object.values(zip.files).filter((e) => !e.dir && !e.name.split("/").pop()?.startsWith("."));

  for (const entry of entries) {
    const filename = entry.name.split("/").pop() ?? entry.name;
    const tagged = matchAssetKey(filename);
    const dedupeKey = tagged ? `${tagged.target}:${tagged.key}` : null;
    if (!tagged || !dedupeKey || seenKeys.has(dedupeKey)) {
      unmatched.push(filename);
      continue;
    }
    const blob = await entry.async("blob");
    const file = new File([blob], filename, { type: guessMime(filename) });
    matches.push({
      target: tagged.target,
      key: tagged.key,
      label: ASSET_LABELS[tagged.key] ?? tagged.key,
      filename,
      file,
      previewUrl: URL.createObjectURL(file),
    });
    seenKeys.add(dedupeKey);
  }

  return { matches, unmatched };
}
