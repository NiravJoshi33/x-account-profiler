import { parseCountText } from './format';

const TARGET_TWEETS = 100;
const SCROLL_INTERVAL_MS = 900;
const MAX_SCROLL_ATTEMPTS = 35;
const MAX_STALE_ROUNDS = 5;

const HANDLE_RE = /^[A-Za-z0-9_]{1,15}$/;
const EMOJI_RE = /\p{Extended_Pictographic}/gu;
const NUMBER_RE = /\d/;
const QUESTION_RE = /\?/;
const STATUS_LINK_RE = /\/([^/]+)\/status\/(\d+)/;
const VIDEO_DURATION_RE = /\b(?:(\d+):)?([0-5]?\d):([0-5]\d)\b/;
const VIDEO_VIEWS_RE = /([\d,.]+(?:\s*[KMB])?)\s+views?/i;
const DOMAIN_CANDIDATE_RE =
  /^(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#].*)?$/i;
const MONTH_TO_NUMBER: Record<string, string> = {
  january: '01',
  february: '02',
  march: '03',
  april: '04',
  may: '05',
  june: '06',
  july: '07',
  august: '08',
  september: '09',
  october: '10',
  november: '11',
  december: '12',
};

export type TimelineTab = 'posts' | 'replies' | 'media' | 'unknown';
export type TweetType =
  | 'original'
  | 'reply'
  | 'quote'
  | 'retweet'
  | 'thread_continuation';
export type MediaType = 'image' | 'video' | 'gif' | 'multi' | null;

export interface TweetRecord {
  id: string;
  url: string;
  authorHandle: string | null;
  sourceTab: TimelineTab;
  type: TweetType;
  isReply: boolean;
  isQuoteTweet: boolean;
  isRetweet: boolean;
  isSelfQuote: boolean;
  isReplyToSelf: boolean;
  isThreadContinuation: boolean;
  isPinned: boolean;
  isLongform: boolean;
  hasPoll: boolean;
  hasCommunityNote: boolean;
  isVerifiedReply: boolean;
  conversationId: string | null;
  threadPosition: number | null;
  replyToHandle: string | null;
  replyToTweetId: string | null;
  quotedHandle: string | null;
  quotedTweetId: string | null;
  text: string;
  charCount: number;
  wordCount: number;
  lineBreakCount: number;
  firstLine: string;
  firstLineCharCount: number;
  hasEmoji: boolean;
  emojiCount: number;
  hasQuestion: boolean;
  hasNumber: boolean;
  hasHashtag: boolean;
  hashtagCount: number;
  hashtags: string[];
  mentionCount: number;
  mentions: string[];
  externalLinkDomain: string | null;
  isAllCaps: boolean;
  likes: number;
  replies: number;
  retweets: number;
  quotes: number | null;
  bookmarks: number | null;
  views: number;
  reachRatio: number | null;
  engagementRate: number | null;
  replyRatio: number | null;
  bookmarkRatio: number | null;
  quoteRatio: number | null;
  timestampISO: string | null;
  hourOfDayLocal: number | null;
  dayOfWeek: string | null;
  isWeekend: boolean | null;
  minutesSinceLastPost: number | null;
  hasMedia: boolean;
  mediaType: MediaType;
  mediaCount: number;
  videoDurationSec: number | null;
  videoViewCount: number | null;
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
  sampledTweetCount: number;
  postingFrequency: string;
  timelineTab: TimelineTab;
  tweets: TweetRecord[];
}

interface ScrollScrapeOptions {
  followerCount: number;
  isVerified: boolean;
  profileHandle: string;
  timelineTab: TimelineTab;
}

interface StatusReference {
  handle: string | null;
  tweetId: string;
  url: string;
}

function getTimestampMs(tweet: Partial<InternalTweet> | undefined | null): number | null {
  if (!tweet || typeof tweet !== 'object') return null;
  return typeof tweet.timestampMs === 'number' ? tweet.timestampMs : null;
}

function normalizeHostname(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '');
}

function isInternalXHost(hostname: string): boolean {
  const normalized = normalizeHostname(hostname);
  return normalized === 'x.com' || normalized === 'twitter.com';
}

function extractHostnameFromTextCandidate(candidate: string): string | null {
  const trimmed = candidate.trim().replace(/^…/, '');
  if (!trimmed || /\s/.test(trimmed) || trimmed.startsWith('@')) return null;
  if (!DOMAIN_CANDIDATE_RE.test(trimmed)) return null;

  try {
    const url = new URL(
      trimmed.startsWith('http') ? trimmed : `https://${trimmed}`,
    );
    const hostname = normalizeHostname(url.hostname);
    if (hostname === 't.co' || isInternalXHost(hostname)) return null;
    return hostname;
  } catch {
    return null;
  }
}

function roundMetric(value: number | null, digits = 4): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  return Number(value.toFixed(digits));
}

function parseStatusReference(href: string): StatusReference | null {
  const match = href.match(STATUS_LINK_RE);
  if (!match) return null;
  return {
    handle: HANDLE_RE.test(match[1]) ? match[1] : null,
    tweetId: match[2],
    url: href,
  };
}

function getTweetIdAndUrl(tweet: Element): StatusReference | null {
  const timeLink = tweet
    .querySelector('time')
    ?.closest<HTMLAnchorElement>('a[href*="/status/"]');
  if (timeLink) {
    return parseStatusReference(timeLink.href);
  }

  const link = tweet.querySelector<HTMLAnchorElement>('a[href*="/status/"]');
  if (!link) return null;
  return parseStatusReference(link.href);
}

function getStatusReferences(tweet: Element): StatusReference[] {
  const refs = new Map<string, StatusReference>();
  const links = tweet.querySelectorAll<HTMLAnchorElement>('a[href*="/status/"]');

  for (const link of links) {
    if (link.href.includes('/analytics')) continue;
    const ref = parseStatusReference(link.href);
    if (!ref) continue;
    refs.set(ref.tweetId, ref);
  }

  return [...refs.values()];
}

function getProfileHandleReferences(tweet: Element): string[] {
  const handles = new Set<string>();
  const links = tweet.querySelectorAll<HTMLAnchorElement>('a[href]');

  for (const link of links) {
    try {
      const url = new URL(link.href);
      if (url.hostname !== 'x.com' && url.hostname !== 'twitter.com') continue;
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length !== 1) continue;
      if (!HANDLE_RE.test(parts[0])) continue;
      handles.add(parts[0]);
    } catch {
      continue;
    }
  }

  return [...handles];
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

function isPinnedTweet(tweet: Element): boolean {
  const ctx = tweet.querySelector('[data-testid="socialContext"]');
  return ctx?.textContent?.toLowerCase().includes('pinned') ?? false;
}

function hasMediaIn(tweet: Element): boolean {
  return !!tweet.querySelector(
    '[data-testid="tweetPhoto"], [data-testid="videoComponent"], video',
  );
}

function getMediaInfo(
  tweet: Element,
): {
  mediaType: MediaType;
  mediaCount: number;
  videoDurationSec: number | null;
  videoViewCount: number | null;
} {
  const photos = tweet.querySelectorAll('[data-testid="tweetPhoto"]').length;
  const videoEl = tweet.querySelector('video');
  const videoComponent = tweet.querySelector('[data-testid="videoComponent"]');
  const hasVideo = !!videoEl || !!videoComponent;
  const gifBadge = tweet.querySelector('[aria-label*="GIF" i]');
  const hasGif = !!gifBadge && hasVideo;
  const mediaCount = photos + (hasVideo ? 1 : 0);

  let mediaType: MediaType = null;
  if (mediaCount > 1) {
    mediaType = 'multi';
  } else if (photos === 1) {
    mediaType = 'image';
  } else if (hasGif) {
    mediaType = 'gif';
  } else if (hasVideo) {
    mediaType = 'video';
  }

  let videoDurationSec: number | null = null;
  if (videoEl?.duration && Number.isFinite(videoEl.duration)) {
    videoDurationSec = Math.round(videoEl.duration);
  } else if (videoComponent) {
    const durationSource = videoComponent.textContent ?? '';
    const match = durationSource.match(VIDEO_DURATION_RE);
    if (match) {
      const hours = match[1] ? Number.parseInt(match[1], 10) : 0;
      const minutes = Number.parseInt(match[2], 10);
      const seconds = Number.parseInt(match[3], 10);
      videoDurationSec = hours * 3600 + minutes * 60 + seconds;
    }
  }

  let videoViewCount: number | null = null;
  if (videoComponent?.textContent) {
    const match = videoComponent.textContent.match(VIDEO_VIEWS_RE);
    if (match) {
      videoViewCount = parseCountText(match[1]);
    }
  }

  return { mediaType, mediaCount, videoDurationSec, videoViewCount };
}

function extractTweetText(tweet: Element): string {
  const textEl = tweet.querySelector<HTMLElement>('[data-testid="tweetText"]');
  const raw = textEl?.innerText ?? textEl?.textContent ?? '';
  return raw.trim();
}

function extractMatches(text: string, re: RegExp): string[] {
  return [...text.matchAll(re)].map((match) => match[0]);
}

function extractTextFeatures(text: string): {
  charCount: number;
  wordCount: number;
  lineBreakCount: number;
  firstLine: string;
  firstLineCharCount: number;
  hasEmoji: boolean;
  emojiCount: number;
  hasQuestion: boolean;
  hasNumber: boolean;
  hasHashtag: boolean;
  hashtagCount: number;
  hashtags: string[];
  mentionCount: number;
  mentions: string[];
  isAllCaps: boolean;
} {
  const charCount = text.length;
  const words = text.trim() ? text.trim().split(/\s+/) : [];
  const lineBreakCount = (text.match(/\n/g) ?? []).length;
  const [firstLine = ''] = text.split(/\n/);
  const emojis = extractMatches(text, EMOJI_RE);
  const hashtags = [...new Set(extractMatches(text, /#[A-Za-z0-9_]+/g))];
  const mentions = [
    ...new Set(
      extractMatches(text, /@[A-Za-z0-9_]{1,15}/g).map((value) =>
        value.slice(1),
      ),
    ),
  ];
  const lettersOnly = text.replace(/[^A-Za-z]/g, '');
  const isAllCaps =
    lettersOnly.length >= 6 && lettersOnly === lettersOnly.toUpperCase();

  return {
    charCount,
    wordCount: words.length,
    lineBreakCount,
    firstLine,
    firstLineCharCount: firstLine.length,
    hasEmoji: emojis.length > 0,
    emojiCount: emojis.length,
    hasQuestion: QUESTION_RE.test(text),
    hasNumber: NUMBER_RE.test(text),
    hasHashtag: hashtags.length > 0,
    hashtagCount: hashtags.length,
    hashtags,
    mentionCount: mentions.length,
    mentions,
    isAllCaps,
  };
}

function getExternalLinkInfo(tweet: Element): {
  hasLink: boolean;
  externalLinkDomain: string | null;
} {
  const links = [...tweet.querySelectorAll<HTMLAnchorElement>('a[href]')].filter(
    (link) => {
      if (link.href.includes('/status/')) return false;
      if (link.href.includes('/analytics')) return false;

      const inTweetText = !!link.closest('[data-testid="tweetText"]');
      const inCard = !!link.closest(
        '[data-testid="card.wrapper"], [data-testid="cardLayout"]',
      );

      if (!inTweetText && !inCard) return false;

      try {
        const hostname = normalizeHostname(new URL(link.href).hostname);
        return hostname === 't.co' || !isInternalXHost(hostname);
      } catch {
        return false;
      }
    },
  );

  for (const link of links) {
    try {
      const hostname = normalizeHostname(new URL(link.href).hostname);
      if (hostname !== 't.co' && !isInternalXHost(hostname)) {
        return { hasLink: true, externalLinkDomain: hostname };
      }
    } catch {
      // Fall through to text-based extraction.
    }

    const textCandidates = [
      link.getAttribute('title') ?? '',
      link.getAttribute('aria-label') ?? '',
      link.textContent ?? '',
      ...[...link.querySelectorAll('span')]
        .map((span) => span.textContent ?? '')
        .filter(Boolean),
    ];

    for (const candidate of textCandidates) {
      const hostname = extractHostnameFromTextCandidate(candidate);
      if (hostname) {
        return { hasLink: true, externalLinkDomain: hostname };
      }
    }
  }

  return { hasLink: links.length > 0, externalLinkDomain: null };
}

function deriveReplyTarget(
  tweet: Element,
  authorHandle: string | null,
  mentions: string[],
): string | null {
  const text = tweet.textContent ?? '';
  if (!/replying to/i.test(text)) return null;

  const handles = getProfileHandleReferences(tweet).filter(
    (handle) => handle !== authorHandle,
  );
  if (handles.length > 0) return handles[0];

  return (
    mentions.find((handle) => handle !== authorHandle) ??
    null
  );
}

function getQuotedReference(
  statusRefs: StatusReference[],
  primaryTweetId: string,
): StatusReference | null {
  return statusRefs.find((ref) => ref.tweetId !== primaryTweetId) ?? null;
}

function deriveTweetType(
  isRetweet: boolean,
  isReply: boolean,
  isQuoteTweet: boolean,
  isSelfQuote: boolean,
  isReplyToSelf: boolean,
): TweetType {
  if (isRetweet) return 'retweet';
  if (isSelfQuote || isReplyToSelf) return 'thread_continuation';
  if (isQuoteTweet) return 'quote';
  if (isReply) return 'reply';
  return 'original';
}

function parseTimestamp(dt: string | null): number | null {
  if (!dt) return null;
  const timestamp = new Date(dt).getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
}

function computeDayOfWeek(timestampMs: number | null): string | null {
  if (timestampMs === null) return null;
  return new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(
    new Date(timestampMs),
  );
}

function enrichTimelineMetrics(
  tweets: InternalTweet[],
  followerCount: number,
): InternalTweet[] {
  const normalized = tweets.filter(
    (tweet): tweet is InternalTweet =>
      !!tweet && typeof tweet === 'object' && 'timestampMs' in tweet,
  );

  const sorted = [...normalized].sort((a, b) => {
    const aTimestamp = getTimestampMs(a);
    const bTimestamp = getTimestampMs(b);
    if (aTimestamp === null && bTimestamp === null) return 0;
    if (aTimestamp === null) return 1;
    if (bTimestamp === null) return -1;
    return bTimestamp - aTimestamp;
  });

  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i];
    if (!current) continue;
    const nextOlder = sorted[i + 1];
    const currentTimestamp = getTimestampMs(current);
    const nextOlderTimestamp = getTimestampMs(nextOlder);

    current.minutesSinceLastPost =
      currentTimestamp !== null && nextOlderTimestamp !== null
        ? Math.round((currentTimestamp - nextOlderTimestamp) / 60000)
        : null;
    current.hourOfDayLocal =
      currentTimestamp !== null ? new Date(currentTimestamp).getHours() : null;
    current.dayOfWeek = computeDayOfWeek(currentTimestamp);
    current.isWeekend =
      currentTimestamp !== null
        ? [0, 6].includes(new Date(currentTimestamp).getDay())
        : null;
    current.reachRatio =
      followerCount > 0 ? roundMetric(current.views / followerCount, 4) : null;
    current.engagementRate =
      current.views > 0
        ? roundMetric(
            (current.likes + current.replies + current.retweets) / current.views,
            4,
          )
        : null;
    current.replyRatio =
      current.likes > 0 ? roundMetric(current.replies / current.likes, 4) : null;
    current.bookmarkRatio = null;
    current.quoteRatio = null;
  }

  return sorted;
}

function scrapeTweetData(
  tweet: Element,
  primaryRef: StatusReference,
  options: ScrollScrapeOptions,
): InternalTweet {
  const timeEl = tweet.querySelector('time');
  const dt = timeEl?.getAttribute('datetime') ?? null;
  const text = extractTweetText(tweet);
  const textFeatures = extractTextFeatures(text);
  const statusRefs = getStatusReferences(tweet);
  const quotedRef = getQuotedReference(statusRefs, primaryRef.tweetId);
  const retweet = isRepost(tweet);
  const replyToHandle = deriveReplyTarget(
    tweet,
    primaryRef.handle,
    textFeatures.mentions,
  );
  const isReply = options.timelineTab === 'replies' || replyToHandle !== null;
  const isQuoteTweet = quotedRef !== null;
  const isSelfQuote =
    quotedRef?.handle !== null &&
    quotedRef?.handle !== undefined &&
    primaryRef.handle !== null &&
    quotedRef.handle === primaryRef.handle;
  const isReplyToSelf =
    replyToHandle !== null &&
    primaryRef.handle !== null &&
    replyToHandle === primaryRef.handle;
  const isThreadContinuation = isSelfQuote || isReplyToSelf;
  const type = deriveTweetType(
    retweet,
    isReply,
    isQuoteTweet,
    isSelfQuote,
    isReplyToSelf,
  );
  const linkInfo = getExternalLinkInfo(tweet);
  const media = getMediaInfo(tweet);
  const timestampMs = parseTimestamp(dt);
  const isLongform = textFeatures.charCount > 280;

  return {
    id: primaryRef.tweetId,
    url: primaryRef.url,
    authorHandle: primaryRef.handle,
    sourceTab: options.timelineTab,
    type,
    isReply,
    isQuoteTweet,
    isRetweet: retweet,
    isSelfQuote,
    isReplyToSelf,
    isThreadContinuation,
    isPinned: isPinnedTweet(tweet),
    isLongform,
    hasPoll: tweet.querySelector('[data-testid="cardPoll"]') !== null,
    hasCommunityNote: /community note|readers added context/i.test(
      tweet.textContent ?? '',
    ),
    isVerifiedReply: options.isVerified && isReply,
    conversationId: null,
    threadPosition: null,
    replyToHandle,
    replyToTweetId: null,
    quotedHandle: quotedRef?.handle ?? null,
    quotedTweetId: quotedRef?.tweetId ?? null,
    text,
    ...textFeatures,
    likes: getMetricValue(tweet, 'like'),
    replies: getMetricValue(tweet, 'reply'),
    retweets: getMetricValue(tweet, 'retweet'),
    quotes: null,
    bookmarks: null,
    views: getViewCount(tweet),
    reachRatio: null,
    engagementRate: null,
    replyRatio: null,
    bookmarkRatio: null,
    quoteRatio: null,
    timestampISO: dt,
    hourOfDayLocal: timestampMs !== null ? new Date(timestampMs).getHours() : null,
    dayOfWeek: computeDayOfWeek(timestampMs),
    isWeekend:
      timestampMs !== null ? [0, 6].includes(new Date(timestampMs).getDay()) : null,
    minutesSinceLastPost: null,
    hasMedia: hasMediaIn(tweet),
    mediaType: media.mediaType,
    mediaCount: media.mediaCount,
    videoDurationSec: media.videoDurationSec,
    videoViewCount: media.videoViewCount,
    hasLink: linkInfo.hasLink,
    externalLinkDomain: linkInfo.externalLinkDomain,
    timestampMs,
  };
}

function scrapeVisibleTweets(
  seenIds: Set<string>,
  options: ScrollScrapeOptions,
): InternalTweet[] {
  const results: InternalTweet[] = [];
  const tweets = document.querySelectorAll('[data-testid="tweet"]');

  for (const tweet of tweets) {
    const primaryRef = getTweetIdAndUrl(tweet);
    if (!primaryRef || seenIds.has(primaryRef.tweetId)) continue;

    seenIds.add(primaryRef.tweetId);
    results.push(scrapeTweetData(tweet, primaryRef, options));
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
export async function scrollAndScrapeTweets(
  options: ScrollScrapeOptions,
): Promise<ScrollScrapeResult> {
  const seenIds = new Set<string>();
  const allTweets: InternalTweet[] = [];
  let staleRounds = 0;

  // Scrape the initial batch before scrolling
  allTweets.push(...scrapeVisibleTweets(seenIds, options));

  for (let i = 0; i < MAX_SCROLL_ATTEMPTS; i++) {
    if (allTweets.length >= TARGET_TWEETS) break;

    const countBefore = allTweets.length;
    window.scrollBy(0, window.innerHeight * 2);
    await new Promise((resolve) => setTimeout(resolve, SCROLL_INTERVAL_MS));

    allTweets.push(...scrapeVisibleTweets(seenIds, options));

    if (allTweets.length === countBefore) {
      staleRounds++;
      if (staleRounds >= MAX_STALE_ROUNDS) break;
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
      sampledTweetCount: 0,
      postingFrequency: 'Insufficient data',
      timelineTab: options.timelineTab,
      tweets: [],
    };
  }

  const sanitizedTweets = allTweets.filter(
    (tweet): tweet is InternalTweet =>
      !!tweet && typeof tweet === 'object' && 'timestampMs' in tweet,
  );

  const exportedTweets = enrichTimelineMetrics(
    sanitizedTweets,
    options.followerCount,
  );
  const analysisTweets = exportedTweets.filter((tweet) => !tweet.isRetweet);
  const statsTweets = analysisTweets.length > 0 ? analysisTweets : exportedTweets;

  let totalLikes = 0;
  let totalReplies = 0;
  let totalRetweets = 0;
  let totalViews = 0;
  const timestamps: number[] = [];

  for (const t of statsTweets) {
    totalLikes += t.likes;
    totalReplies += t.replies;
    totalRetweets += t.retweets;
    totalViews += t.views;
    const timestampMs = getTimestampMs(t);
    if (timestampMs !== null) timestamps.push(timestampMs);
  }

  const count = statsTweets.length;
  const exported: TweetRecord[] = exportedTweets
    .filter((tweet): tweet is InternalTweet => !!tweet && typeof tweet === 'object')
    .map(({ timestampMs, ...rest }) => rest);

  return {
    avgLikes: Math.round(totalLikes / count),
    avgReplies: Math.round(totalReplies / count),
    avgRetweets: Math.round(totalRetweets / count),
    avgViews: Math.round(totalViews / count),
    tweetCount: count,
    sampledTweetCount: exportedTweets.length,
    postingFrequency: computePostingFrequency(timestamps),
    timelineTab: options.timelineTab,
    tweets: exported,
  };
}

export function scrapeHandle(): string {
  const path = window.location.pathname;
  return path.split('/').filter(Boolean)[0] || '';
}

export function scrapeTimelineTab(): TimelineTab {
  const [, subPath] = window.location.pathname.split('/').filter(Boolean);
  if (!subPath) return 'posts';
  if (subPath === 'with_replies') return 'replies';
  if (subPath === 'media') return 'media';
  return 'unknown';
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

export function scrapeAccountCreatedMonth(): string | null {
  const el = document.querySelector('[data-testid="UserJoinDate"]');
  const text = el?.textContent?.trim();
  if (!text) return null;

  const cleaned = text.replace(/^Joined\s+/i, '').trim();
  const match = cleaned.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (!match) return null;

  const monthNumber = MONTH_TO_NUMBER[match[1].toLowerCase()];
  if (!monthNumber) return null;

  return `${match[2]}-${monthNumber}`;
}

export function scrapeTotalPostCount(handle: string): number | null {
  const tab = document.querySelector<HTMLAnchorElement>(
    `a[href='/${handle}'], a[href='https://x.com/${handle}'], a[href='https://twitter.com/${handle}']`,
  );
  const text = tab?.textContent?.trim() ?? '';
  const match = text.match(/([\d,.]+(?:\s*[KMB])?)/i);
  return match ? parseCountText(match[1]) : null;
}
