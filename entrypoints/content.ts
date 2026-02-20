import type { ProfileData, ScrapeMessage, ScrapeResponse } from '~/utils/types';
import { classifyProfile } from '~/utils/classify';
import {
  scrollAndScrapeTweets,
  scrapeHandle,
  scrapeDisplayName,
  scrapeFollowerFollowing,
  scrapeIsVerified,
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

            const data: ProfileData = {
              handle,
              displayName,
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
              tweetTexts: metrics.tweetTexts,
              classification,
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
