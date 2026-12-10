/** POIs a user bookmarked ("Zapisz na później"). */
export interface ISavedPoiRepository {
  getSavedIds(userId: string): Promise<string[]>;
  save(userId: string, poiId: string): Promise<void>;
  remove(userId: string, poiId: string): Promise<void>;
}
