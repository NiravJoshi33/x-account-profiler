import type { ProfileData } from './types';

const CSV_COLUMNS = [
  'handle',
  'tweet_id',
  'url',
  'timestamp',
  'text',
  'likes',
  'replies',
  'retweets',
  'views',
  'has_media',
  'has_link',
] as const;

function csvEscape(value: string | number | boolean | null): string {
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
      t.id,
      t.url,
      t.timestampISO ?? '',
      t.text,
      t.likes,
      t.replies,
      t.retweets,
      t.views,
      t.hasMedia,
      t.hasLink,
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
    followerCount: data.followerCount,
    followingCount: data.followingCount,
    isVerified: data.isVerified,
    engagementRate: data.engagementRate,
    postingFrequency: data.postingFrequency,
    avgLikes: data.avgLikes,
    avgReplies: data.avgReplies,
    avgRetweets: data.avgRetweets,
    avgViews: data.avgViews,
    classification: data.classification,
    domain: data.domainResult,
    tweetCount: data.tweetCount,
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
