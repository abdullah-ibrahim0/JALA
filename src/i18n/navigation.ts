import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

/**
 * Locale-aware navigation primitives. Components import Link/useRouter from here,
 * never from next/link or next/navigation directly — this is what keeps the language
 * switcher on the current page (BRIEF §13.1).
 */
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
