import { formatCount } from '~/utils/format';

interface Props {
  followerCount: number;
  followingCount: number;
  engagementRate: number;
  postingFrequency: string;
}

export default function StatsGrid({
  followerCount,
  followingCount,
  engagementRate,
  postingFrequency,
}: Props) {
  return (
    <div className="stats-grid">
      <div className="stat">
        <span className="stat-value">{formatCount(followerCount)}</span>
        <span className="stat-label">Followers</span>
      </div>
      <div className="stat">
        <span className="stat-value">{formatCount(followingCount)}</span>
        <span className="stat-label">Following</span>
      </div>
      <div className="stat">
        <span className="stat-value">{engagementRate}%</span>
        <span className="stat-label">Engagement</span>
      </div>
      <div className="stat">
        <span className="stat-value">{postingFrequency}</span>
        <span className="stat-label">Frequency</span>
      </div>
    </div>
  );
}
