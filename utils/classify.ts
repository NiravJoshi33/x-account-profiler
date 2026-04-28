import type { ClassificationResult } from './types';

export function classifyProfile(
  followerCount: number,
  engagementRate: number,
  avgLikes: number,
): ClassificationResult {
  if (followerCount >= 50_000) {
    return { list: 1, label: 'Big / Influencer', icon: 'flame', color: '#FF6B35' };
  }
  if (followerCount >= 5_000 && engagementRate >= 1.5) {
    return { list: 2, label: 'Mid Builder', icon: 'cog', color: '#4A90D9' };
  }
  if (followerCount >= 500 && avgLikes >= 5) {
    return { list: 3, label: 'Small Builder', icon: 'sprout', color: '#27AE60' };
  }
  return { list: null, label: 'Skip', icon: 'ban', color: '#95A5A6' };
}
