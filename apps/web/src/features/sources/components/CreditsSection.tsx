import { LibraryAttributions } from "@/features/home/components/LibraryAttributions";
import { NAV_ART } from "@/app/layout/nav-art";
import { GALLERY_LABELS } from "@/features/profile/utils/avatar-gallery";
import {
  AUTH_VIDEO_URL,
  FLUENT_EMOJI_URL,
  FOOTER_PHOTO_URL,
  HERO_VIDEO_URL,
  HOME_PHOTO_URL,
  NYSE_PHOTO_URL,
} from "@/features/sources/utils/credits";

/** Les avatars de la galerie du profil (EXT-102), dans l'ordre de la galerie. */
const GALLERY_NAMES = Object.values(GALLERY_LABELS).join(", ").toLowerCase();

/** Le nom de chaque image de la barre, dans l'ordre des entrées (EXT-89). */
const NAV_ART_NAMES = Object.values(NAV_ART)
  .map((art) => art.name.toLowerCase())
  .join(", ");

import { ArchiveImageCredits } from "./ArchiveImageCredits";

/**
 * Les crédits (EXT-19) : ceux de la vidéo du premier écran, du logotype et des images d'archives
 * (EXT-64), puis les licences des
 * bibliothèques. La vidéo n'exige pas d'attribution (licence Pexels) : le crédit reste un choix.
 */
export function CreditsSection() {
  return (
    <section
      id="credits"
      aria-labelledby="credits-title"
      className="flex scroll-mt-24 flex-col gap-6"
    >
      <div className="flex max-w-3xl flex-col gap-2">
        <h2 id="credits-title" className="font-display text-2xl font-normal">
          Crédits
        </h2>
        <p className="text-text-muted">Ce que Floorlight doit aux autres, avec leurs licences.</p>
      </div>
      <dl className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2">
        <div className="flex flex-col gap-1 border-t border-border pt-4">
          <dt className="font-medium">Vidéo de la page d'accueil</dt>
          <dd className="text-text-muted">
            Le port de Hong Kong de nuit, par{" "}
            <a
              href={HERO_VIDEO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-4"
            >
              Lam Bill, sur Pexels
            </a>
            . Licence Pexels : usage gratuit, modification permise.
          </dd>
        </div>
        <div className="flex flex-col gap-1 border-t border-border pt-4">
          <dt className="font-medium">Vidéo de la connexion et de l'inscription</dt>
          <dd className="text-text-muted">
            Un carnet d'ordres sur un écran de marché, par{" "}
            <a
              href={AUTH_VIDEO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-4"
            >
              Tima Miroshnichenko, sur Pexels
            </a>
            . Licence Pexels : usage gratuit. Décorative : ses chiffres ne sont pas des données.
          </dd>
        </div>
        <div className="flex flex-col gap-1 border-t border-border pt-4">
          <dt className="font-medium">Photo de l'ouverture de la page d'accueil</dt>
          <dd className="text-text-muted">
            Des papiers de cotation, une loupe et des lunettes, par{" "}
            <a
              href={HOME_PHOTO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-4"
            >
              Kindel Media, sur Pexels
            </a>
            . Licence Pexels : usage gratuit, modification permise. Retouchée : marques floutées,
            tons réchauffés et éclaircis.
          </dd>
        </div>
        <div className="flex flex-col gap-1 border-t border-border pt-4">
          <dt className="font-medium">Photo de l'étage « Quatre marchés »</dt>
          <dd className="text-text-muted">
            Agents de change sur le parquet du New York Stock Exchange, 26/09/1963, par Thomas J.
            O'Halloran (U.S. News &amp; World Report),{" "}
            <a
              href={NYSE_PHOTO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-4"
            >
              Bibliothèque du Congrès, via Wikimedia Commons
            </a>
            . Domaine public. Recadrée au format 4:5.
          </dd>
        </div>
        <div className="flex flex-col gap-1 border-t border-border pt-4">
          <dt className="font-medium">Photo du bandeau « En pleine lumière »</dt>
          <dd className="text-text-muted">
            La façade du New York Stock Exchange éclairée la nuit, 03/12/2008, par{" "}
            <a
              href={FOOTER_PHOTO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-4"
            >
              Georgio, via Wikimedia Commons
            </a>
            . Licence{" "}
            <a
              href="https://creativecommons.org/licenses/by/2.0/deed.fr"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-4"
            >
              CC BY 2.0
            </a>
            . Recadrée, passée en noir et blanc et assombrie.
          </dd>
        </div>
        <div className="flex flex-col gap-1 border-t border-border pt-4">
          <dt className="font-medium">Images de la barre latérale de l'application</dt>
          <dd className="text-text-muted">
            <a
              href={FLUENT_EMOJI_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-4"
            >
              Fluent Emoji, de Microsoft
            </a>{" "}
            (en 3D), licence MIT : {NAV_ART_NAMES}.
          </dd>
        </div>
        <div className="flex flex-col gap-1 border-t border-border pt-4">
          <dt className="font-medium">Avatars du profil</dt>
          <dd className="text-text-muted">
            <a
              href={FLUENT_EMOJI_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-4"
            >
              Fluent Emoji, de Microsoft
            </a>{" "}
            (en 3D), licence MIT, réduits à 128 px : {GALLERY_NAMES}.
          </dd>
        </div>
        <div className="flex flex-col gap-1 border-t border-border pt-4">
          <dt className="font-medium">Marques des boutons de connexion</dt>
          <dd className="text-text-muted">
            Logos officiels, en couleur : Google, image du bouton « G » de son{" "}
            <a
              href="https://developers.google.com/identity/branding-guidelines"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-4"
            >
              kit de marque
            </a>
            , telle quelle ; Microsoft, logo de son{" "}
            <a
              href="https://learn.microsoft.com/en-us/entra/identity-platform/howto-add-branding-in-apps"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-4"
            >
              guide « Sign in with Microsoft »
            </a>
            ; Facebook et X, tracés de{" "}
            <a
              href="https://simpleicons.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-4"
            >
              Simple Icons
            </a>{" "}
            (licence CC0) aux couleurs de leur charte. Chaque marque appartient à son entreprise et
            ne sert qu'à nommer son bouton.
          </dd>
        </div>
        <div className="flex flex-col gap-1 border-t border-border pt-4">
          <dt className="font-medium">Logotype</dt>
          <dd className="text-text-muted">Dessiné d'après Sora, licence SIL Open Font 1.1.</dd>
        </div>
      </dl>
      {/* Hors de la liste de définitions : un titre et une liste n'y ont pas leur place (axe) */}
      <ArchiveImageCredits />
      <LibraryAttributions />
    </section>
  );
}
