import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { loadSettings } from "@/features/catalog/api/load-settings";
import { ConsultationForm } from "@/features/consultation/components/consultation-form";
import { whatsappLink } from "@/shared/lib/phone";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("consultation");
  return { title: t("title") };
}

export default async function ConsultationPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const settings = await loadSettings();
  const whatsappHref = settings.whatsappNumber
    ? whatsappLink(settings.whatsappNumber, t("consultation.sticky"))
    : null;

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <h1 className="font-display text-3xl font-semibold">
        {t("consultation.title")}
      </h1>
      <p className="mt-2 mb-6 text-muted-foreground">
        {t("consultation.subtitle")}
      </p>
      {whatsappHref && (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="mb-6 block rounded-xl bg-primary px-5 py-3.5 text-center font-semibold text-primary-foreground transition-colors hover:bg-primary-pressed"
        >
          {t("home.consultationCta")}
        </a>
      )}
      <ConsultationForm />
    </div>
  );
}
