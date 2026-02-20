import { Flame, Settings, Sprout, Ban } from 'lucide-react';
import type { ClassificationResult } from '~/utils/types';

const ICON_MAP: Record<string, React.ReactNode> = {
  flame: <Flame size={14} />,
  cog: <Settings size={14} />,
  sprout: <Sprout size={14} />,
  ban: <Ban size={14} />,
};

interface Props {
  classification: ClassificationResult;
}

export default function Badge({ classification }: Props) {
  const { icon, label, list, color } = classification;

  return (
    <span className="badge" style={{ backgroundColor: color }}>
      {ICON_MAP[icon]}
      <span>
        {label}
        {list ? ` (List ${list})` : ''}
      </span>
    </span>
  );
}
