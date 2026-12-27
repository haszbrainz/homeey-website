'use client';

import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';

type ToastTone = 'ok' | 'warning' | 'info' | 'danger';

interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue>({
  notify: () => {},
});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const toneStyles: Record<
    ToastTone,
    { bg: string; fg: string; Icon: typeof Info }
  > = {
    ok: { bg: 'var(--ok-bg)', fg: 'var(--ok-fg)', Icon: CheckCircle2 },
    warning: { bg: 'var(--warn-bg)', fg: 'var(--warn-fg)', Icon: AlertTriangle },
    info: { bg: 'var(--info-bg)', fg: 'var(--info-fg)', Icon: Info },
    danger: { bg: 'var(--danger-bg)', fg: 'var(--danger-fg)', Icon: XCircle },
  };

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 right-5 z-[500] flex max-w-sm flex-col gap-2.5"
      >
        {toasts.map((toast) => {
          const { bg, fg, Icon } = toneStyles[toast.tone];
          return (
            <div
              key={toast.id}
              className="animate-enter pointer-events-auto flex items-start gap-2.5 rounded-xl px-4 py-3 text-[13.5px] font-semibold"
              style={{
                backgroundColor: bg,
                color: fg,
                boxShadow: '0 4px 16px rgba(17, 24, 39, 0.12)',
              }}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
              <span className="flex-1 leading-snug">{toast.message}</span>
              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() => dismiss(toast.id)}
                className="rounded-md p-0.5 opacity-70 transition-opacity hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
