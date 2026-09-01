"use client";

import { FunnelSimple, MagnifyingGlass } from "@phosphor-icons/react";
import { useMemo, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { browsePage } from "../api/browse-client";
import {
  BROWSE_SORTS,
  browseParamsToQuery,
  emptyFilters,
  type BrowseFilters,
  type BrowseSort,
} from "../browse-shared";
import { toCardData } from "../card-data";
import type { Product, Promotion } from "../types";
import { ProductCard } from "./product-card";

export interface FacetOption {
  slug: string;
  label: string;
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
  brands: FacetOption[];
  categories: CategoryFacet[];
  concerns: FacetOption[];
}) {
  const t = useTranslations("shop");
  const [filters, setFilters] = useState(initialFilters);
  const [products, setProducts] = useState(initialProducts);
  const [total, setTotal] = useState(initialTotal);
  const [appending, startAppend] = useTransition();
  const [replacing, startReplace] = useTransition();
  const requestSeq = useRef(0);

  function applyFilters(next: BrowseFilters) {
    setFilters(next);
    const seq = ++requestSeq.current;
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${browseParamsToQuery(next)}`,
    );
    startReplace(async () => {
      try {
        const page = await browsePage(next, 0);
        if (seq !== requestSeq.current) return; // stale response — a newer filter change won
        setProducts(page.products);
        setTotal(page.total);
      } catch {
        /* keep the current list; the next interaction retries */
      }
    });
  }

  function loadMore() {
    const seq = requestSeq.current;
    startAppend(async () => {
      try {
        const page = await browsePage(filters, products.length);
        if (seq !== requestSeq.current) return;
        setProducts((prev) => [...prev, ...page.products]);
        setTotal(page.total);
      } catch {
        /* button stays; tapping again retries */
      }
    });
  }

  const cards = useMemo(
    () =>
      products.map((p) => toCardData(p, promotions)).filter((c) => c !== null),
    [products, promotions],
  );
  const activeCount =
    filters.categories.length +
    filters.brands.length +
    filters.concerns.length +
    (filters.minPrice != null || filters.maxPrice != null ? 1 : 0) +
    (filters.inStock ? 1 : 0);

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
    <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-2xl bg-card p-4 shadow-sm">
          {panel}
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <p
            className="price me-auto text-sm text-muted-foreground"
            aria-live="polite"
          >
            {t("results", { count: total })}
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
                {activeCount > 0 && (
                  <span className="price flex size-5 items-center justify-center rounded-full bg-magenta text-[11px] font-bold text-white">
                    {activeCount}
                  </span>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent
              side="start"
              className="w-[86vw] max-w-sm overflow-y-auto"
            >
              <SheetHeader>
                <SheetTitle>{t("filters")}</SheetTitle>
              </SheetHeader>
              <div className="px-4 pb-8">{panel}</div>
            </SheetContent>
          </Sheet>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">{t("sort")}</span>
            <select
              value={filters.sort}
              onChange={(e) =>
                applyFilters({ ...filters, sort: e.target.value as BrowseSort })
              }
              className="h-9 rounded-full border border-input bg-card px-3 text-sm font-medium outline-none focus:border-magenta"
            >
              {BROWSE_SORTS.map((s) => (
                <option key={s} value={s}>
                  {t(SORT_KEY[s])}
                </option>
              ))}
            </select>
          </label>
          {activeCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-full text-magenta"
              onClick={() =>
                applyFilters({ ...emptyFilters(), sort: filters.sort })
              }
            >
              {t("clearAll")}
            </Button>
          )}
        </div>

        {cards.length === 0 && !replacing ? (
          <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl bg-surface-blush px-6 py-14 text-center">
            <p className="font-display text-2xl font-semibold">{t("empty")}</p>
            <p className="text-muted-foreground">{t("emptyHint")}</p>
          </div>
        ) : (
          <div
            className={`grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4 ${replacing ? "pointer-events-none opacity-50" : ""}`}
            aria-busy={replacing}
          >
            {cards.map((card) => (
              <ProductCard key={card.product.id} data={card} />
            ))}
          </div>
        )}

        {products.length < total && (
          <div className="flex flex-col items-center gap-1 py-2">
            <Button
              type="button"
              variant="secondary"
              className="rounded-full px-8"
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

function FilterPanel({
  filters,
  onChange,
  brands,
  categories,
  concerns,
}: {
  filters: BrowseFilters;
  onChange: (f: BrowseFilters) => void;
  brands: FacetOption[];
  categories: CategoryFacet[];
  concerns: FacetOption[];
}) {
  const t = useTranslations("shop");
  const [brandQuery, setBrandQuery] = useState("");
  const [minText, setMinText] = useState(filters.minPrice?.toString() ?? "");
  const [maxText, setMaxText] = useState(filters.maxPrice?.toString() ?? "");

  const toggle = (key: "categories" | "brands" | "concerns", slug: string) => {
    const set = new Set(filters[key]);
    if (set.has(slug)) set.delete(slug);
    else set.add(slug);
    onChange({ ...filters, [key]: [...set] });
  };
  const visibleBrands = brandQuery.trim()
    ? brands.filter((b) =>
        b.label.toLowerCase().includes(brandQuery.trim().toLowerCase()),
      )
    : brands;

  function applyPrice() {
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

  return (
    <div className="flex flex-col gap-5 text-sm">
      <fieldset>
        <legend className="mb-2 font-semibold">{t("filterCategory")}</legend>
        <ul className="flex flex-col gap-1.5">
          {categories.map((c) => (
            <li key={c.slug}>
              <label className="flex items-center gap-2 font-medium">
                <Checkbox
                  checked={filters.categories.includes(c.slug)}
                  onCheckedChange={() => toggle("categories", c.slug)}
                />
                {c.label}
              </label>
              {c.children.length > 0 && (
                <ul className="mt-1.5 ms-6 flex flex-col gap-1.5">
                  {c.children.map((ch) => (
                    <li key={ch.slug}>
                      <label className="flex items-center gap-2 text-muted-foreground">
                        <Checkbox
                          checked={filters.categories.includes(ch.slug)}
                          onCheckedChange={() => toggle("categories", ch.slug)}
                        />
                        {ch.label}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-semibold">{t("filterBrand")}</legend>
        <label className="relative mb-2 block">
          <MagnifyingGlass
            size={14}
            aria-hidden="true"
            className="absolute start-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={brandQuery}
            onChange={(e) => setBrandQuery(e.target.value)}
            placeholder={t("searchBrands")}
            aria-label={t("searchBrands")}
            className="h-8 ps-8 text-xs"
          />
        </label>
        <ul className="flex max-h-52 flex-col gap-1.5 overflow-y-auto pe-1">
          {visibleBrands.map((b) => (
            <li key={b.slug}>
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={filters.brands.includes(b.slug)}
                  onCheckedChange={() => toggle("brands", b.slug)}
                />
                <span dir="ltr" className="truncate">
                  {b.label}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-semibold">{t("filterPrice")}</legend>
        <div className="flex items-center gap-2" dir="ltr">
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            value={minText}
            onChange={(e) => setMinText(e.target.value)}
            onBlur={applyPrice}
            onKeyDown={(e) =>
              e.key === "Enter" && (e.preventDefault(), applyPrice())
            }
            placeholder={t("priceMin")}
            aria-label={t("priceMin")}
            className="h-9"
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
            onBlur={applyPrice}
            onKeyDown={(e) =>
              e.key === "Enter" && (e.preventDefault(), applyPrice())
            }
            placeholder={t("priceMax")}
            aria-label={t("priceMax")}
            className="h-9"
          />
        </div>
      </fieldset>

      <label className="flex items-center gap-2 font-medium">
        <Checkbox
          checked={filters.inStock}
          onCheckedChange={(on) =>
            onChange({ ...filters, inStock: on === true })
          }
        />
        {t("inStockOnly")}
      </label>

      <fieldset>
        <legend className="mb-2 font-semibold">{t("filterConcern")}</legend>
        <ul className="flex flex-col gap-1.5">
          {concerns.map((c) => (
            <li key={c.slug}>
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={filters.concerns.includes(c.slug)}
                  onCheckedChange={() => toggle("concerns", c.slug)}
                />
                {c.label}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
    </div>
  );
}
