import { parseCountText } from './format';

const TARGET_TWEETS = 50;
const SCROLL_INTERVAL_MS = 800;
const MAX_SCROLL_ATTEMPTS = 15;

export interface TweetRecord {
  id: string;
  url: string;
  text: string;
  likes: number;
  replies: number;
  retweets: number;
  views: number;
  timestampISO: string | null;
  hasMedia: boolean;
  hasLink: boolean;
}

interface InternalTweet extends TweetRecord {
  timestampMs: number | null;
}

export interface ScrollScrapeResult {
  avgLikes: number;
  avgReplies: number;
  avgRetweets: number;
  avgViews: number;
  tweetCount: number;
  postingFrequency: string;
  tweets: TweetRecord[];
}

function getTweetIdAndUrl(
  tweet: Element,
): { id: string; url: string } | null {
  const link = tweet.querySelector<HTMLAnchorElement>('a[href*="/status/"]');
  if (!link) return null;
  const match = link.href.match(/\/status\/(\d+)/);
  if (!match) return null;
  return { id: match[1], url: link.href };
}

function getMetricValue(tweetEl: Element, testId: string): number {
  const button = tweetEl.querySelector(`[data-testid="${testId}"]`);
  if (!button) return 0;
  const span = button.querySelector(
    'span[data-testid="app-text-transition-container"]',
  );
  return parseCountText(span?.textContent);
}

function getViewCount(tweetEl: Element): number {
  const analyticsLink = tweetEl.querySelector('a[href*="/analytics"]');
  if (analyticsLink) {
    const span = analyticsLink.querySelector(
      'span[data-testid="app-text-transition-container"]',
    );
    return parseCountText(span?.textContent);
  }
  return 0;
}

function isRepost(tweet: Element): boolean {
  const ctx = tweet.querySelector('[data-testid="socialContext"]');
  return ctx?.textContent?.toLowerCase().includes('reposted') ?? false;
}

function hasMediaIn(tweet: Element): boolean {
  return !!tweet.querySelector(
    '[data-testid="tweetPhoto"], [data-testid="videoComponent"], video',
  );
}

function hasLinkIn(tweet: Element): boolean {
  return !!tweet.querySelector('a[href^="https://t.co/"]');
}

function scrapeTweetData(
  tweet: Element,
  id: string,
  url: string,
): InternalTweet {
  const timeEl = tweet.querySelector('time');
  const dt = timeEl?.getAttribute('datetime') ?? null;
  const textEl = tweet.querySelector('[data-testid="tweetText"]');

  return {
    id,
    url,
    text: textEl?.textContent?.trim() || '',
    likes: getMetricValue(tweet, 'like'),
    replies: getMetricValue(tweet, 'reply'),
    retweets: getMetricValue(tweet, 'retweet'),
    views: getViewCount(tweet),
    timestampISO: dt,
    timestampMs: dt ? new Date(dt).getTime() : null,
    hasMedia: hasMediaIn(tweet),
    hasLink: hasLinkIn(tweet),
  };
}

function scrapeVisibleTweets(seenIds: Set<string>): InternalTweet[] {
  const results: InternalTweet[] = [];
  const tweets = document.querySelectorAll('[data-testid="tweet"]');

  for (const tweet of tweets) {
    if (isRepost(tweet)) continue;

    const idUrl = getTweetIdAndUrl(tweet);
    if (!idUrl || seenIds.has(idUrl.id)) continue;

    seenIds.add(idUrl.id);
    results.push(scrapeTweetData(tweet, idUrl.id, idUrl.url));
  }

  return results;
}

function computePostingFrequency(timestamps: number[]): string {
  if (timestamps.length < 2) return 'Insufficient data';

  timestamps.sort((a, b) => b - a);
  const newestMs = timestamps[0];
  const oldestMs = timestamps[timestamps.length - 1];
  const spanDays = (newestMs - oldestMs) / (1000 * 60 * 60 * 24);

  if (spanDays <= 0) return '~multiple/day';

  const postsPerDay = timestamps.length / spanDays;

  if (postsPerDay >= 3) return `~${Math.round(postsPerDay)}/day`;
  if (postsPerDay >= 1) return `~${postsPerDay.toFixed(1)}/day`;
  const postsPerWeek = postsPerDay * 7;
  if (postsPerWeek >= 1) return `~${Math.round(postsPerWeek)}/week`;
  return '<1/week';
}

/**
 * Scrolls the page and scrapes tweets incrementally as they appear,
 * working around X's DOM virtualization which only keeps ~10-20 tweets
 * in the DOM at a time.
 */
export async function scrollAndScrapeTweets(): Promise<ScrollScrapeResult> {
  const seenIds = new Set<string>();
  const allTweets: InternalTweet[] = [];
  let staleRounds = 0;

  // Scrape the initial batch before scrolling
  allTweets.push(...scrapeVisibleTweets(seenIds));

  for (let i = 0; i < MAX_SCROLL_ATTEMPTS; i++) {
    if (allTweets.length >= TARGET_TWEETS) break;

    const countBefore = allTweets.length;
    window.scrollBy(0, window.innerHeight * 2);
    await new Promise((resolve) => setTimeout(resolve, SCROLL_INTERVAL_MS));

    allTweets.push(...scrapeVisibleTweets(seenIds));

    if (allTweets.length === countBefore) {
      staleRounds++;
      if (staleRounds >= 3) break;
    } else {
      staleRounds = 0;
    }
  }

  // Scroll back to top
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });

  if (allTweets.length === 0) {
    return {
      avgLikes: 0,
      avgReplies: 0,
      avgRetweets: 0,
      avgViews: 0,
      tweetCount: 0,
      postingFrequency: 'Insufficient data',
      tweets: [],
    };
  }

  let totalLikes = 0;
  let totalReplies = 0;
  let totalRetweets = 0;
  let totalViews = 0;
  const timestamps: number[] = [];

  for (const t of allTweets) {
    totalLikes += t.likes;
    totalReplies += t.replies;
    totalRetweets += t.retweets;
    totalViews += t.views;
    if (t.timestampMs) timestamps.push(t.timestampMs);
  }

  const count = allTweets.length;

  const exported: TweetRecord[] = allTweets.map(({ timestampMs, ...rest }) => rest);

  return {
    avgLikes: Math.round(totalLikes / count),
    avgReplies: Math.round(totalReplies / count),
    avgRetweets: Math.round(totalRetweets / count),
    avgViews: Math.round(totalViews / count),
    tweetCount: count,
    postingFrequency: computePostingFrequency(timestamps),
    tweets: exported,
  };
}

export function scrapeHandle(): string {
  const path = window.location.pathname;
  return path.split('/').filter(Boolean)[0] || '';
}

export function scrapeDisplayName(): string {
  const el = document.querySelector('[data-testid="UserName"]');
  if (!el) return '';
  const spans = el.querySelectorAll('span');
  return spans[0]?.textContent?.trim() || '';
}

export function scrapeFollowerFollowing(): {
  followers: number;
  following: number;
} {
  let followers = 0;
  let following = 0;

  const links = document.querySelectorAll<HTMLAnchorElement>(
    'a[href$="/verified_followers"], a[href$="/followers"], a[href$="/following"]',
  );

  for (const link of links) {
    const href = link.getAttribute('href') || '';
    const span = link.querySelector('span span');
    const count = parseCountText(span?.textContent ?? link.textContent);

    if (href.endsWith('/verified_followers') || href.endsWith('/followers')) {
      followers = count;
    } else if (href.endsWith('/following')) {
      following = count;
    }
  }

  return { followers, following };
}

export function scrapeIsVerified(): boolean {
  return document.querySelector('[data-testid="icon-verified"]') !== null;
}

export function scrapeBio(): string {
  const el = document.querySelector('[data-testid="UserDescription"]');
  return el?.textContent?.trim() ?? '';
}

export function scrapeLocation(): string {
  const el = document.querySelector('[data-testid="UserLocation"]');
  return el?.textContent?.trim() ?? '';
}

export function scrapeWebsite(): string {
  const el = document.querySelector<HTMLAnchorElement>(
    '[data-testid="UserUrl"]',
  );
  if (!el) return '';
  // X shows a shortened display URL but keeps the full URL on the anchor.
  const display = el.textContent?.trim() ?? '';
  return display || el.href;
}
