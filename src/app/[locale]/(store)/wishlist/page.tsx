import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { WishlistView } from "@/features/cart/components/wishlist-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("wishlist");
  return { title: t("title") };
}

export default async function WishlistPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <WishlistView />;
}
