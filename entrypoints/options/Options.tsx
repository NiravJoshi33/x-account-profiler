import { useEffect, useState } from 'react';
import { Save, CheckCircle, ExternalLink } from 'lucide-react';
import {
  getApiKey,
  setApiKey,
  getModel,
  setModel,
  AVAILABLE_MODELS,
  DEFAULT_MODEL,
} from '~/utils/openrouter';

export default function Options() {
  const [key, setKey] = useState('');
  const [model, setModelState] = useState(DEFAULT_MODEL);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    Promise.all([getApiKey(), getModel()]).then(([k, m]) => {
      if (k) setKey(k);
      setModelState(m);
    });
  }, []);

  async function handleSave() {
    await Promise.all([setApiKey(key.trim()), setModel(model)]);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="options-container">
      <h1>X Account Profiler</h1>
      <p className="options-description">
        Configure your OpenRouter API key and model for AI-powered deep dive
        analysis.
      </p>

      <div className="field">
        <label htmlFor="api-key">OpenRouter API Key</label>
        <input
          id="api-key"
          type="password"
          placeholder="sk-or-..."
          value={key}
          onChange={(e) => setKey(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSave()}
        />
      </div>

      <div className="field">
        <label htmlFor="model">Model</label>
        <select
          id="model"
          value={model}
          onChange={(e) => setModelState(e.target.value)}
        >
          {AVAILABLE_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      <button className="save-btn" onClick={handleSave} disabled={!key.trim()}>
        {saved ? (
          <>
            <CheckCircle size={14} /> Saved
          </>
        ) : (
          <>
            <Save size={14} /> Save
          </>
        )}
      </button>

      <a
        className="options-link"
        href="https://openrouter.ai/settings/keys"
        target="_blank"
        rel="noopener noreferrer"
      >
        <ExternalLink size={12} />
        Get an API key at openrouter.ai
      </a>
    </div>
  );
}
