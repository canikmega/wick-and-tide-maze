// Seeded randomness only: the same seed always builds the same maze, so a
// run can be replayed, checked and screenshotted exactly. No Math.random
// anywhere in the game; the seed comes from the campaign, never the clock.

/** Mulberry32: small, fast, deterministic. Seed is a 32-bit unsigned int. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One seed per maze, mixed from the campaign seed, district and index. */
export function mazeSeed(campaignSeed, district, index) {
  let h = (campaignSeed ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (district + 1), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (index + 1), 0xc2b2ae35) >>> 0;
  h ^= h >>> 15;
  return h >>> 0;
}

/** Fisher-Yates shuffle driven by the seeded generator. */
export function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}
