import type { Category } from "./types";

/**
 * Category IA helpers.
 *
 * After the 3,500-product import the catalog is 5 departments with ~28 children.
 * Everything customer-facing navigates by **department**; children belong inside a
 * department page, the header mega-menu, or the shop's filter facet — never on the
 * homepage grid, which was rendering all 24 of them.
 *
 * Products hang off the children, so a department's own `productCount` is often 0
 * (Hair, Body and Fragrance all are). Any count shown for a department has to be
 * the roll-up, or the department looks empty and gets filtered away.
 *
 * Pure and dependency-free — safe from server and client components alike.
 */

export interface CategoryNode {
  category: Category;
  children: Category[];
  /** This category's products plus every child's. */
  totalCount: number;
}

/** Beyond this the homepage grid stops being a shortcut and becomes a list. */
export const HOMEPAGE_CATEGORY_LIMIT = 8;

/** Top-level categories in `sort_order`, each with its children and roll-up count. */
export function buildCategoryTree(categories: Category[]): CategoryNode[] {
  return categories
    .filter((c) => c.parentId === null)
    .map((category) => {
      const children = categories.filter((c) => c.parentId === category.id);
      return {
        category,
        children,
        totalCount:
          category.productCount +
          children.reduce((sum, c) => sum + c.productCount, 0),
      };
    });
}

/**
 * The departments the homepage grid shows. The owner ticks "show on homepage" per
 * category in Admin → Categories; until anything is ticked every stocked department
 * shows, so the grid is never empty on a fresh database.
 */
export function homepageCategories(
  tree: CategoryNode[],
  limit = HOMEPAGE_CATEGORY_LIMIT,
): CategoryNode[] {
  const stocked = tree.filter((n) => n.totalCount > 0);
  const picked = stocked.filter((n) => n.category.showOnHomepage);
  return (picked.length > 0 ? picked : stocked).slice(0, limit);
}

/** Departments for the header — same set, minus the homepage-only opt-out. */
export function navigationCategories(tree: CategoryNode[]): CategoryNode[] {
  return tree.filter((n) => n.totalCount > 0);
}
