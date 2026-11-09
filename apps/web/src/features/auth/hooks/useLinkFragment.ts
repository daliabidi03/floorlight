import { useState } from "react";

/**
 * Les paramètres placés après « # » dans l'adresse (ticket du retour d'un fournisseur, issue de la
 * connexion) : le navigateur ne les envoie jamais au serveur web. Lus une fois, puis retirés de la
 * barre d'adresse et de l'historique.
 */
export function useLinkFragment(): URLSearchParams {
  const [fragment] = useState(readAndForgetFragment);
  return fragment;
}

function readAndForgetFragment(): URLSearchParams {
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  if (window.location.hash !== "") {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }
  return fragment;
}
