import {
  Flame,
  Settings,
  Sprout,
  Ban,
  Coins,
  Brain,
  Shield,
  Tag,
} from 'lucide-react';
import type { ClassificationResult, DomainResult } from '~/utils/types';

const ICON_MAP: Record<string, React.ReactNode> = {
  flame: <Flame size={14} />,
  cog: <Settings size={14} />,
  sprout: <Sprout size={14} />,
  ban: <Ban size={14} />,
  coins: <Coins size={14} />,
  brain: <Brain size={14} />,
  shield: <Shield size={14} />,
  tag: <Tag size={14} />,
};

interface TierProps {
  kind: 'tier';
  classification: ClassificationResult;
}

interface DomainProps {
  kind: 'domain';
  domainResult: DomainResult;
}

type Props = TierProps | DomainProps;

export default function Badge(props: Props) {
  if (props.kind === 'tier') {
    const { icon, label, list, color } = props.classification;
    return (
      <span className="badge" style={{ backgroundColor: color }}>
        {ICON_MAP[icon]}
        <span>
          {label}
          {list ? ` · List ${list}` : ''}
        </span>
      </span>
    );
  }

  const { icon, label, color, confidence } = props.domainResult;
  return (
    <span className="badge" style={{ backgroundColor: color }}>
      {ICON_MAP[icon]}
      <span>
        {label}
        {confidence > 0 ? ` · ${confidence}%` : ''}
      </span>
    </span>
  );
}
