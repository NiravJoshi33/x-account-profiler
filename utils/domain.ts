import type { Domain, DomainResult } from './types';

// Whole-word patterns. Bio matches count 3x, tweet matches count 1x.
const KEYWORDS: Record<Exclude<Domain, 'other'>, string[]> = {
  web3: [
    'web3', 'crypto', 'defi', 'nft', 'dao', 'ethereum', 'solana', 'bitcoin',
    'blockchain', 'onchain', 'on-chain', 'token', 'tokens', 'airdrop', 'rollup',
    'l1', 'l2', 'evm', 'svm', 'validator', 'staking', 'dapp', 'mev', 'amm',
    'liquidity', 'btc', 'eth', 'sol', 'usdc', 'usdt', 'wallet', 'metamask',
    'phantom', 'uniswap', 'aave', 'arbitrum', 'optimism', 'base',
  ],
  ai: [
    'ai', 'llm', 'llms', 'ml', 'gpt', 'claude', 'gemini', 'openai', 'anthropic',
    'agent', 'agents', 'agentic', 'rag', 'embedding', 'embeddings', 'transformer',
    'transformers', 'finetune', 'finetuning', 'fine-tuning', 'fine-tune',
    'inference', 'mistral', 'deepseek', 'qwen', 'mcp', 'prompt', 'prompts',
    'agi', 'asi', 'reasoning', 'multimodal', 'huggingface', 'pytorch',
    'tensorflow', 'sora', 'midjourney', 'diffusion', 'stable-diffusion',
  ],
  security: [
    'security', 'infosec', 'cybersec', 'cybersecurity', 'ctf', 'pentest',
    'pentesting', 'redteam', 'red-team', 'blueteam', 'blue-team', 'exploit',
    'exploits', 'vuln', 'vulns', 'vulnerability', 'cve', 'malware', 'ransomware',
    'phishing', '0day', '0-day', 'zeroday', 'bugbounty', 'bug-bounty', 'hacker',
    'hacking', 'owasp', 'rce', 'xss', 'sqli', 'csrf', 'reverse-engineering',
    'reversing', 'forensics', 'soc', 'siem', 'edr', 'threat-intel',
    'appsec', 'opsec',
  ],
};

const DOMAIN_META: Record<Domain, Pick<DomainResult, 'label' | 'icon' | 'color'>> = {
  web3:     { label: 'Web3',     icon: 'coins',  color: '#F7931A' },
  ai:       { label: 'AI',       icon: 'brain',  color: '#8B5CF6' },
  security: { label: 'Security', icon: 'shield', color: '#DC2626' },
  other:    { label: 'Other',    icon: 'tag',    color: '#6B7280' },
};

const BIO_WEIGHT = 3;
const TWEET_WEIGHT = 1;
const MIN_SCORE = 3;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\-_$#@\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function countMatches(tokens: string[], keyword: string): number {
  let count = 0;
  for (const tok of tokens) {
    const stripped = tok.replace(/^[#@$]/, '');
    if (stripped === keyword) count++;
  }
  return count;
}

export function detectDomain(bio: string, tweetTexts: string[]): DomainResult {
  const bioTokens = tokenize(bio);
  const tweetTokens = tokenize(tweetTexts.join(' '));

  const scores: Record<Exclude<Domain, 'other'>, number> = {
    web3: 0,
    ai: 0,
    security: 0,
  };

  for (const domain of Object.keys(KEYWORDS) as Array<keyof typeof KEYWORDS>) {
    for (const kw of KEYWORDS[domain]) {
      scores[domain] +=
        countMatches(bioTokens, kw) * BIO_WEIGHT +
        countMatches(tweetTokens, kw) * TWEET_WEIGHT;
    }
  }

  let bestDomain: Domain = 'other';
  let bestScore = 0;
  for (const d of Object.keys(scores) as Array<keyof typeof scores>) {
    if (scores[d] > bestScore) {
      bestScore = scores[d];
      bestDomain = d;
    }
  }

  if (bestScore < MIN_SCORE) {
    return { domain: 'other', confidence: 0, ...DOMAIN_META.other };
  }

  const total = scores.web3 + scores.ai + scores.security;
  const confidence = total > 0 ? Math.round((bestScore / total) * 100) : 0;

  return { domain: bestDomain, confidence, ...DOMAIN_META[bestDomain] };
}
