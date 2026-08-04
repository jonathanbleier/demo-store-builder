import { create } from "zustand";

export type ActiveTab = "blocks" | "brand-kit" | "asset-pack";
export type BlockType = "header" | "footer" | "bundle-1" | "bundle-2" | "bundle-3" | "bundle-4";
export type BundleLayout = "all-main" | "all-sub" | "main-sub";

export interface HeaderConfig {
  showLogo: boolean;
  playerName: string;
  showPlayerName: boolean;
  balanceImage: string | null;
  balanceAmount: string;
  showBalance: boolean;
}

export const DEFAULT_HEADER_CONFIG: HeaderConfig = {
  showLogo: true,
  playerName: "Royal_Princess",
  showPlayerName: true,
  balanceImage: null,
  balanceAmount: "500,000,000",
  showBalance: true,
};

export interface ProductItem {
  image: string | null;
  amount: string;
  showSale: boolean;
  saleAmount: string;
  visible: boolean;
}

export type LeftDecoration = "emblem" | null;
export type RightDecoration = "badge" | "rightRibbon" | null;

export interface BundleConfig {
  layout: BundleLayout;
  cornerRadius: number;
  bgImage: string | null;
  bgColor: string;
  // True once the user explicitly removes the background image — distinct from bgImage
  // being null "by default", which still falls back to the slot's default asset image.
  // When true, no image renders at all and bgColor shows through on its own.
  hideBgImage: boolean;
  leftDecoration: LeftDecoration;
  rightDecoration: RightDecoration;
  mainProduct: ProductItem;
  subProducts: ProductItem[];
  buttonAmount: string;
  buttonOffsetX: number;
  buttonOffsetY: number;
  buttonScale: number;
  buttonFontSize: number;
  buttonAmountColor: string;
  productImageScale: number;
  productAmountScale: number;
  productOffsetX: number;
  productOffsetY: number;
  productAmountColor: string;
  productAmountShadow: boolean;
  badgeScale: number;
  badgeOffsetX: number;
  badgeOffsetY: number;
  ribbonScale: number;
  ribbonOffsetX: number;
  ribbonOffsetY: number;
  emblemScale: number;
  emblemOffsetX: number;
  emblemOffsetY: number;
  shadowEnabled: boolean;
  shadowColor: string;
  shadowOpacity: number;
  shadowOffsetY: number;
}

export const DEFAULT_BUNDLE_CONFIG: BundleConfig = {
  layout: "main-sub",
  cornerRadius: 12,
  bgImage: null,
  bgColor: "#E7CF88",
  hideBgImage: false,
  leftDecoration: null,
  rightDecoration: "badge",
  mainProduct: { image: null, amount: "200,000", showSale: true, saleAmount: "100,000", visible: true },
  subProducts: [
    { image: null, amount: "200", showSale: false, saleAmount: "100,000", visible: true },
    { image: null, amount: "200", showSale: false, saleAmount: "100,000", visible: true },
    { image: null, amount: "200", showSale: false, saleAmount: "100,000", visible: true },
    { image: null, amount: "200", showSale: false, saleAmount: "100,000", visible: true },
    { image: null, amount: "200", showSale: false, saleAmount: "100,000", visible: true },
    { image: null, amount: "200", showSale: false, saleAmount: "100,000", visible: true },
  ],
  buttonAmount: "$99.90",
  buttonOffsetX: 0,
  buttonOffsetY: 0,
  buttonScale: 100,
  buttonFontSize: 18,
  buttonAmountColor: "#FFFFFF",
  productImageScale: 100,
  productAmountScale: 100,
  productOffsetX: 0,
  productOffsetY: 0,
  productAmountColor: "#FFFFFF",
  productAmountShadow: true,
  badgeScale: 150,
  badgeOffsetX: 5,
  badgeOffsetY: -10,
  ribbonScale: 100,
  ribbonOffsetX: 0,
  ribbonOffsetY: 0,
  emblemScale: 100,
  emblemOffsetX: 0,
  emblemOffsetY: 0,
  shadowEnabled: false,
  shadowColor: "#000000",
  shadowOpacity: 40,
  shadowOffsetY: 8,
};

export interface Block {
  id: string;
  type: BlockType;
  label: string;
  config: BundleConfig;
  headerConfig: HeaderConfig;
}

export interface Section {
  id: string;
  title: string;
  collapsed: boolean;
  offers: Block[];
}

// RootItem: loose offer OR a section containing multiple offers
export type RootItem =
  | { kind: "offer"; block: Block }
  | { kind: "section"; section: Section };

export interface BrandKit {
  logo: string | null;
  backgroundImage: string | null;
  buttonImage: string | null;
  badge: string | null;
  emblem: string | null;
  rightRibbon: string | null;
  profileImage: string | null;
  font: string | null;
}

// Default fallback assets that aren't part of BrandKit (per-bundle/product art, balance icon).
// An asset pack can override these too, replacing the shipped defaults everywhere they're used.
export interface AssetOverrides {
  balanceIcon: string | null;
  bundle1Background: string | null;
  bundle2Background: string | null;
  bundle3Background: string | null;
  productMain: string | null;
  productSub1: string | null;
  productSub2: string | null;
  productSub3: string | null;
  productSub4: string | null;
  productSub5: string | null;
  productSub6: string | null;
}

export const DEFAULT_ASSET_OVERRIDES: AssetOverrides = {
  balanceIcon: null,
  bundle1Background: null,
  bundle2Background: null,
  bundle3Background: null,
  productMain: null,
  productSub1: null,
  productSub2: null,
  productSub3: null,
  productSub4: null,
  productSub5: null,
  productSub6: null,
};

interface EditorStore {
  activeTab: ActiveTab;
  activeBlock: string;
  headerBlock: Block;
  footerBlock: Block;
  items: RootItem[];
  brandKit: BrandKit;
  assetOverrides: AssetOverrides;
  // Shared across every color picker in the app (solid hex or a `linear-gradient(...)` CSS
  // string) — saved once, reusable from any bundle's Color section.
  savedSwatches: string[];

  setActiveTab: (tab: ActiveTab) => void;
  setActiveBlock: (id: string) => void;

  addOffer: (type: BlockType, label: string) => void;
  removeOffer: (id: string) => void;
  duplicateOffer: (id: string) => void;
  renameOffer: (id: string, label: string) => void;
  updateBlock: (id: string, config: Partial<BundleConfig>) => void;
  updateHeaderConfig: (config: Partial<HeaderConfig>) => void;
  reorderItems: (items: RootItem[]) => void;
  groupOffers: (dragId: string, dropId: string) => void;
  moveOfferToSection: (offerId: string, toSectionId: string, toIndex: number) => void;
  moveOfferOutOfSection: (offerId: string, sectionId: string, toIndex: number) => void;
  moveOfferBetweenSections: (offerId: string, fromSectionId: string, toSectionId: string, toIndex: number) => void;
  reorderOffersInSection: (sectionId: string, offers: Block[]) => void;
  renameSection: (sectionId: string, title: string) => void;
  removeSection: (sectionId: string) => void;
  toggleSectionCollapse: (sectionId: string) => void;
  uploadAsset: (key: keyof BrandKit, file: File | null) => void;
  applyAssetPack: (assets: AssetPackTarget[]) => void;
  resetAssetPack: (keys: AssetPackKeyRef[]) => void;
  resetToDefaults: () => void;
  addSwatch: (value: string) => void;
  removeSwatch: (value: string) => void;
}

export type AssetPackTarget =
  | { target: "brandKit"; key: keyof BrandKit; file: File }
  | { target: "assetOverrides"; key: keyof AssetOverrides; file: File };

export type AssetPackKeyRef =
  | { target: "brandKit"; key: keyof BrandKit }
  | { target: "assetOverrides"; key: keyof AssetOverrides };

let _idSeq = 0;
function uid(prefix: string) { return `${prefix}-${Date.now()}-${++_idSeq}`; }

/* ─── Helper: find a block anywhere (header, footer, items) ─── */
export function findBlockAnywhere(
  headerBlock: Block,
  footerBlock: Block,
  items: RootItem[],
  blockId: string
): Block | undefined {
  if (headerBlock.id === blockId) return headerBlock;
  if (footerBlock.id === blockId) return footerBlock;
  for (const item of items) {
    if (item.kind === "offer" && item.block.id === blockId) return item.block;
    if (item.kind === "section") {
      const found = item.section.offers.find((b) => b.id === blockId);
      if (found) return found;
    }
  }
  return undefined;
}

/* ─── Helper: find which section an offer is in ─── */
export function findSectionOfOffer(items: RootItem[], offerId: string): Section | undefined {
  for (const item of items) {
    if (item.kind === "section") {
      if (item.section.offers.some((b) => b.id === offerId)) {
        return item.section;
      }
    }
  }
  return undefined;
}

const DEFAULT_HEADER_BLOCK: Block = {
  id: "header-default",
  type: "header",
  label: "Header",
  config: { ...DEFAULT_BUNDLE_CONFIG },
  headerConfig: { ...DEFAULT_HEADER_CONFIG },
};

const DEFAULT_FOOTER_BLOCK: Block = {
  id: "footer-default",
  type: "footer",
  label: "Footer",
  config: { ...DEFAULT_BUNDLE_CONFIG },
  headerConfig: { ...DEFAULT_HEADER_CONFIG },
};

// Fresh copies each call — resetToDefaults reuses this, and object fields (brandKit,
// headerBlock, etc.) must not be shared/mutated across resets.
function createInitialState() {
  return {
    activeTab: "blocks" as ActiveTab,
    activeBlock: "",
    headerBlock: { ...DEFAULT_HEADER_BLOCK },
    footerBlock: { ...DEFAULT_FOOTER_BLOCK },
    items: [] as RootItem[],
    brandKit: {
      logo: null,
      backgroundImage: null,
      buttonImage: null,
      badge: null,
      emblem: null,
      rightRibbon: null,
      profileImage: null,
      font: null,
    } as BrandKit,
    assetOverrides: { ...DEFAULT_ASSET_OVERRIDES },
    savedSwatches: [] as string[],
  };
}

export const useEditorStore = create<EditorStore>((set) => ({
  ...createInitialState(),

  setActiveTab: (tab) => set({ activeTab: tab }),
  setActiveBlock: (id) => set({ activeBlock: id }),

  addOffer: (type, label) =>
    set((state) => {
      const id = uid(type);
      const config: BundleConfig = { ...DEFAULT_BUNDLE_CONFIG, subProducts: DEFAULT_BUNDLE_CONFIG.subProducts.map((s) => ({ ...s })) };
      if (type === "bundle-2") {
        config.layout = "all-main";
        config.subProducts[0] = { ...config.subProducts[0], visible: true };
        config.buttonOffsetY = -8;
        config.productOffsetY = 2;
        config.productImageScale = 140;
        config.productAmountScale = 140;
      }
      if (type === "bundle-3") {
        config.layout = "all-main";
        config.buttonOffsetY = -4;
        config.buttonScale = 110;
        config.productOffsetY = 9;
      }
      const newBlock: Block = {
        id,
        type,
        label,
        config,
        headerConfig: { ...DEFAULT_HEADER_CONFIG },
      };
      return {
        activeTab: "blocks",
        activeBlock: id,
        items: [...state.items, { kind: "offer", block: newBlock }],
      };
    }),

  removeOffer: (id) =>
    set((state) => {
      const newItems = state.items
        .map((item): RootItem | null => {
          if (item.kind === "offer") {
            return item.block.id === id ? null : item;
          }
          // section — remove from offers
          const newOffers = item.section.offers.filter((b) => b.id !== id);
          if (newOffers.length === item.section.offers.length) return item; // not in this section
          if (newOffers.length === 0) return null; // dissolve empty section
          return { kind: "section", section: { ...item.section, offers: newOffers } };
        })
        .filter((item): item is RootItem => item !== null);
      return {
        items: newItems,
        activeBlock: state.activeBlock === id ? "" : state.activeBlock,
      };
    }),

  duplicateOffer: (id) =>
    set((state) => {
      let newId = "";

      // Search in loose items
      for (let i = 0; i < state.items.length; i++) {
        const item = state.items[i];
        if (item.kind === "offer" && item.block.id === id) {
          newId = uid(item.block.type);
          const copy: Block = { ...item.block, id: newId, label: `${item.block.label} copy` };
          const newItems = [...state.items];
          newItems.splice(i + 1, 0, { kind: "offer", block: copy });
          return { items: newItems, activeBlock: newId };
        }
        if (item.kind === "section") {
          const idx = item.section.offers.findIndex((b) => b.id === id);
          if (idx !== -1) {
            const original = item.section.offers[idx];
            newId = uid(original.type);
            const copy: Block = { ...original, id: newId, label: `${original.label} copy` };
            const newOffers = [...item.section.offers];
            newOffers.splice(idx + 1, 0, copy);
            const newItems = state.items.map((it, j) =>
              j === i
                ? { kind: "section" as const, section: { ...item.section, offers: newOffers } }
                : it
            );
            return { items: newItems, activeBlock: newId };
          }
        }
      }
      return {};
    }),

  renameOffer: (id, label) =>
    set((state) => ({
      items: state.items.map((item): RootItem => {
        if (item.kind === "offer") {
          return item.block.id === id ? { kind: "offer", block: { ...item.block, label } } : item;
        }
        return {
          kind: "section",
          section: {
            ...item.section,
            offers: item.section.offers.map((b) => (b.id === id ? { ...b, label } : b)),
          },
        };
      }),
    })),

  updateBlock: (id, config) =>
    set((state) => {
      // Check header/footer
      if (state.headerBlock.id === id) {
        return { headerBlock: { ...state.headerBlock, config: { ...state.headerBlock.config, ...config } } };
      }
      if (state.footerBlock.id === id) {
        return { footerBlock: { ...state.footerBlock, config: { ...state.footerBlock.config, ...config } } };
      }
      return {
        items: state.items.map((item): RootItem => {
          if (item.kind === "offer") {
            return item.block.id === id
              ? { kind: "offer", block: { ...item.block, config: { ...item.block.config, ...config } } }
              : item;
          }
          return {
            kind: "section",
            section: {
              ...item.section,
              offers: item.section.offers.map((b) =>
                b.id === id ? { ...b, config: { ...b.config, ...config } } : b
              ),
            },
          };
        }),
      };
    }),

  updateHeaderConfig: (config) =>
    set((state) => ({
      headerBlock: {
        ...state.headerBlock,
        headerConfig: { ...state.headerBlock.headerConfig, ...config },
      },
    })),

  reorderItems: (items) => set({ items }),

  groupOffers: (dragId, dropId) =>
    set((state) => {
      // Both must be loose offers at root level
      const dragItem = state.items.find(
        (item) => item.kind === "offer" && item.block.id === dragId
      );
      const dropItem = state.items.find(
        (item) => item.kind === "offer" && item.block.id === dropId
      );
      if (!dragItem || !dropItem || dragItem.kind !== "offer" || dropItem.kind !== "offer") {
        return {};
      }

      const dragBlock = dragItem.block;
      const dropBlock = dropItem.block;

      // Count existing sections for title
      const sectionCount = state.items.filter((item) => item.kind === "section").length;

      const newSection: Section = {
        id: uid("section"),
        title: `Section ${sectionCount + 1}`,
        collapsed: false,
        offers: [dragBlock, dropBlock],
      };

      // Find where dropId was — insert section there, remove both originals
      const newItems: RootItem[] = [];
      for (const item of state.items) {
        if (item.kind === "offer" && item.block.id === dragId) continue; // skip drag
        if (item.kind === "offer" && item.block.id === dropId) {
          newItems.push({ kind: "section", section: newSection }); // replace drop with section
          continue;
        }
        newItems.push(item);
      }

      return { items: newItems };
    }),

  moveOfferToSection: (offerId, toSectionId, toIndex) =>
    set((state) => {
      // Find and remove the offer from root
      let movedBlock: Block | null = null;
      let newItems = state.items.filter((item) => {
        if (item.kind === "offer" && item.block.id === offerId) {
          movedBlock = item.block;
          return false;
        }
        return true;
      });

      if (!movedBlock) return {};

      const block = movedBlock;
      newItems = newItems.map((item): RootItem => {
        if (item.kind === "section" && item.section.id === toSectionId) {
          const newOffers = [...item.section.offers];
          const clampedIdx = Math.min(toIndex, newOffers.length);
          newOffers.splice(clampedIdx, 0, block);
          return { kind: "section", section: { ...item.section, offers: newOffers } };
        }
        return item;
      });

      return { items: newItems };
    }),

  moveOfferOutOfSection: (offerId, sectionId, toIndex) =>
    set((state) => {
      let movedBlock: Block | null = null;
      const intermediate = state.items.map((item): RootItem => {
        if (item.kind === "section" && item.section.id === sectionId) {
          const offer = item.section.offers.find((b) => b.id === offerId);
          if (offer) movedBlock = offer;
          return {
            kind: "section",
            section: { ...item.section, offers: item.section.offers.filter((b) => b.id !== offerId) },
          };
        }
        return item;
      });

      if (!movedBlock) return {};
      const block = movedBlock;

      // Remove empty sections
      const withoutEmpty = intermediate.filter(
        (item) => !(item.kind === "section" && item.section.offers.length === 0)
      );

      const clampedIdx = Math.min(toIndex, withoutEmpty.length);
      const result = [...withoutEmpty];
      result.splice(clampedIdx, 0, { kind: "offer", block });

      return { items: result };
    }),

  moveOfferBetweenSections: (offerId, fromSectionId, toSectionId, toIndex) =>
    set((state) => {
      let movedBlock: Block | null = null;
      const intermediate = state.items.map((item): RootItem => {
        if (item.kind === "section" && item.section.id === fromSectionId) {
          const offer = item.section.offers.find((b) => b.id === offerId);
          if (offer) movedBlock = offer;
          return {
            kind: "section",
            section: { ...item.section, offers: item.section.offers.filter((b) => b.id !== offerId) },
          };
        }
        return item;
      });

      if (!movedBlock) return {};
      const block = movedBlock;

      const result = intermediate.map((item): RootItem => {
        if (item.kind === "section" && item.section.id === toSectionId) {
          const newOffers = [...item.section.offers];
          const clampedIdx = Math.min(toIndex, newOffers.length);
          newOffers.splice(clampedIdx, 0, block);
          return { kind: "section", section: { ...item.section, offers: newOffers } };
        }
        return item;
      });

      return { items: result };
    }),

  reorderOffersInSection: (sectionId, offers) =>
    set((state) => ({
      items: state.items.map((item): RootItem => {
        if (item.kind === "section" && item.section.id === sectionId) {
          return { kind: "section", section: { ...item.section, offers } };
        }
        return item;
      }),
    })),

  renameSection: (sectionId, title) =>
    set((state) => ({
      items: state.items.map((item): RootItem => {
        if (item.kind === "section" && item.section.id === sectionId) {
          return { kind: "section", section: { ...item.section, title } };
        }
        return item;
      }),
    })),

  removeSection: (sectionId) =>
    set((state) => {
      const newItems: RootItem[] = [];
      for (const item of state.items) {
        if (item.kind === "section" && item.section.id === sectionId) {
          // Dissolve: insert all offers at this position
          for (const offer of item.section.offers) {
            newItems.push({ kind: "offer", block: offer });
          }
        } else {
          newItems.push(item);
        }
      }
      return { items: newItems };
    }),

  toggleSectionCollapse: (sectionId) =>
    set((state) => ({
      items: state.items.map((item): RootItem => {
        if (item.kind === "section" && item.section.id === sectionId) {
          return { kind: "section", section: { ...item.section, collapsed: !item.section.collapsed } };
        }
        return item;
      }),
    })),

  uploadAsset: (key, file) =>
    set((state) => ({
      brandKit: {
        ...state.brandKit,
        [key]: file ? URL.createObjectURL(file) : null,
      },
    })),

  applyAssetPack: (assets) =>
    set((state) => {
      const brandKitUpdates: Partial<BrandKit> = {};
      const overrideUpdates: Partial<AssetOverrides> = {};
      for (const asset of assets) {
        const url = URL.createObjectURL(asset.file);
        if (asset.target === "brandKit") {
          brandKitUpdates[asset.key] = url;
        } else {
          overrideUpdates[asset.key] = url;
        }
      }
      return {
        brandKit: { ...state.brandKit, ...brandKitUpdates },
        assetOverrides: { ...state.assetOverrides, ...overrideUpdates },
      };
    }),

  resetAssetPack: (keys) =>
    set((state) => {
      const brandKitUpdates: Partial<BrandKit> = {};
      const overrideUpdates: Partial<AssetOverrides> = {};
      for (const k of keys) {
        if (k.target === "brandKit") {
          brandKitUpdates[k.key] = null;
        } else {
          overrideUpdates[k.key] = null;
        }
      }
      return {
        brandKit: { ...state.brandKit, ...brandKitUpdates },
        assetOverrides: { ...state.assetOverrides, ...overrideUpdates },
      };
    }),

  resetToDefaults: () => set(createInitialState()),

  addSwatch: (value) =>
    set((state) => (state.savedSwatches.includes(value) ? state : { savedSwatches: [...state.savedSwatches, value] })),
  removeSwatch: (value) => set((state) => ({ savedSwatches: state.savedSwatches.filter((v) => v !== value) })),
}));
