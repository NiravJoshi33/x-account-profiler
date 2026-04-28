import type { ProfileData, ScrapeMessage, ScrapeResponse } from '~/utils/types';
import { classifyProfile } from '~/utils/classify';
import { detectDomain } from '~/utils/domain';
import {
  scrollAndScrapeTweets,
  scrapeHandle,
  scrapeDisplayName,
  scrapeFollowerFollowing,
  scrapeIsVerified,
  scrapeBio,
  scrapeLocation,
  scrapeWebsite,
} from '~/utils/scraper';

export default defineContentScript({
  matches: ['*://x.com/*', '*://twitter.com/*'],
  main() {
    chrome.runtime.onMessage.addListener(
      (
        message: ScrapeMessage,
        _sender: chrome.runtime.MessageSender,
        sendResponse: (response: ScrapeResponse) => void,
      ) => {
        if (message.type !== 'SCRAPE_PROFILE') return false;

        (async () => {
          try {
            const handle = scrapeHandle();
            const displayName = scrapeDisplayName();
            const bio = scrapeBio();
            const location = scrapeLocation();
            const website = scrapeWebsite();
            const { followers, following } = scrapeFollowerFollowing();
            const isVerified = scrapeIsVerified();

            // Scroll and scrape tweets incrementally (handles DOM virtualization)
            const metrics = await scrollAndScrapeTweets();

            const engagementRate =
              followers > 0
                ? ((metrics.avgLikes + metrics.avgReplies + metrics.avgRetweets) /
                    followers) *
                  100
                : 0;

            const classification = classifyProfile(
              followers,
              engagementRate,
              metrics.avgLikes,
            );

            const tweetTexts = metrics.tweets.map((t) => t.text).filter(Boolean);
            const domainResult = detectDomain(bio, tweetTexts);

            const data: ProfileData = {
              handle,
              displayName,
              bio,
              location,
              website,
              followerCount: followers,
              followingCount: following,
              isVerified,
              tweetCount: metrics.tweetCount,
              avgLikes: metrics.avgLikes,
              avgReplies: metrics.avgReplies,
              avgRetweets: metrics.avgRetweets,
              avgViews: metrics.avgViews,
              engagementRate: parseFloat(engagementRate.toFixed(2)),
              postingFrequency: metrics.postingFrequency,
              tweets: metrics.tweets,
              classification,
              domainResult,
            };

            sendResponse({ success: true, data });
          } catch (err) {
            sendResponse({
              success: false,
              error: err instanceof Error ? err.message : 'Unknown error',
            });
          }
        })();

        return true;
      },
    );
  },
});
