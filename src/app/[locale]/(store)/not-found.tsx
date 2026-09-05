import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

/**
 * Storefront 404. Sits inside the (store) group so it keeps the header, search and
 * footer — a wrong link should drop someone back into the shop, not into a dead end.
 */
export default async function StoreNotFound() {
  const t = await getTranslations("errors");
  const tNav = await getTranslations("nav");

  return (
    <div className="mx-auto flex min-h-[55dvh] max-w-lg flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <span
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-full bg-surface-blush text-magenta"
      >
        <MagnifyingGlass size={30} weight="duotone" />
      </span>
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">
        {t("notFound")}
      </h1>
      <p className="text-muted-foreground">{t("notFoundHint")}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <Link
          href="/shop"
          className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary-pressed"
        >
          {tNav("shop")}
        </Link>
        <Link
          href="/"
          className="rounded-full border border-border bg-card px-6 py-3 font-semibold transition-colors hover:border-magenta"
        >
          {t("goHome")}
        </Link>
      </div>
    </div>
  );
}
