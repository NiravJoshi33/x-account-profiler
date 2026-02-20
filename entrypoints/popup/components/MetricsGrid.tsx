import { formatCount } from '~/utils/format';

interface Props {
  avgLikes: number;
  avgReplies: number;
  avgRetweets: number;
  avgViews: number;
  tweetCount: number;
}

export default function MetricsGrid({
  avgLikes,
  avgReplies,
  avgRetweets,
  avgViews,
  tweetCount,
}: Props) {
  return (
    <div className="metrics-section">
      <h3 className="metrics-heading">
        Avg per post ({tweetCount} sampled)
      </h3>
      <div className="metrics-grid">
        <div className="metric">
          <span className="metric-value">{formatCount(avgLikes)}</span>
          <span className="metric-label">Likes</span>
        </div>
        <div className="metric">
          <span className="metric-value">{formatCount(avgReplies)}</span>
          <span className="metric-label">Replies</span>
        </div>
        <div className="metric">
          <span className="metric-value">{formatCount(avgRetweets)}</span>
          <span className="metric-label">Retweets</span>
        </div>
        <div className="metric">
          <span className="metric-value">{formatCount(avgViews)}</span>
          <span className="metric-label">Views</span>
        </div>
      </div>
    </div>
  );
}
