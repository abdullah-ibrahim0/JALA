import { getTranslations } from "next-intl/server";
import {
  getTargetOptions,
  listPreviewSamples,
  listPromotions,
} from "@/features/admin/site/api/site-admin";
import { OffersManager } from "@/features/admin/site/components/offers-manager";

export default async function AdminOffersPage() {
  const t = await getTranslations("admin.offers");
  const [promotions, targets, samples] = await Promise.all([
    listPromotions(),
    getTargetOptions(),
    listPreviewSamples(),
  ]);
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <OffersManager
        promotions={promotions}
        targets={targets}
        samples={samples}
      />
    </div>
  );
}
