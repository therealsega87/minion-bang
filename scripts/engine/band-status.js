// How many members of a band are still standing, for the combat tracker. Pure functions.

export const MAX_DOTS = 10;

export function bandStatus(members) {
  if (!Array.isArray(members)) throw new Error("bandStatus: members must be an array");
  const standing = members.filter(member => member.standing).length;
  return {
    standing,
    total: members.length,
    // The ones still up first: the row reads like a bar that empties.
    dots: members.length <= MAX_DOTS ? members.map((_, index) => index < standing) : null
  };
}
