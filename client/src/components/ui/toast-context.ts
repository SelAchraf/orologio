import { createContext, useContext } from 'react';
import type { ToastInput } from './toast-store';

export type ToastApi = { show: (toast: ToastInput) => number; dismiss: (id: number) => void };

export const ToastContext = createContext<ToastApi | null>(null);

/** `const toast = useToast(); toast.show({ title, description, action })` */
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
