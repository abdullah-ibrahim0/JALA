"use client";

import { Check, FunnelSimple, MagnifyingGlass, X } from "@phosphor-icons/react";
import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/shared/lib/format";
import { browsePage } from "../api/browse-client";
import {
  BROWSE_SORTS,
  browseParamsToQuery,
  emptyFilters,
  type BrowseFilters,
  type BrowseSort,
} from "../browse-shared";
import { FACET_BRAND_LIMIT, popularBrands } from "../brand-picks";
import { resolveBrandLogoUrl } from "../api/images";
import { BrandLogo } from "./brand-logo";
import { toCardData } from "../card-data";
import type { Product, Promotion } from "../types";
import { ProductCard } from "./product-card";

export interface FacetOption {
  slug: string;
  label: string;
}

/** Brand facet rows carry enough to rank themselves — see brand-picks.ts. */
export interface BrandFacetOption extends FacetOption {
  nameEn: string;
  featured: boolean;
  productCount: number;
  logoPath: string | null;
}
export interface CategoryFacet extends FacetOption {
  children: FacetOption[];
}

const SORT_KEY: Record<BrowseSort, string> = {
  new: "sortNewest",
  bestseller: "sortBestSellers",
  price_asc: "sortPriceLow",
  price_desc: "sortPriceHigh",
};

/** Brand rows revealed per scroll page in the filter facet. */
const BRAND_PAGE_SIZE = 24;

const PRICE_PRESETS: { min: number | null; max: number | null }[] = [
  { min: null, max: 500 },
  { min: 500, max: 1000 },
  { min: 1000, max: 2500 },
  { min: 2500, max: null },
];

/**
 * Shop browser (BRIEF §8.3): server-rendered first page, then client filtering and
 * "Load more" (no page numbers — owner request). Filter state lives in the URL so
 * filtered views can be shared; changes swap the query string without a navigation.
 */
export function ShopBrowser({
  initialFilters,
  initialProducts,
  initialTotal,
  promotions,
  brands,
  categories,
  concerns,
}: {
  initialFilters: BrowseFilters;
  initialProducts: Product[];
  initialTotal: number;
  promotions: Promotion[];
  brands: BrandFacetOption[];
  categories: CategoryFacet[];
  concerns: FacetOption[];
}) {
  const t = useTranslations("shop");
  const tCommon = useTranslations("common");
  // One state object so stale responses can be dropped with a pure functional
  // update: a fetch only lands if the filters it was issued for are still current.
  //
  // `error` matters as much as the data. Both fetches used to swallow failures and
  // keep whatever was on screen, which left the chips saying "Deodorants, in stock"
  // above a grid of mascara and cleansers, with nothing to click and no hint that
  // anything had gone wrong. A grid that contradicts the filters is worse than no
  // grid, so a failed filter fetch now replaces it with a retry.
  const [browse, setBrowse] = useState({
    filters: initialFilters,
    products: initialProducts,
    total: initialTotal,
    error: null as null | "filter" | "more",
  });
  const { filters, products, total, error } = browse;
  const [appending, startAppend] = useTransition();
  const [replacing, startReplace] = useTransition();

  function applyFilters(next: BrowseFilters) {
    setBrowse((s) => ({ ...s, filters: next, error: null }));
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${browseParamsToQuery(next)}`,
    );
    startReplace(async () => {
      try {
        const page = await browsePage(next, 0);
        setBrowse((s) =>
          s.filters === next
            ? {
                filters: next,
                products: page.products,
                total: page.total,
                error: null,
              }
            : s,
        );
      } catch {
        setBrowse((s) => (s.filters === next ? { ...s, error: "filter" } : s));
      }
    });
  }

  function loadMore() {
    const forFilters = filters;
    const offset = products.length;
    startAppend(async () => {
      try {
        const page = await browsePage(forFilters, offset);
        setBrowse((s) =>
          s.filters === forFilters
            ? {
                ...s,
                products: [...s.products, ...page.products],
                total: page.total,
                error: null,
              }
            : s,
        );
      } catch {
        // The grid is still valid for these filters — only the next page failed.
        setBrowse((s) =>
          s.filters === forFilters ? { ...s, error: "more" } : s,
        );
      }
    });
  }

  const cards = useMemo(
    () =>
      products.map((p) => toCardData(p, promotions)).filter((c) => c !== null),
    [products, promotions],
  );

  // active-filter chips above the grid
  const labelOf = (list: FacetOption[], slug: string) =>
    list.find((o) => o.slug === slug)?.label ?? slug;
  const allCategoryOptions = categories.flatMap((c) => [c, ...c.children]);
  const chips: { key: string; label: string; remove: () => void }[] = [
    ...filters.categories.map((slug) => ({
      key: `c-${slug}`,
      label: labelOf(allCategoryOptions, slug),
      remove: () =>
        applyFilters({
          ...filters,
          categories: filters.categories.filter((s) => s !== slug),
        }),
    })),
    ...filters.brands.map((slug) => ({
      key: `b-${slug}`,
      label: labelOf(brands, slug),
      remove: () =>
        applyFilters({
          ...filters,
          brands: filters.brands.filter((s) => s !== slug),
        }),
    })),
    ...filters.concerns.map((slug) => ({
      key: `s-${slug}`,
      label: labelOf(concerns, slug),
      remove: () =>
        applyFilters({
          ...filters,
          concerns: filters.concerns.filter((s) => s !== slug),
        }),
    })),
    ...(filters.minPrice != null || filters.maxPrice != null
      ? [
          {
            key: "price",
            label: priceLabel(t, filters.minPrice, filters.maxPrice),
            remove: () =>
              applyFilters({ ...filters, minPrice: null, maxPrice: null }),
          },
        ]
      : []),
    ...(filters.inStock
      ? [
          {
            key: "stock",
            label: t("inStockOnly"),
            remove: () => applyFilters({ ...filters, inStock: false }),
          },
        ]
      : []),
  ];

  const panel = (
    <FilterPanel
      filters={filters}
      onChange={applyFilters}
      brands={brands}
      categories={categories}
      concerns={concerns}
    />
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="hidden lg:block">
        <div className="scrollbar-thin sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto overscroll-contain rounded-2xl bg-card p-4 shadow-sm">
          <div className="mb-1 flex items-baseline justify-between gap-2">
            <p className="font-display text-lg font-bold">{t("filters")}</p>
            {chips.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  applyFilters({ ...emptyFilters(), sort: filters.sort })
                }
                className="text-xs font-bold text-magenta hover:underline"
              >
                {t("clearAll")}
              </button>
            )}
          </div>
          {panel}
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <p className="me-auto text-sm" aria-live="polite">
            {/* A count from the previous filters would contradict the error panel. */}
            {error !== "filter" && (
              <span className="price font-display text-lg font-bold">
                {t("results", { count: total })}
              </span>
            )}
          </p>
          <Sheet>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="gap-1.5 rounded-full lg:hidden"
              >
                <FunnelSimple size={16} aria-hidden="true" />
                {t("filters")}
                {chips.length > 0 && (
                  <span className="price flex size-5 items-center justify-center rounded-full bg-magenta text-[11px] font-bold text-white">
                    {chips.length}
                  </span>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent
              side="start"
              className="flex w-[88vw] max-w-sm flex-col gap-0 p-0"
            >
              <SheetHeader className="border-b border-border">
                <SheetTitle>{t("filters")}</SheetTitle>
              </SheetHeader>
              <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-2">
                {panel}
              </div>
              <div className="border-t border-border bg-card p-3">
                <SheetClose asChild>
                  <Button type="button" className="w-full rounded-full">
                    {t("showResults", { count: total })}
                  </Button>
                </SheetClose>
              </div>
            </SheetContent>
          </Sheet>
          <label className="flex items-center gap-2 text-sm">
            <span className="sr-only">{t("sort")}</span>
            <select
              value={filters.sort}
              onChange={(e) =>
                applyFilters({ ...filters, sort: e.target.value as BrowseSort })
              }
              className="h-10 rounded-full border border-border bg-card px-4 text-sm font-semibold shadow-sm outline-none focus:border-magenta"
            >
              {BROWSE_SORTS.map((s) => (
                <option key={s} value={s}>
                  {t(SORT_KEY[s])}
                </option>
              ))}
            </select>
          </label>
        </div>

        {chips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.remove}
                className="group flex items-center gap-1.5 rounded-full bg-secondary py-1.5 ps-3 pe-2 text-xs font-semibold transition-colors hover:bg-accent"
              >
                {chip.label}
                <X
                  size={12}
                  aria-hidden="true"
                  className="text-muted-foreground group-hover:text-foreground"
                />
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                applyFilters({ ...emptyFilters(), sort: filters.sort })
              }
              className="rounded-full px-3 py-1.5 text-xs font-bold text-magenta hover:underline"
            >
              {t("clearAll")}
            </button>
          </div>
        )}

        {error === "filter" ? (
          <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl bg-surface-blush px-6 py-14 text-center">
            <p className="font-display text-2xl font-semibold">
              {t("errorTitle")}
            </p>
            <p className="text-muted-foreground">{t("errorBody")}</p>
            <Button
              type="button"
              className="mt-1 rounded-full"
              onClick={() => applyFilters({ ...filters })}
            >
              {tCommon("retry")}
            </Button>
          </div>
        ) : cards.length === 0 && !replacing ? (
          <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl bg-surface-blush px-6 py-14 text-center">
            <p className="font-display text-2xl font-semibold">{t("empty")}</p>
            <p className="text-muted-foreground">{t("emptyHint")}</p>
          </div>
        ) : (
          <div
            className={cn(
              "grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-3 sm:gap-4 xl:grid-cols-4",
              replacing && "pointer-events-none opacity-50",
            )}
            aria-busy={replacing}
          >
            {cards.map((card) => (
              <ProductCard key={card.product.id} data={card} />
            ))}
          </div>
        )}

        {error === "more" && (
          <p className="py-2 text-center text-sm text-muted-foreground">
            {t("errorBody")}
          </p>
        )}

        {error !== "filter" && products.length < total && (
          <div className="flex flex-col items-center gap-2 py-4">
            <Button
              type="button"
              size="lg"
              variant="secondary"
              className="rounded-full border border-border px-10 shadow-sm"
              disabled={appending || replacing}
              onClick={loadMore}
            >
              {appending ? t("loading") : t("loadMore")}
            </Button>
            <span className="price text-xs text-muted-foreground">
              {t("showing", { shown: products.length, total })}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function priceLabel(
  t: ReturnType<typeof useTranslations<"shop">>,
  min: number | null,
  max: number | null,
) {
  if (min != null && max != null)
    return `${formatPrice(min)} – ${formatPrice(max)}`;
  if (max != null) return t("presetUnder", { amount: formatPrice(max) });
  if (min != null) return t("presetOver", { amount: formatPrice(min) });
  return "";
}

function Chip({
  active,
  onClick,
  children,
  bold = false,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  bold?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "rounded-full px-3 py-1.5 text-xs transition-colors",
        bold ? "font-bold" : "font-medium",
        active
          ? "bg-magenta text-white shadow-sm"
          : "bg-secondary text-foreground hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}

function FilterPanel({
  filters,
  onChange,
  brands,
  categories,
  concerns,
}: {
  filters: BrowseFilters;
  onChange: (f: BrowseFilters) => void;
  brands: BrandFacetOption[];
  categories: CategoryFacet[];
  concerns: FacetOption[];
}) {
  const t = useTranslations("shop");
  // One state pair: typing resets the reveal, so a search never opens mid-list.
  const [brandQuery, setBrandQuery] = useState("");
  const [brandPage, setBrandPage] = useState(1);
  const [minText, setMinText] = useState(filters.minPrice?.toString() ?? "");
  const [maxText, setMaxText] = useState(filters.maxPrice?.toString() ?? "");

  const toggle = (key: "categories" | "brands" | "concerns", slug: string) => {
    const set = new Set(filters[key]);
    if (set.has(slug)) set.delete(slug);
    else set.add(slug);
    onChange({ ...filters, [key]: [...set] });
  };
  // The full list, ordered so it's browsable: your current picks, then the brands
  // the store carries in depth, then everything else alphabetically. 283 rows
  // starting at "ACM" would be a directory, not a filter — but capping the list and
  // telling people to search hid brands from anyone who doesn't know the name, so
  // the list is complete and just pages in as you scroll.
  const term = brandQuery.trim().toLowerCase();
  const ordered = term
    ? brands.filter(
        (b) =>
          b.label.toLowerCase().includes(term) ||
          b.nameEn.toLowerCase().includes(term),
      )
    : (() => {
        const seen = new Set<string>();
        const take = (list: BrandFacetOption[]) =>
          list.filter((b) => !seen.has(b.slug) && seen.add(b.slug));
        return [
          ...take(brands.filter((b) => filters.brands.includes(b.slug))),
          ...take(popularBrands(brands, FACET_BRAND_LIMIT)),
          ...take([...brands].sort((a, b) => a.nameEn.localeCompare(b.nameEn))),
        ];
      })();
  const visibleBrands = ordered.slice(0, brandPage * BRAND_PAGE_SIZE);
  const moreBrands = ordered.length - visibleBrands.length;

  function applyPrice(min: number | null, max: number | null) {
    setMinText(min?.toString() ?? "");
    setMaxText(max?.toString() ?? "");
    onChange({ ...filters, minPrice: min, maxPrice: max });
  }
  function applyPriceInputs() {
    const parse = (s: string) => {
      const n = Number(s);
      return s.trim() !== "" && Number.isFinite(n) && n >= 0
        ? Math.round(n)
        : null;
    };
    onChange({
      ...filters,
      minPrice: parse(minText),
      maxPrice: parse(maxText),
    });
  }
  const presetActive = (p: { min: number | null; max: number | null }) =>
    filters.minPrice === p.min && filters.maxPrice === p.max;

  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-pressed={filters.inStock}
        onClick={() => onChange({ ...filters, inStock: !filters.inStock })}
        className={cn(
          "mt-2 flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
          filters.inStock
            ? "bg-magenta text-white"
            : "bg-secondary hover:bg-accent",
        )}
      >
        {t("inStockOnly")}
        <span
          aria-hidden="true"
          className={cn(
            "flex h-5 w-9 items-center rounded-full px-0.5 transition-colors",
            filters.inStock ? "justify-end bg-white/30" : "bg-border",
          )}
        >
          <span className="size-4 rounded-full bg-card shadow" />
        </span>
      </button>

      <Accordion
        type="multiple"
        defaultValue={["category", "price"]}
        className="w-full"
      >
        <AccordionItem value="category">
          <AccordionTrigger className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase hover:no-underline">
            {t("filterCategory")}
          </AccordionTrigger>
          <AccordionContent className="flex flex-col gap-3">
            {categories.map((c) => (
              <div key={c.slug} className="flex flex-wrap gap-1.5">
                <Chip
                  bold
                  active={filters.categories.includes(c.slug)}
                  onClick={() => toggle("categories", c.slug)}
                >
                  {c.label}
                </Chip>
                {c.children.map((ch) => (
                  <Chip
                    key={ch.slug}
                    active={filters.categories.includes(ch.slug)}
                    onClick={() => toggle("categories", ch.slug)}
                  >
                    {ch.label}
                  </Chip>
                ))}
              </div>
            ))}
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="price">
          <AccordionTrigger className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase hover:no-underline">
            {t("filterPrice")}
          </AccordionTrigger>
          <AccordionContent className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              {PRICE_PRESETS.map((p) => (
                <Chip
                  key={`${p.min}-${p.max}`}
                  active={presetActive(p)}
                  onClick={() =>
                    presetActive(p)
                      ? applyPrice(null, null)
                      : applyPrice(p.min, p.max)
                  }
                >
                  {priceLabel(t, p.min, p.max)}
                </Chip>
              ))}
            </div>
            <div className="flex items-center gap-2" dir="ltr">
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                value={minText}
                onChange={(e) => setMinText(e.target.value)}
                onBlur={applyPriceInputs}
                onKeyDown={(e) =>
                  e.key === "Enter" && (e.preventDefault(), applyPriceInputs())
                }
                placeholder={t("priceMin")}
                aria-label={t("priceMin")}
                className="h-9 rounded-lg"
              />
              <span aria-hidden="true" className="text-muted-foreground">
                –
              </span>
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                value={maxText}
                onChange={(e) => setMaxText(e.target.value)}
                onBlur={applyPriceInputs}
                onKeyDown={(e) =>
                  e.key === "Enter" && (e.preventDefault(), applyPriceInputs())
                }
                placeholder={t("priceMax")}
                aria-label={t("priceMax")}
                className="h-9 rounded-lg"
              />
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="brand">
          <AccordionTrigger className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase hover:no-underline">
            {t("filterBrand")}
          </AccordionTrigger>
          <AccordionContent className="flex flex-col gap-2">
            <label className="relative block">
              <MagnifyingGlass
                size={14}
                aria-hidden="true"
                className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={brandQuery}
                onChange={(e) => {
                  setBrandQuery(e.target.value);
                  setBrandPage(1);
                }}
                placeholder={t("searchBrands")}
                aria-label={t("searchBrands")}
                className="h-9 rounded-lg ps-8"
              />
            </label>
            {visibleBrands.length === 0 ? (
              <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                {t("noBrandMatches")}
              </p>
            ) : (
              <ul
                className="scrollbar-thin flex max-h-72 flex-col overflow-y-auto overscroll-contain pe-1"
                onScroll={(e) => {
                  const el = e.currentTarget;
                  // Reveal the next page a little before the end so the list never
                  // visibly runs out under the thumb.
                  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 120) {
                    setBrandPage((p) => p + 1);
                  }
                }}
              >
                {visibleBrands.map((b) => {
                  const active = filters.brands.includes(b.slug);
                  return (
                    <li key={b.slug}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggle("brands", b.slug)}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-start text-sm transition-colors",
                          active
                            ? "bg-secondary font-semibold"
                            : "hover:bg-secondary/60",
                        )}
                      >
                        {resolveBrandLogoUrl(b.slug, b.logoPath) ? (
                          <span
                            aria-hidden="true"
                            className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white"
                          >
                            <BrandLogo
                              slug={b.slug}
                              nameEn={b.nameEn}
                              nameAr={b.label}
                              logoPath={b.logoPath}
                              className="relative block size-6"
                            />
                          </span>
                        ) : (
                          <span
                            aria-hidden="true"
                            className={cn(
                              "flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                              active
                                ? "bg-magenta text-white"
                                : "bg-surface-blush text-magenta",
                            )}
                          >
                            {b.label.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <span dir="ltr" className="min-w-0 flex-1 truncate">
                          {b.label}
                        </span>
                        <span className="price shrink-0 text-[11px] text-muted-foreground">
                          {b.productCount}
                        </span>
                        {active && (
                          <Check
                            size={14}
                            aria-hidden="true"
                            className="shrink-0 text-magenta"
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {moreBrands > 0 && (
              <p
                className="px-2 text-[11px] text-muted-foreground"
                aria-live="polite"
              >
                {t("moreBrands", { count: moreBrands })}
              </p>
            )}
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="concern" className="border-b-0">
          <AccordionTrigger className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase hover:no-underline">
            {t("filterConcern")}
          </AccordionTrigger>
          <AccordionContent>
            <div className="flex flex-wrap gap-1.5">
              {concerns.map((c) => (
                <Chip
                  key={c.slug}
                  active={filters.concerns.includes(c.slug)}
                  onClick={() => toggle("concerns", c.slug)}
                >
                  {c.label}
                </Chip>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
