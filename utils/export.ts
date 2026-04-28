import type { ProfileData } from './types';

const CSV_COLUMNS = [
  'handle',
  'source_tab',
  'tweet_id',
  'url',
  'timestamp',
  'author_handle',
  'type',
  'is_pinned',
  'is_reply',
  'is_quote_tweet',
  'is_retweet',
  'is_self_quote',
  'is_reply_to_self',
  'is_thread_continuation',
  'reply_to_handle',
  'reply_to_tweet_id',
  'quoted_handle',
  'quoted_tweet_id',
  'conversation_id',
  'thread_position',
  'text',
  'char_count',
  'word_count',
  'line_break_count',
  'first_line',
  'first_line_char_count',
  'has_emoji',
  'emoji_count',
  'has_question',
  'has_number',
  'has_hashtag',
  'hashtag_count',
  'hashtags',
  'mention_count',
  'mentions',
  'external_link_domain',
  'is_all_caps',
  'likes',
  'replies',
  'retweets',
  'quotes',
  'bookmarks',
  'views',
  'reach_ratio',
  'engagement_rate',
  'reply_ratio',
  'bookmark_ratio',
  'quote_ratio',
  'has_media',
  'media_type',
  'media_count',
  'video_duration_sec',
  'video_view_count',
  'has_link',
  'has_poll',
  'has_community_note',
  'is_longform',
  'is_verified_reply',
  'hour_of_day_local',
  'day_of_week',
  'is_weekend',
  'minutes_since_last_post',
] as const;

function csvEscape(
  value: string | number | boolean | string[] | null | undefined,
): string {
  if (value === undefined) return '';
  if (Array.isArray(value)) return csvEscape(value.join('|'));
  if (value === null) return '';
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildCsv(data: ProfileData): string {
  const rows = data.tweets.map((t) =>
    [
      data.handle,
      t.sourceTab,
      t.id,
      t.url,
      t.timestampISO ?? '',
      t.authorHandle,
      t.type,
      t.isPinned,
      t.isReply,
      t.isQuoteTweet,
      t.isRetweet,
      t.isSelfQuote,
      t.isReplyToSelf,
      t.isThreadContinuation,
      t.replyToHandle,
      t.replyToTweetId,
      t.quotedHandle,
      t.quotedTweetId,
      t.conversationId,
      t.threadPosition,
      t.text,
      t.charCount,
      t.wordCount,
      t.lineBreakCount,
      t.firstLine,
      t.firstLineCharCount,
      t.hasEmoji,
      t.emojiCount,
      t.hasQuestion,
      t.hasNumber,
      t.hasHashtag,
      t.hashtagCount,
      t.hashtags,
      t.mentionCount,
      t.mentions,
      t.externalLinkDomain,
      t.isAllCaps,
      t.likes,
      t.replies,
      t.retweets,
      t.quotes,
      t.bookmarks,
      t.views,
      t.reachRatio,
      t.engagementRate,
      t.replyRatio,
      t.bookmarkRatio,
      t.quoteRatio,
      t.hasMedia,
      t.mediaType,
      t.mediaCount,
      t.videoDurationSec,
      t.videoViewCount,
      t.hasLink,
      t.hasPoll,
      t.hasCommunityNote,
      t.isLongform,
      t.isVerifiedReply,
      t.hourOfDayLocal,
      t.dayOfWeek,
      t.isWeekend,
      t.minutesSinceLastPost,
    ]
      .map(csvEscape)
      .join(','),
  );
  return [CSV_COLUMNS.join(','), ...rows].join('\n');
}

export function buildJson(data: ProfileData): string {
  const payload = {
    handle: data.handle,
    displayName: data.displayName,
    bio: data.bio,
    location: data.location,
    website: data.website,
    scrapedAt: data.scrapedAt,
    timelineTab: data.timelineTab,
    followerCount: data.followerCount,
    followerCountAtScrape: data.followerCountAtScrape,
    followingCount: data.followingCount,
    isVerified: data.isVerified,
    accountCreatedMonth: data.accountCreatedMonth,
    totalPostCount: data.totalPostCount,
    engagementRate: data.engagementRate,
    postingFrequency: data.postingFrequency,
    avgLikes: data.avgLikes,
    avgReplies: data.avgReplies,
    avgRetweets: data.avgRetweets,
    avgViews: data.avgViews,
    classification: data.classification,
    domain: data.domainResult,
    tweetCount: data.tweetCount,
    sampledTweetCount: data.sampledTweetCount,
    tweets: data.tweets,
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadFile(
  filename: string,
  contents: string,
  mime: string,
): void {
  const blob = new Blob([contents], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Revoke on next tick so the download has time to start.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function exportCsv(data: ProfileData): void {
  downloadFile(`${data.handle}-tweets.csv`, buildCsv(data), 'text/csv');
}

export function exportJson(data: ProfileData): void {
  downloadFile(
    `${data.handle}-profile.json`,
    buildJson(data),
    'application/json',
  );
}
