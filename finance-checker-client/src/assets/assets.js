/**
 * Resolves an asset path that is only known at runtime.
 *
 * webpack allowed building an asset path at runtime and requiring it; that
 * trick does not exist in ESM, so every candidate is collected eagerly here
 * and looked up by key.
 * Keys are relative to this file, e.g. `avatars/data-s.svg`.
 */
const images = import.meta.glob(["./**/*.svg", "./**/*.png"], {
  eager: true,
  import: "default",
});

export function asset(relativePath) {
  if (!relativePath) return undefined;
  return images["./" + relativePath.replace(/^\.?\//, "")];
}

export default asset;
