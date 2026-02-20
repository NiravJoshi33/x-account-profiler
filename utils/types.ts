export interface ProfileData {
  handle: string;
  displayName: string;
  followerCount: number;
  followingCount: number;
  isVerified: boolean;
  tweetCount: number;
  avgLikes: number;
  avgReplies: number;
  avgRetweets: number;
  avgViews: number;
  engagementRate: number;
  postingFrequency: string;
  tweetTexts: string[];
  classification: ClassificationResult;
}

export interface ClassificationResult {
  list: 1 | 2 | 3 | null;
  label: string;
  icon: string;
  color: string;
}

export interface ScrapeMessage {
  type: 'SCRAPE_PROFILE';
}

export interface ScrapeResponse {
  success: boolean;
  data?: ProfileData;
  error?: string;
}
