import { useState, useEffect, useCallback } from 'react';

interface AlertModalState {
  message: string;
  type: 'success' | 'error' | 'info' | 'confirm';
  onConfirm?: () => void;
  promptDefault?: string;
  onPrompt?: (value: string) => void;
}

let alertModalFn: ((state: AlertModalState) => void) | null = null;

export function showAlertModal(message: string, type: 'success' | 'error' | 'info' = 'info') {
  if (alertModalFn) {
    alertModalFn({ message, type });
  }
}

export function confirmModal(message: string, onConfirm: () => void) {
  if (alertModalFn) {
    alertModalFn({ message, type: 'confirm', onConfirm });
  }
}

export function promptModal(label: string, defaultValue: string, onPrompt: (value: string) => void) {
  if (alertModalFn) {
    alertModalFn({ message: label, promptDefault: defaultValue, type: 'confirm', onPrompt });
  }
}

export default function AlertModal() {
  const [state, setState] = useState<AlertModalState | null>(null);
  const [promptValue, setPromptValue] = useState('');

  useEffect(() => {
    alertModalFn = (next) => {
      setPromptValue(next.type === 'confirm' && next.onPrompt ? (next.promptDefault ?? next.message) : '');
      setState(next);
    };
    return () => { alertModalFn = null; };
  }, []);

  const close = useCallback(() => setState(null), []);

  if (!state) return null;

  const isConfirm = state.type === 'confirm';
  const textColor = state.type === 'success' ? '#155724' : state.type === 'error' ? '#721c24' : state.type === 'confirm' ? '#0c5460' : '#0c5460';
  const bgColor = state.type === 'success' ? '#d4edda' : state.type === 'error' ? '#f8d7da' : state.type === 'confirm' ? '#fff3cd' : '#d1ecf1';
  const icon = state.type === 'success' ? '✅' : state.type === 'error' ? '❌' : state.type === 'confirm' ? '⚠️' : 'ℹ️';
  const title = state.type === 'success' ? 'Success' : state.type === 'error' ? 'Error' : state.type === 'confirm' ? 'Please Confirm' : 'Notice';

  const handleConfirm = () => {
    if (state.onConfirm) state.onConfirm();
    close();
  };

  const handlePromptSubmit = () => {
    if (state.onPrompt && promptValue.trim()) state.onPrompt(promptValue.trim());
    close();
  };

  return (
    <div className="modal-overlay" onClick={close} style={{ zIndex: 10000 }}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <h3>{icon} {title}</h3>
          <button className="modal-close" onClick={close}>×</button>
        </div>
        <div className="modal-body" style={{ padding: '24px 22px' }}>
          {state.onPrompt ? (
            <div>
              <label style={{ display: 'block', fontSize: 14, fontWeight: 500, marginBottom: 8 }}>{state.message}</label>
              <input
                type="text"
                className="filter-input"
                style={{ width: '100%' }}
                value={promptValue}
                onChange={(e) => setPromptValue(e.target.value)}
                autoFocus
              />
            </div>
          ) : isConfirm && state.onConfirm ? (
            <p style={{
              fontSize: 15,
              lineHeight: 1.5,
              margin: 0,
              padding: '12px 16px',
              background: bgColor,
              color: textColor,
              borderRadius: 8,
              textAlign: 'center',
            }}>
              {state.message}
            </p>
          ) : (
            <p style={{
              fontSize: 15,
              lineHeight: 1.5,
              margin: 0,
              padding: '12px 16px',
              background: bgColor,
              color: textColor,
              borderRadius: 8,
              textAlign: 'center',
            }}>
              {state.message}
            </p>
          )}
        </div>
        <div style={{ padding: '12px 22px 18px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'center', gap: 8 }}>
          {isConfirm && state.onConfirm ? (
            <>
              <button className="btn" onClick={close}>Cancel</button>
              <button className="btn btn-danger" onClick={handleConfirm}>Confirm</button>
            </>
          ) : state.onPrompt ? (
            <>
              <button className="btn" onClick={close}>Cancel</button>
              <button className="btn btn-primary" onClick={handlePromptSubmit}>OK</button>
            </>
          ) : (
            <button className="btn btn-primary" onClick={close} style={{ minWidth: 100 }}>
              OK
            </button>
          )}
        </div>
      </div>
    </div>
  );
}