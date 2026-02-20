import { useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import type { ProfileData, ScrapeResponse } from '~/utils/types';
import ProfileCard from './components/ProfileCard';
import LoadingState from './components/LoadingState';
import ErrorState from './components/ErrorState';

type State =
  | { kind: 'loading' }
  | { kind: 'not_profile' }
  | { kind: 'error'; message: string }
  | { kind: 'success'; data: ProfileData };

const NON_PROFILE_PATHS = [
  'home',
  'explore',
  'search',
  'notifications',
  'messages',
  'settings',
  'i',
  'compose',
];

function isProfilePage(url: string): boolean {
  try {
    const parsed = new URL(url);
    const isXDomain =
      parsed.hostname === 'x.com' || parsed.hostname === 'twitter.com';
    const parts = parsed.pathname.split('/').filter(Boolean);
    return (
      isXDomain && parts.length === 1 && !NON_PROFILE_PATHS.includes(parts[0])
    );
  } catch {
    return false;
  }
}

export default function App() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    async function analyze() {
      try {
        const [tab] = await chrome.tabs.query({
          active: true,
          currentWindow: true,
        });

        if (!tab?.id || !tab.url) {
          setState({ kind: 'not_profile' });
          return;
        }

        if (!isProfilePage(tab.url)) {
          setState({ kind: 'not_profile' });
          return;
        }

        const response: ScrapeResponse = await chrome.tabs.sendMessage(
          tab.id,
          { type: 'SCRAPE_PROFILE' },
        );

        if (!response.success || !response.data) {
          setState({
            kind: 'error',
            message: response.error || 'Failed to analyze profile.',
          });
          return;
        }

        setState({ kind: 'success', data: response.data });
      } catch {
        setState({
          kind: 'error',
          message: 'Could not connect to page. Try refreshing the X tab.',
        });
      }
    }

    analyze();
  }, []);

  function renderContent() {
    switch (state.kind) {
      case 'loading':
        return <LoadingState />;
      case 'not_profile':
        return (
          <ErrorState message="Navigate to an X profile page to analyze." />
        );
      case 'error':
        return <ErrorState message={state.message} isError />;
      case 'success':
        return <ProfileCard data={state.data} />;
    }
  }

  return (
    <div className="app-container">
      <div className="app-header">
        <span className="app-title">X Profiler</span>
        <button
          className="settings-btn"
          title="Settings"
          onClick={() => {
            const optionsUrl = chrome.runtime.getURL('options.html');
            chrome.tabs.create({ url: optionsUrl });
          }}
        >
          <Settings size={14} />
        </button>
      </div>
      {renderContent()}
    </div>
  );
}
