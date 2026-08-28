import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("errors");
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="font-display text-4xl font-semibold">{t("notFound")}</h1>
      <p className="text-muted-foreground">{t("notFoundHint")}</p>
      <Link
        href="/"
        className="mt-3 rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground hover:bg-primary-pressed"
      >
        {t("goHome")}
      </Link>
    </div>
  );
}
