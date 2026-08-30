import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "@/features/admin/auth/components/login-form";
import { Wordmark } from "@/shared/ui/storefront/wordmark";

export default async function AdminLoginPage() {
  const t = await getTranslations("admin.login");

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-3xl bg-card p-8 shadow-lg">
        <div className="mb-6 flex flex-col items-start gap-2">
          <Wordmark size="lg" animate={false} />
          <h1 className="text-xl font-bold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
