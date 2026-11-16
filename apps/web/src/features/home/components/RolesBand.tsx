import { revealProps } from "../utils/reveal";
import { BandRule } from "./BandRule";
import { Words } from "./Words";

/** La date des captures : prises sur les comptes de démonstration de la plateforme réelle. */
const CAPTURED_ON = "16/11/2026";
const STEP_MS = 90;
/** Les captures (1 440 × 900, réduites à 960 × 600) : leurs proportions réservent la place, sans décalage. */
const CAPTURE_WIDTH = 960;
const CAPTURE_HEIGHT = 600;

interface Profile {
  slug: string;
  name: string;
  verbs: [string, string, string];
  sentence: string;
}

/** Les quatre profils (EXT-128), dans l'ordre où l'on entre dans la salle. */
const PROFILES: Profile[] = [
  {
    slug: "apprenant",
    name: "Apprenant",
    verbs: ["Trader", "Apprendre", "Concourir"],
    sentence: "Son portefeuille virtuel, sa prochaine leçon et son rang dans l'Arène.",
  },
  {
    slug: "formateur",
    name: "Formateur",
    verbs: ["Enseigner", "Suivre", "Animer"],
    sentence: "Sa classe : qui avance, qui a besoin d'aide, quels concours sont ouverts.",
  },
  {
    slug: "analyste",
    name: "Analyste",
    verbs: ["Simuler", "Mesurer", "Tarifer"],
    sentence: "Le dernier stress test des banques tunisiennes et le dernier calcul actuariel.",
  },
  {
    slug: "administrateur",
    name: "Administrateur",
    verbs: ["Superviser", "Gérer", "Auditer"],
    sentence: "La santé de la plateforme, les comptes de chaque rôle et le journal d'audit.",
  },
];

/**
 * « Quatre profils, une seule salle » (EXT-128) : chaque rôle, la vraie capture de son tableau de
 * bord (compte de démonstration), trois verbes et une phrase. Aucun chiffre ajouté ici : ceux des
 * captures sont ceux que la plateforme affichait ce jour-là.
 */
export function RolesBand() {
  return (
    <section aria-labelledby="home-roles" className="d-band d-band--tint">
      <div className="d-band__inner">
        <BandRule />
        <Words
          as="h2"
          id="home-roles"
          className="d-title"
          parts={[{ text: "Quatre profils, une seule salle" }]}
        />
        <ul
          aria-label="Les quatre profils"
          className="mt-12 grid grid-cols-1 gap-x-10 gap-y-14 md:grid-cols-2"
        >
          {PROFILES.map((profile, index) => (
            <li key={profile.slug} className="flex flex-col gap-4" {...revealProps(index, STEP_MS)}>
              <figure className="flex flex-col gap-3">
                <img
                  src={`/images/roles/${profile.slug}.webp`}
                  alt={`Le tableau de bord du profil ${profile.name}, sur un compte de démonstration`}
                  width={CAPTURE_WIDTH}
                  height={CAPTURE_HEIGHT}
                  loading="lazy"
                  decoding="async"
                  className="h-auto w-full rounded-[18px] border border-[var(--d-rule)]"
                />
                <figcaption className="text-sm text-[var(--d-ink-muted)]">
                  {`Capture d'un compte de démonstration, le ${CAPTURED_ON}`}
                </figcaption>
              </figure>
              {/* Fluide : « Administrateur » tient dans 320 px, et garde sa taille sur grand écran */}
              <h3 className="font-display text-[clamp(1.75rem,7vw,2.75rem)] leading-tight">
                {profile.name}
              </h3>
              <ul
                className="flex flex-wrap gap-2"
                aria-label={`Ce que fait le profil ${profile.name}`}
              >
                {profile.verbs.map((verb) => (
                  <li key={verb} className="border border-[var(--d-rule)] px-3 py-1 text-sm">
                    {verb}
                  </li>
                ))}
              </ul>
              <p className="max-w-[46ch] text-lg">{profile.sentence}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
