import { getTranslations } from "next-intl/server";
import { getAdminSettings } from "@/features/admin/site/api/site-admin";
import { SettingsForm } from "@/features/admin/site/components/settings-form";

export default async function AdminSettingsPage() {
  const t = await getTranslations("admin.settings");
  const s = await getAdminSettings();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <SettingsForm
        initial={{
          storeNameEn: s.storeNameEn,
          storeNameAr: s.storeNameAr,
          whatsappNumber: s.whatsappNumber,
          consultationPhone: s.consultationPhone,
          instapayHandle: s.instapayHandle,
          walletNumbers: s.walletNumbers,
          freeShippingThresholdEgp: s.freeShippingThresholdEgp,
          codFeeEgp: s.codFeeEgp,
          announcementEn: s.announcementEn,
          announcementAr: s.announcementAr,
        }}
      />
    </div>
  );
}
