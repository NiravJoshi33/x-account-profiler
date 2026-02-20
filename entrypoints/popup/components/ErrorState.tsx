import { AlertCircle } from 'lucide-react';

interface Props {
  message: string;
  isError?: boolean;
}

export default function ErrorState({ message, isError }: Props) {
  return (
    <div className="state-container">
      {isError && <AlertCircle size={28} color="#e0245e" />}
      <p className="state-text">{message}</p>
    </div>
  );
}
