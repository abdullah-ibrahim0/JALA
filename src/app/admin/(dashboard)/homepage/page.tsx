import { getTranslations } from "next-intl/server";
import { getAdminSettings } from "@/features/admin/site/api/site-admin";
import { HomepageEditor } from "@/features/admin/site/components/homepage-editor";

export default async function AdminHomepagePage() {
  const t = await getTranslations("admin.homepage");
  const settings = await getAdminSettings();
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <HomepageEditor settings={settings} />
    </div>
  );
}
