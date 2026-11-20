import { create } from "zustand";

export type ToastTone = "info" | "success" | "warning" | "error";

export interface ToastAction {
  label: string;
  onSelect: () => void;
}

export interface ToastMessage {
  id: number;
  title: string;
  description?: string;
  tone: ToastTone;
  /** Un geste proposé (« Voir les résultats ») : un bouton dans la notification. */
  action?: ToastAction;
}

interface ToastState {
  toasts: ToastMessage[];
  notify: (toast: Omit<ToastMessage, "id">) => void;
  dismiss: (id: number) => void;
}

let nextToastId = 1;

/** File des notifications affichées par <Toaster /> ; n'importe quel écran peut appeler notify(). */
export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  notify: (toast) => {
    const id = nextToastId++;
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));
  },
  dismiss: (id) => {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
  },
}));
