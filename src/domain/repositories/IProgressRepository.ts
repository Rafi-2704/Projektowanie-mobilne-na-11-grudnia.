import { Discovery } from '../entities/Discovery';
import { UserProgress } from '../entities/UserProgress';

export interface IProgressRepository {
  getProgress(userId: string): Promise<UserProgress>;
  hasDiscovered(userId: string, poiId: string): Promise<boolean>;
  addDiscovery(discovery: Discovery): Promise<void>;
}
