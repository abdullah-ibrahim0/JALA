import { setRequestLocale } from "next-intl/server";
import { SearchView } from "@/features/search/components/search-view";

export default async function SearchPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <SearchView />;
}
