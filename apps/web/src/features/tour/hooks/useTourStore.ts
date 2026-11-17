import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** En pause, elle se reprend à la même étape, même après un rechargement. */
export type TourStatus = "idle" | "running" | "paused" | "done";

interface TourState {
  status: TourStatus;
  stepIndex: number;
  /** Le mode démonstration de la soutenance enchaîne les étapes tout seul. */
  isDemo: boolean;
  /** Les comptes qui ont déjà vu la proposition de leur première connexion (EXT-125). */
  invitedAccounts: string[];
  start: (isDemo: boolean, accountId?: string) => void;
  resume: () => void;
  pause: () => void;
  goTo: (stepIndex: number) => void;
  finish: () => void;
  dismissInvitation: (accountId: string) => void;
}

/** Vrai si ce compte a déjà vu la proposition de la visite, dans ce navigateur. */
export function hasSeenInvitation(state: Pick<TourState, "invitedAccounts">, accountId: string) {
  return state.invitedAccounts.includes(accountId);
}

function withAccount(accounts: string[], accountId: string | undefined): string[] {
  return accountId === undefined || accounts.includes(accountId)
    ? accounts
    : [...accounts, accountId];
}

export const TOUR_STORAGE_KEY = "floorlight.tour";

export const useTourStore = create<TourState>()(
  persist(
    (set) => ({
      status: "idle",
      stepIndex: 0,
      isDemo: false,
      invitedAccounts: [],
      start: (isDemo, accountId) => {
        set((state) => ({
          status: "running",
          stepIndex: 0,
          isDemo,
          invitedAccounts: withAccount(state.invitedAccounts, accountId),
        }));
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
      dismissInvitation: (accountId) => {
        set((state) => ({ invitedAccounts: withAccount(state.invitedAccounts, accountId) }));
      },
    }),
    {
      name: TOUR_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        status: state.status === "running" ? "paused" : state.status,
        stepIndex: state.stepIndex,
        invitedAccounts: state.invitedAccounts,
      }),
    },
  ),
);
