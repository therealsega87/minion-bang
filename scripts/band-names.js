export function defaultBandName(typeName) {
  return game.i18n.format("MINIONBANG.Bands.DefaultName", { name: typeName });
}

// The name to show next to the number: "Goblin" for "Goblin band 2". A name chosen by the GM stays as it is, without
// the number at its end, which is already in the coloured disc.
export function bandTitle(name, typeName) {
  const text = String(name ?? "").trim();
  const bare = text.replace(/\s+\d{1,2}$/, "");
  if (typeName && (bare === typeName || bare === defaultBandName(typeName))) return typeName;
  return bare || text;
}
