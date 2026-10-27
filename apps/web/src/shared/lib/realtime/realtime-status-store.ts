import { create } from "zustand";

/** État de la connexion temps réel, affiché par l'interface (indicateur « en direct »). */
export type RealtimeStatus = "idle" | "connecting" | "connected" | "disconnected";

export const useRealtimeStatusStore = create<{ status: RealtimeStatus }>()(() => ({
  status: "idle",
}));

export function setRealtimeStatus(status: RealtimeStatus): void {
  useRealtimeStatusStore.setState({ status });
}
