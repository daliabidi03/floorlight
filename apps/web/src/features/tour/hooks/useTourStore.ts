import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** En pause, elle se reprend à la même étape, même après un rechargement. */
export type TourStatus = "idle" | "running" | "paused" | "done";

interface TourState {
  status: TourStatus;
  stepIndex: number;
  /** Le mode démonstration de la soutenance enchaîne les étapes tout seul. */
  isDemo: boolean;
  /** La proposition de la première connexion a déjà été vue. */
  hasSeenInvitation: boolean;
  start: (isDemo: boolean) => void;
  resume: () => void;
  pause: () => void;
  goTo: (stepIndex: number) => void;
  finish: () => void;
  dismissInvitation: () => void;
}

export const TOUR_STORAGE_KEY = "floorlight.tour";

export const useTourStore = create<TourState>()(
  persist(
    (set) => ({
      status: "idle",
      stepIndex: 0,
      isDemo: false,
      hasSeenInvitation: false,
      start: (isDemo) => {
        set({ status: "running", stepIndex: 0, isDemo, hasSeenInvitation: true });
      },
      resume: () => {
        set({ status: "running" });
      },
      pause: () => {
        set({ status: "paused", isDemo: false });
      },
      goTo: (stepIndex) => {
        set({ stepIndex });
      },
      finish: () => {
        set({ status: "done", stepIndex: 0, isDemo: false });
      },
      dismissInvitation: () => {
        set({ hasSeenInvitation: true });
      },
    }),
    {
      name: TOUR_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        status: state.status === "running" ? "paused" : state.status,
        stepIndex: state.stepIndex,
        hasSeenInvitation: state.hasSeenInvitation,
      }),
    },
  ),
);
