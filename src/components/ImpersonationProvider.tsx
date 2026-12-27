'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { ImpersonationState } from '@/lib/types';

const STORAGE_KEY = 'homeey-impersonation';

interface ImpersonationContextValue {
  impersonation: ImpersonationState | null;
  setImpersonation: (state: ImpersonationState | null) => void;
  clearImpersonation: () => void;
}

const ImpersonationContext = createContext<ImpersonationContextValue>({
  impersonation: null,
  setImpersonation: () => {},
  clearImpersonation: () => {},
});

export function ImpersonationProvider({ children }: { children: ReactNode }) {
  const [impersonation, setState] = useState<ImpersonationState | null>(null);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ImpersonationState;
        if (parsed?.target?.username) {
          setState(parsed);
        }
      }
    } catch {
      // ignore corrupted sessionStorage
    }
  }, []);

  const setImpersonation = useCallback((next: ImpersonationState | null) => {
    setState(next);
    try {
      if (next) {
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } else {
        window.sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const clearImpersonation = useCallback(() => {
    setImpersonation(null);
  }, [setImpersonation]);

  return (
    <ImpersonationContext.Provider
      value={{ impersonation, setImpersonation, clearImpersonation }}
    >
      {children}
    </ImpersonationContext.Provider>
  );
}

export function useImpersonation() {
  return useContext(ImpersonationContext);
}
