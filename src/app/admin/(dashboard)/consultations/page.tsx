import { getTranslations } from "next-intl/server";
import { listConsultations } from "@/features/admin/site/api/site-admin";
import { ConsultationsInbox } from "@/features/admin/site/components/consultations-inbox";

export default async function AdminConsultationsPage() {
  const t = await getTranslations("admin.consultations");
  const requests = await listConsultations();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <ConsultationsInbox requests={requests} />
    </div>
  );
}
