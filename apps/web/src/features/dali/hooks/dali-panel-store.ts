import { create } from "zustand";

interface DaliPanelState {
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
}

/**
 * Le panneau de Dali, ouvert ou fermé (EXT-119) : il s'ouvre depuis la barre du haut ou depuis
 * l'en-tête de la page ; les deux boutons ouvrent le même panneau, sur la même conversation.
 */
export const useDaliPanelStore = create<DaliPanelState>((set) => ({
  isOpen: false,
  setOpen: (isOpen) => {
    set({ isOpen });
  },
}));
