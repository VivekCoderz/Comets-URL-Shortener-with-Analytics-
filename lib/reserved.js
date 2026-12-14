// The reserved-word list lives in reserved.mjs (plain ES module), so
// next.config.mjs can import it too (lib/customHostRedirects.mjs).
export { isReserved, RESERVED_WORDS } from "./reserved.mjs";
