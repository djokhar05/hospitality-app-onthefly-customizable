import { useLoading } from '../lib/loading';

export default function LoadingOverlay() {
  const { isLoading, message } = useLoading();

  if (!isLoading) return null;

  return (
    <div className="loading-overlay" aria-live="polite" aria-busy="true">
      <div className="loading-spinner-wrapper">
        <div className="loading-spinner" />
        {message && <p className="loading-message">{message}</p>}
      </div>
    </div>
  );
}