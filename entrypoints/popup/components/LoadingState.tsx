import { Loader2 } from 'lucide-react';

export default function LoadingState() {
  return (
    <div className="state-container">
      <Loader2 size={24} className="spinner-icon" />
      <p className="state-text">Analyzing profile...</p>
    </div>
  );
}
