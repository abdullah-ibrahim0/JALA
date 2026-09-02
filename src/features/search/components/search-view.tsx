"use client";

import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { publicImageUrlClient } from "@/features/catalog/api/images";
import { BrandLogo } from "@/features/catalog/components/brand-logo";
import { isUnbrandedBrandName } from "@/features/catalog/house-brand";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatPrice } from "@/shared/lib/format";
import { pickLocalized } from "@/shared/lib/localized";
import { ProductImage } from "@/shared/ui/storefront/product-image";
import { searchCatalog, type SearchResults } from "../api/search";

const RECENT_KEY = "jala-recent-searches";
const POPULAR_BRANDS = ["cosrx", "anua", "beauty-of-joseon", "medicube"];

function readRecent(): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
  } catch {
    return [];
  }
}

/**
 * Full-screen search (BRIEF §8.6): keyboard up, focus in the field, debounced
 * suggestions grouped brands → products → categories, recent searches, and an
 * empty state that suggests popular brands instead of shrugging.
 */
export function SearchView() {
  const t = useTranslations("search");
  const tCommon = useTranslations("common");
  const locale = useLocale() as Locale;
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [searching, setSearching] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    inputRef.current?.focus();
    // Async on purpose: recents come from localStorage, an external system —
    // loading them in a scheduled callback keeps hydration output stable.
    const handle = setTimeout(() => setRecent(readRecent()), 0);
    return () => clearTimeout(handle);
  }, []);

  // Event-driven debounce: everything happens from the change event, not an effect.
  function runSearch(raw: string) {
    setQuery(raw);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = raw.trim();
    if (q.length < 2) {
      setResults(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const r = await searchCatalog(q);
        setResults(r);
        try {
          const next = [q, ...readRecent().filter((x) => x !== q)].slice(0, 6);
          window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
          setRecent(next);
        } catch {
          // storage unavailable — recents just don't persist
        }
      } catch {
        setResults(null);
      } finally {
        setSearching(false);
      }
    }, 300);
  }

  const empty =
    !searching &&
    results !== null &&
    results.brands.length === 0 &&
    results.products.length === 0 &&
    results.categories.length === 0;

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <div className="relative">
        <MagnifyingGlass
          size={20}
          aria-hidden="true"
          className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => runSearch(e.target.value)}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          className="h-12 w-full rounded-full border border-input bg-card ps-10 pe-10 text-base outline-none transition-colors focus:border-magenta focus:ring-2 focus:ring-ring/30 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
        />
        {query && (
          <button
            type="button"
            aria-label={t("clearRecent")}
            onClick={() => runSearch("")}
            className="absolute end-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-muted-foreground hover:text-foreground"
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Recent searches */}
      {!results && recent.length > 0 && (
        <section className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground">
              {t("recent")}
            </h2>
            <button
              type="button"
              className="text-sm text-magenta"
              onClick={() => {
                try {
                  window.localStorage.removeItem(RECENT_KEY);
                } catch {
                  // ignore
                }
                setRecent([]);
              }}
            >
              {t("clearRecent")}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {recent.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => runSearch(r)}
                className="min-h-9 rounded-full border border-border px-3 text-sm hover:border-magenta hover:text-magenta"
              >
                {r}
              </button>
            ))}
          </div>
        </section>
      )}

      {searching && (
        <p role="status" className="mt-6 text-sm text-muted-foreground">
          {tCommon("loading")}
        </p>
      )}

      {empty && (
        <section className="mt-8 text-center">
          <p className="font-medium">{t("noResults", { query })}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("noResultsHint")}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {POPULAR_BRANDS.map((slug) => (
              <Link
                key={slug}
                href={`/b/${slug}`}
                className="rounded-full border border-border px-4 py-2 text-sm font-medium hover:border-magenta hover:text-magenta"
              >
                {slug.replaceAll("-", " ")}
              </Link>
            ))}
          </div>
        </section>
      )}

      {results && !empty && (
        <div className="mt-6 flex flex-col gap-6">
          {results.brands.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-muted-foreground">
                {t("brands")}
              </h2>
              <div className="flex flex-wrap gap-2">
                {results.brands.map((b) => (
                  <Link
                    key={b.id}
                    href={`/b/${b.slug}`}
                    className="flex h-14 w-28 items-center justify-center rounded-xl border border-border bg-card p-2 hover:shadow-md"
                  >
                    <BrandLogo
                      slug={b.slug}
                      nameEn={b.name_en}
                      nameAr={pickLocalized(locale, b.name_en, b.name_ar)}
                      logoPath={b.logo_path}
                    />
                  </Link>
                ))}
              </div>
            </section>
          )}
          {results.products.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-muted-foreground">
                {t("products")}
              </h2>
              <ul className="divide-y divide-border rounded-xl border border-border px-3">
                {results.products.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/p/${p.slug}`}
                      className="flex items-center gap-3 py-2.5 hover:text-magenta"
                    >
                      <div className="w-12 shrink-0">
                        <ProductImage
                          src={
                            p.image_path
                              ? publicImageUrlClient(
                                  "product-images",
                                  p.image_path,
                                )
                              : null
                          }
                          alt={pickLocalized(locale, p.name_en, p.name_ar)}
                          sizes="48px"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-medium">
                          {pickLocalized(locale, p.name_en, p.name_ar)}
                        </p>
                        {!isUnbrandedBrandName(p.brand_name) && (
                          <p className="text-xs text-muted-foreground">
                            {p.brand_name}
                          </p>
                        )}
                      </div>
                      {p.price_from != null && (
                        <span className="price text-sm font-semibold">
                          {formatPrice(p.price_from)}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {results.categories.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-muted-foreground">
                {t("categories")}
              </h2>
              <div className="flex flex-wrap gap-2">
                {results.categories.map((c) => (
                  <Link
                    key={c.id}
                    href={`/c/${c.slug}`}
                    className="rounded-full border border-border px-4 py-2 text-sm font-medium hover:border-magenta hover:text-magenta"
                  >
                    {pickLocalized(locale, c.name_en, c.name_ar)}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
