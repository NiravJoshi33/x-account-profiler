import type { ProfileData } from './types';
import { formatCount } from './format';

const API_URL = 'https://openrouter.ai/api/v1/chat/completions';

export const AVAILABLE_MODELS = [
  { id: 'google/gemini-2.0-flash-001', label: 'Gemini 2.0 Flash' },
  { id: 'openai/gpt-oss-120b', label: 'GPT OSS 120B' },
  { id: 'openai/gpt-oss-20b', label: 'GPT OSS 20B' },
] as const;

export const DEFAULT_MODEL = AVAILABLE_MODELS[0].id;

const SYSTEM_PROMPT = `You are an expert social media analyst. Given a Twitter/X profile's bio, metrics, and recent tweets, produce a concise but insightful analysis. Structure your response with these sections using markdown headers:

## Domain
Pick exactly ONE primary domain from: **Web3**, **AI**, **Security**, **Other**. Then in 1-2 sentences name a sub-niche (e.g. "DeFi infrastructure", "LLM agents / RAG", "offensive security / red team", "indie hacker") and give the strongest evidence (bio phrasing, recurring topics, projects mentioned). If signals are mixed, pick the dominant one and note the secondary.

## Content Strategy
What types of content do they post? (threads, hot takes, memes, educational, promotional, personal, etc.)

## Topic Mix
What subjects do they talk about most? Identify 3-5 key themes.

## Engagement Drivers
What specific patterns in their high-performing posts drive likes, replies, and retweets? What hooks, formats, or techniques do they use?

## Writing Style
Tone, voice, sentence length, use of media/links/emojis. What makes their voice distinctive?

## Posting Patterns
Any visible patterns in timing or cadence?

## Key Takeaway
One paragraph: what is this account doing well, and what could someone learn from their approach?

Keep the analysis actionable and specific. Reference actual tweet content as examples. Be direct — no filler.`;

function buildUserMessage(data: ProfileData): string {
  const tweets = data.tweets
    .slice(0, 50)
    .map((t, i) => `${i + 1}. ${t.text}`)
    .filter((line) => line.length > 3)
    .join('\n');

  const profileLines = [
    `**@${data.handle}**`,
    data.bio ? `- Bio: ${data.bio.replace(/\s+/g, ' ').trim()}` : null,
    data.location ? `- Location: ${data.location}` : null,
    data.website ? `- Website: ${data.website}` : null,
    `- Followers: ${formatCount(data.followerCount)}`,
    `- Following: ${formatCount(data.followingCount)}`,
    `- Engagement Rate: ${data.engagementRate}%`,
    `- Posting Frequency: ${data.postingFrequency}`,
    `- Avg Likes: ${data.avgLikes} | Avg Replies: ${data.avgReplies} | Avg Retweets: ${data.avgRetweets} | Avg Views: ${formatCount(data.avgViews)}`,
    `- Verified: ${data.isVerified ? 'Yes' : 'No'}`,
    `- Tier: ${data.classification.label}`,
    `- Heuristic Domain Tag: ${data.domainResult.label} (confidence ${data.domainResult.confidence}%)`,
  ].filter(Boolean);

  return `Analyze this X/Twitter profile:

${profileLines.join('\n')}

**Recent tweets (${data.tweets.length} sampled):**
${tweets}`;
}

export async function analyzeProfile(
  apiKey: string,
  data: ProfileData,
  model?: string,
): Promise<string> {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://github.com/x-account-profiler',
      'X-Title': 'X Account Profiler',
    },
    body: JSON.stringify({
      model: model || DEFAULT_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: buildUserMessage(data) },
      ],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    if (response.status === 401) {
      throw new Error('Invalid API key. Check your OpenRouter key in settings.');
    }
    if (response.status === 402) {
      throw new Error('Insufficient OpenRouter credits. Add credits at openrouter.ai.');
    }
    throw new Error(`OpenRouter API error (${response.status}): ${body}`);
  }

  const json = await response.json();
  const content = json.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error('Empty response from AI model.');
  }

  return content;
}

export async function getApiKey(): Promise<string | null> {
  const result = await chrome.storage.sync.get('openRouterApiKey');
  return result.openRouterApiKey || null;
}

export async function setApiKey(key: string): Promise<void> {
  await chrome.storage.sync.set({ openRouterApiKey: key });
}

export async function getModel(): Promise<string> {
  const result = await chrome.storage.sync.get('openRouterModel');
  return result.openRouterModel || DEFAULT_MODEL;
}

export async function setModel(model: string): Promise<void> {
  await chrome.storage.sync.set({ openRouterModel: model });
}
