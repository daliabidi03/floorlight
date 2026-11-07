import { useSearchParams } from "react-router";

const TAB_PARAMETER = "onglet";

/**
 * L'onglet d'un écran, gardé dans l'adresse (`?onglet=graphique`) : il survit au rechargement et se
 * partage. Une valeur inconnue, ou un onglet interdit au compte, ouvre le premier.
 */
export function useUrlTab<Tab extends string>(tabs: readonly Tab[]): [Tab, (next: string) => void] {
  const [params, setParams] = useSearchParams();
  const requested = params.get(TAB_PARAMETER);
  const first = tabs[0];
  if (first === undefined) {
    throw new Error("un écran à onglets en a au moins un");
  }
  const tab = tabs.find((candidate) => candidate === requested) ?? first;
  const select = (next: string) => {
    setParams(
      (current) => {
        const search = new URLSearchParams(current);
        search.set(TAB_PARAMETER, next);
        return search;
      },
      { replace: true },
    );
  };
  return [tab, select];
}
