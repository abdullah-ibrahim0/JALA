import { notFound } from "next/navigation";

/**
 * Catch-all inside the store group so an unknown URL renders the branded, localized
 * 404 WITH the header, nav and footer, instead of falling through to Next's built-in
 * black-and-white "404: This page could not be found" — which is English-only and
 * gives a lost shopper nowhere to go.
 *
 * Real routes still win: Next matches static and dynamic segments before a catch-all.
 */
export default function CatchAllNotFound() {
  notFound();
}
