export const XP_PER_LEVEL = 100;

// Player level calculated from total XP.
// 0–99 XP → Level 1, 100–199 XP → Level 2, etc.
 
export function calculateLevel(totalXP: number): number {
  if (!Number.isFinite(totalXP) || totalXP < 0) {
    throw new Error('XP musi być nieujemną liczbą.');
  }
  return Math.floor(totalXP / XP_PER_LEVEL) + 1;
}
