import { ChatCircleDots, WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

/**
 * Always-present way into the free consultation (BRIEF §9, owner request).
 *
 * Deliberately not a hover-to-reveal bubble: the label is visible from ≥sm, and on
 * phones it collapses to a circle that sits **above** the bottom nav rather than on
 * top of it — the nav's Consultation tab opens the request form, this opens a live
 * WhatsApp chat, so the two are different actions rather than a duplicate.
 *
 * z-30 keeps it under the header, the bottom nav and every sheet/drawer (z-40+), so
 * it can never trap a dialog's close button.
 */
export async function FloatingConsultation({
  whatsappHref,
}: {
  whatsappHref: string | null;
}) {
  const t = await getTranslations("consultation");

  const className =
    "group pointer-events-auto flex h-14 items-center gap-2.5 rounded-full bg-plum px-4 text-card shadow-lg md:h-12 " +
    "transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0 " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-magenta sm:px-5";

  const label = (
    <span className="hidden text-sm font-semibold whitespace-nowrap sm:inline">
      {t("floatingCta")}
    </span>
  );

  return (
    <div
      className="pointer-events-none fixed end-4 z-30 bottom-[calc(64px+env(safe-area-inset-bottom)+1rem)] md:bottom-6"
      // The label is inside the link, so the wrapper adds nothing to announce.
      aria-hidden={false}
    >
      {whatsappHref ? (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("floatingAria")}
          className={className}
        >
          <span className="relative flex size-7 items-center justify-center">
            {/* One-shot halo on arrival — draws the eye without a looping pulse,
                which would be a motion barrier on every page. */}
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-card/25 motion-safe:animate-ping motion-safe:[animation-iteration-count:3]"
            />
            <WhatsappLogo
              size={26}
              weight="fill"
              aria-hidden="true"
              className="relative"
            />
          </span>
          {label}
        </a>
      ) : (
        <Link
          href="/consultation"
          aria-label={t("floatingAria")}
          className={className}
        >
          <ChatCircleDots size={26} weight="fill" aria-hidden="true" />
          {label}
        </Link>
      )}
    </div>
  );
}
