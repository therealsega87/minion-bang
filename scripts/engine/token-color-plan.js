// The dynamic rings that still have the colour an older version gave them. saved: { value } with their own colour.
export function ringsToRestore(tokens) {
  if (!Array.isArray(tokens)) throw new Error("ringsToRestore: tokens must be an array");
  return tokens.filter(({ saved }) => saved !== undefined && saved !== null).map(({ id, saved }) => ({ id, value: saved.value ?? null }));
}
