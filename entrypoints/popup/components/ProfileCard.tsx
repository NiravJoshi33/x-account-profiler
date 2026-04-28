import { useState } from 'react';
import {
  BadgeCheck,
  Copy,
  Check,
  BrainCircuit,
  Loader2,
  FileJson,
  FileSpreadsheet,
} from 'lucide-react';
import type { ProfileData } from '~/utils/types';
import { analyzeProfile, getApiKey, getModel } from '~/utils/openrouter';
import { exportCsv, exportJson } from '~/utils/export';
import Badge from './Badge';
import StatsGrid from './StatsGrid';
import MetricsGrid from './MetricsGrid';
import DeepDive from './DeepDive';

type DeepDiveState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; content: string }
  | { kind: 'error'; message: string };

interface Props {
  data: ProfileData;
}

export default function ProfileCard({ data }: Props) {
  const [copied, setCopied] = useState(false);
  const [deepDive, setDeepDive] = useState<DeepDiveState>({ kind: 'idle' });

  function handleCopy() {
    navigator.clipboard.writeText(`@${data.handle}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleDeepDive() {
    const apiKey = await getApiKey();
    if (!apiKey) {
      setDeepDive({
        kind: 'error',
        message: 'No API key set. Open extension settings to add your OpenRouter key.',
      });
      return;
    }

    setDeepDive({ kind: 'loading' });

    try {
      const model = await getModel();
      const content = await analyzeProfile(apiKey, data, model);
      setDeepDive({ kind: 'done', content });
    } catch (err) {
      setDeepDive({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Analysis failed.',
      });
    }
  }

  return (
    <div className="profile-card">
      <div className="profile-header">
        <div className="handle-row">
          <span className="handle">@{data.handle}</span>
          {data.isVerified && (
            <BadgeCheck size={16} className="verified-icon" />
          )}
          <button className="copy-btn" onClick={handleCopy}>
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
        {data.bio && <p className="bio">{data.bio}</p>}
        <div className="badge-row">
          <Badge kind="tier" classification={data.classification} />
          <Badge kind="domain" domainResult={data.domainResult} />
        </div>
      </div>

      <StatsGrid
        followerCount={data.followerCount}
        followingCount={data.followingCount}
        engagementRate={data.engagementRate}
        postingFrequency={data.postingFrequency}
      />

      <MetricsGrid
        avgLikes={data.avgLikes}
        avgReplies={data.avgReplies}
        avgRetweets={data.avgRetweets}
        avgViews={data.avgViews}
        tweetCount={data.tweetCount}
      />

      {data.tweets.length > 0 && (
        <div className="export-row">
          <button
            className="export-btn"
            onClick={() => exportJson(data)}
            title="Download profile + tweets as JSON"
          >
            <FileJson size={14} />
            Export JSON
          </button>
          <button
            className="export-btn"
            onClick={() => exportCsv(data)}
            title="Download tweets as CSV"
          >
            <FileSpreadsheet size={14} />
            Export CSV
          </button>
        </div>
      )}

      {deepDive.kind === 'idle' && (
        <button className="deep-dive-btn" onClick={handleDeepDive}>
          <BrainCircuit size={14} />
          Deep Dive Analysis
        </button>
      )}

      {deepDive.kind === 'loading' && (
        <div className="deep-dive-loading">
          <Loader2 size={16} className="spinner-icon" />
          <span>Analyzing posting strategy...</span>
        </div>
      )}

      {deepDive.kind === 'error' && (
        <div className="deep-dive-section">
          <p className="deep-dive-error">{deepDive.message}</p>
          {deepDive.message.includes('No API key') && (
            <button
              className="settings-link-btn"
              onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('options.html') })}
            >
              Open Settings
            </button>
          )}
          <button
            className="deep-dive-btn"
            onClick={handleDeepDive}
            style={{ marginTop: 8 }}
          >
            <BrainCircuit size={14} />
            Retry
          </button>
        </div>
      )}

      {deepDive.kind === 'done' && <DeepDive content={deepDive.content} />}
    </div>
  );
}
