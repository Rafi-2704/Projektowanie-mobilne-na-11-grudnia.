/** Distance (m) at which a quest's details are revealed and it can be discovered. */
export const REVEAL_RADIUS_METERS = 25;

/** Label shown instead of the name of a POI hidden by the fog of war. */
export const HIDDEN_POI_NAME = 'Nieodkryte miejsce';

/**
 * Fog of war: a POI is revealed once discovered, or while the player is
 * within REVEAL_RADIUS_METERS. Without a GPS fix (distance = null) it stays hidden.
 */
export function isPoiRevealed(distanceMeters: number | null, discovered: boolean): boolean {
  if (discovered) {
    return true;
  }
  return distanceMeters !== null && distanceMeters <= REVEAL_RADIUS_METERS;
}

/** Human-readable distance: "340 m" below 1 km, "1,2 km" above. */
export function formatDistance(distanceMeters: number): string {
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`;
  }
  return `${(distanceMeters / 1000).toFixed(1).replace('.', ',')} km`;
}
