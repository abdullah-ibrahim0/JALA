"use client";

import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { groupBrandsByInitial, popularBrands } from "../brand-picks";
import type { Brand } from "../types";
import { BrandLogo } from "./brand-logo";

interface DirectoryBrand extends Brand {
  /** Pre-localized on the server so this component stays locale-agnostic. */
  label: string;
}

/**
 * The full brand directory — 256 logos need a way in, not just a wall.
 *
 * Search filters as you type; the A–Z rail jumps to a letter; the lead row surfaces
 * the brands the store actually carries in depth so the page opens with something
 * recognisable instead of whatever happens to start with "A".
 */
export function BrandDirectory({ brands }: { brands: DirectoryBrand[] }) {
  const t = useTranslations("brandsPage");
  const [query, setQuery] = useState("");

  const term = query.trim().toLowerCase();
  const matches = useMemo(
    () =>
      term
        ? brands.filter(
            (b) =>
              b.nameEn.toLowerCase().includes(term) ||
              b.label.toLowerCase().includes(term),
          )
        : brands,
    [brands, term],
  );
  const groups = useMemo(() => groupBrandsByInitial(matches), [matches]);
  const lead = useMemo(() => popularBrands(brands), [brands]);
  const available = useMemo(
    () => new Set(groups.map((g) => g.initial)),
    [groups],
  );

  const alphabet = [
    ...Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)),
    "#",
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block w-full sm:max-w-sm">
          <MagnifyingGlass
            size={16}
            aria-hidden="true"
            className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="h-11 rounded-full bg-card ps-9 pe-9 shadow-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("clearSearch")}
              className="absolute end-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </label>
        <p className="price shrink-0 text-sm text-muted-foreground" aria-live="polite">
          {t("count", { count: matches.length })}
        </p>
      </div>

      {!term && lead.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-bold tracking-wider text-muted-foreground uppercase">
            {t("popular")}
          </h2>
          <div className="flex flex-wrap gap-2">
            {lead.map((brand) => (
              <Link
                key={brand.id}
                href={`/b/${brand.slug}`}
                className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold shadow-sm transition-colors hover:border-magenta hover:text-magenta focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span dir="ltr">{brand.nameEn}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* A–Z rail: an anchor jump, so it works with JS idle and keyboard alike. */}
      <nav
        aria-label={t("jumpTo")}
        className="scrollbar-thin sticky top-16 z-10 -mx-4 flex gap-0.5 overflow-x-auto bg-background/95 px-4 py-2 backdrop-blur-sm sm:mx-0 sm:rounded-full sm:px-3"
      >
        {alphabet.map((letter) => {
          const enabled = available.has(letter);
          return enabled ? (
            <a
              key={letter}
              href={`#brand-letter-${letter === "#" ? "other" : letter}`}
              className="flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-foreground transition-colors hover:bg-magenta hover:text-white focus-visible:outline-2 focus-visible:outline-ring"
            >
              {letter}
            </a>
          ) : (
            <span
              key={letter}
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-medium text-muted-foreground/40"
            >
              {letter}
            </span>
          );
        })}
      </nav>

      {groups.length === 0 ? (
        <p className="rounded-2xl bg-surface-blush px-6 py-14 text-center text-muted-foreground">
          {t("noMatches", { query: query.trim() })}
        </p>
      ) : (
        groups.map((group) => (
          <section
            key={group.initial}
            id={`brand-letter-${group.initial === "#" ? "other" : group.initial}`}
            className="scroll-mt-32"
          >
            <h2 className="mb-3 flex items-center gap-3">
              <span className="font-display text-xl font-bold text-magenta">
                {group.initial}
              </span>
              <span aria-hidden="true" className="h-px flex-1 bg-border" />
            </h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {group.brands.map((brand) => (
                <li key={brand.id}>
                  <Link
                    href={`/b/${brand.slug}`}
                    className={cn(
                      "flex h-28 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-card p-3",
                      "transition-all hover:-translate-y-0.5 hover:border-magenta hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring",
                    )}
                  >
                    <BrandLogo
                      slug={brand.slug}
                      nameEn={brand.nameEn}
                      nameAr={brand.label}
                      logoPath={brand.logoPath}
                      className="relative block h-10 w-full"
                    />
                    <span className="price text-[11px] text-muted-foreground">
                      {t("productCount", { count: brand.productCount })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
