/**
 * Postgres SQLSTATE codes that PostgREST forwards on `error.code`.
 *
 * Used to degrade gracefully around columns that arrive with a migration the owner
 * runs by hand: the app selects the new column, and falls back to the old shape when
 * the migration hasn't been applied yet instead of failing the whole page.
 */
export const UNDEFINED_COLUMN = "42703";
