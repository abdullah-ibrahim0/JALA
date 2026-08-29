import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

/** Storefront footer (BRIEF §8.2 #12). Server component. */
export async function Footer({
  whatsappHref,
  phoneDisplay,
}: {
  whatsappHref: string | null;
  phoneDisplay: string | null;
}) {
  const t = await getTranslations();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 bg-plum text-background">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 md:grid-cols-4">
        <div className="sm:col-span-2 md:col-span-1">
          <p className="font-display text-2xl font-semibold text-blush">
            {t("common.brand")}
          </p>
          <p className="mt-2 max-w-xs text-sm text-background/75">
            {t("footer.tagline")}
          </p>
        </div>
        <nav aria-label={t("footer.shop")} className="text-sm">
          <p className="mb-3 font-semibold">{t("footer.shop")}</p>
          <ul className="space-y-2 text-background/75">
            <li>
              <Link href="/shop" className="transition-colors hover:text-blush">
                {t("nav.shop")}
              </Link>
            </li>
            <li>
              <Link
                href="/brands"
                className="transition-colors hover:text-blush"
              >
                {t("nav.brands")}
              </Link>
            </li>
            <li>
              <Link
                href="/offers"
                className="transition-colors hover:text-blush"
              >
                {t("nav.offers")}
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label={t("footer.help")} className="text-sm">
          <p className="mb-3 font-semibold">{t("footer.help")}</p>
          <ul className="space-y-2 text-background/75">
            <li>
              <Link
                href="/consultation"
                className="transition-colors hover:text-blush"
              >
                {t("nav.consultation")}
              </Link>
            </li>
          </ul>
        </nav>
        <div className="text-sm">
          <p className="mb-3 font-semibold">{t("footer.contact")}</p>
          {whatsappHref && phoneDisplay && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-background/75 transition-colors hover:text-blush"
            >
              <span data-ltr-run>{phoneDisplay}</span>
            </a>
          )}
        </div>
      </div>
      <div className="border-t border-background/10 py-4">
        <p className="mx-auto max-w-6xl px-4 text-xs text-background/60">
          {t("footer.rights", { year })}
        </p>
      </div>
    </footer>
  );
}
