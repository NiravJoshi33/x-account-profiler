import type { TweetRecord } from './scraper';
import type { TimelineTab } from './scraper';

export type Domain = 'web3' | 'ai' | 'security' | 'other';

export interface DomainResult {
  domain: Domain;
  label: string;
  icon: string;
  color: string;
  confidence: number;
}

export interface ProfileData {
  handle: string;
  displayName: string;
  bio: string;
  website: string;
  location: string;
  scrapedAt: string;
  timelineTab: TimelineTab;
  followerCount: number;
  followerCountAtScrape: number;
  followingCount: number;
  isVerified: boolean;
  accountCreatedMonth: string | null;
  totalPostCount: number | null;
  tweetCount: number;
  sampledTweetCount: number;
  avgLikes: number;
  avgReplies: number;
  avgRetweets: number;
  avgViews: number;
  engagementRate: number;
  postingFrequency: string;
  tweets: TweetRecord[];
  classification: ClassificationResult;
  domainResult: DomainResult;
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
