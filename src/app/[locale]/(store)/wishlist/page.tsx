import { setRequestLocale } from "next-intl/server";
import { WishlistView } from "@/features/cart/components/wishlist-view";

export default async function WishlistPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <WishlistView />;
}
