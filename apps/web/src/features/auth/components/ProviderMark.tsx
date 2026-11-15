/**
 * Le logo officiel de chaque fournisseur, en couleur (demande du 14/11/2026, ADR-077), dans une
 * même tuile de 40 px (fond blanc, filet gris, coins de 4 px) : celle du bouton « G seul » de Google,
 * dont l'image est reprise telle quelle de son kit officiel (Google ne permet pas de redessiner ni
 * de changer la taille du « G »). Microsoft : son logo officiel aux quatre couleurs ; Facebook
 * (#0866FF) et X (#000000) : tracés Simple Icons 13.21.0 (CC0), couleurs de leur charte. Crédits
 * dans Sources. Décoratifs : le bouton porte le nom (« Continuer avec Google »).
 */

/** La tuile du kit Google : on la reproduit pour les trois autres, pour quatre boutons pareils. */
const TILE =
  "inline-flex size-10 shrink-0 items-center justify-center rounded-[4px] border border-[#747775] bg-white";

const FACEBOOK =
  "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z";
const X =
  "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z";

function GoogleMark() {
  return (
    <img
      src="/media/auth/providers/google-40.png"
      srcSet="/media/auth/providers/google-40.png 1x, /media/auth/providers/google-80.png 2x, /media/auth/providers/google-120.png 3x"
      alt=""
      width={40}
      height={40}
      className="block size-10 shrink-0"
    />
  );
}

function MicrosoftMark() {
  // Le logo officiel (kit « Sign in with Microsoft ») : quatre carrés de 9, séparés de 1
  return (
    <span aria-hidden="true" className={TILE}>
      <svg viewBox="0 0 21 21" width={20} height={20} focusable="false">
        <rect x="1" y="1" width="9" height="9" fill="#f25022" />
        <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
        <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
        <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
      </svg>
    </span>
  );
}

function SimpleMark({ path, color }: { path: string; color: string }) {
  return (
    <span aria-hidden="true" className={TILE}>
      <svg viewBox="0 0 24 24" width={20} height={20} focusable="false">
        <path d={path} fill={color} />
      </svg>
    </span>
  );
}

/** Le logo d'un fournisseur connu ; rien pour les autres (Apple, fournisseur de test). */
export function ProviderMark({ code }: { code: string }) {
  switch (code) {
    case "google":
      return <GoogleMark />;
    case "microsoft":
      return <MicrosoftMark />;
    case "facebook":
      return <SimpleMark path={FACEBOOK} color="#0866FF" />;
    case "x":
      return <SimpleMark path={X} color="#000000" />;
    default:
      return null;
  }
}
