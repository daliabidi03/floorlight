import { config } from "zod/v4/core";

/**
 * zod teste au premier schéma d'objet si `new Function` est permis ; l'essai est rattrapé, mais la
 * politique de sécurité du contenu (script-src 'self') le signale comme une violation sur chaque
 * page qui a un formulaire (AUD-35). `jitless` saute ce test : zod valide sans code généré.
 */
config({ jitless: true });
