import { createContext, useContext, useRef, useState, type ReactNode } from 'react';

interface LoadingContextType {
  startLoading: (message?: string) => void;
  stopLoading: () => void;
  isLoading: boolean;
  message: string;
}

const LoadingContext = createContext<LoadingContextType | null>(null);

const SHOW_DELAY_MS = 150; // Avoid flashing the overlay on fast requests

export function LoadingProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const pendingRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const startLoading = (msg?: string) => {
    pendingRef.current += 1;
    if (msg) setMessage(msg);

    // Small delay before showing — prevents flicker on fast requests
    if (timerRef.current === null) {
      timerRef.current = window.setTimeout(() => {
        if (pendingRef.current > 0) {
          setIsLoading(true);
        }
        timerRef.current = null;
      }, SHOW_DELAY_MS);
    }
  };

  const stopLoading = () => {
    pendingRef.current = Math.max(0, pendingRef.current - 1);
    if (pendingRef.current === 0) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setIsLoading(false);
      setMessage('');
    }
  };

  return (
    <LoadingContext.Provider value={{ startLoading, stopLoading, isLoading, message }}>
      {children}
    </LoadingContext.Provider>
  );
}

export function useLoading() {
  const ctx = useContext(LoadingContext);
  if (!ctx) throw new Error('useLoading must be used within LoadingProvider');
  return ctx;
}