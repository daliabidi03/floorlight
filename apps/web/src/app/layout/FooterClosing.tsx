import { revealProps } from "@/features/home/utils/reveal";

/** La phrase du bandeau : le nom du projet dit en français (« floor light »). */
export const CLOSING_PHRASE = "En pleine lumière";

const PHOTO = "/media/pied-de-page/fronton-nyse-nuit";
const PHOTO_WIDTHS = [960, 1600, 2400] as const;

function sourceSet(extension: "avif" | "webp"): string {
  return PHOTO_WIDTHS.map(
    (width) => `${PHOTO}-${String(width)}.${extension} ${String(width)}w`,
  ).join(", ");
}

/**
 * Le bandeau final du pied de page (EXT-92) : « En pleine lumière » en grandes capitales, justifiée
 * sur toute la largeur, devant la façade du New York Stock Exchange éclairée la nuit. La photo est
 * décorative (créditée dans Sources), passée en noir et blanc et assombrie dans le fichier même :
 * son pixel le plus clair (gris 96) laisse au texte ivoire un contraste de 5,9:1. Elle n'est
 * chargée qu'à l'approche (`loading="lazy"`) ; le fond nuit la remplace tant qu'elle manque.
 */
export function FooterClosing() {
  return (
    <div
      className="footer-closing relative isolate overflow-hidden bg-[var(--d-night)]"
      data-view=""
    >
      <picture>
        <source type="image/avif" srcSet={sourceSet("avif")} sizes="100vw" />
        <img
          src={`${PHOTO}-1600.webp`}
          srcSet={sourceSet("webp")}
          sizes="100vw"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          width={1600}
          height={400}
          className="footer-closing__photo absolute inset-0 -z-10 size-full object-cover object-[50%_35%]"
        />
      </picture>
      <div className="public-frame py-[clamp(2.75rem,8vw,7rem)]">
        <p
          lang="fr"
          {...revealProps(2)}
          className="font-display text-[clamp(1.25rem,6vw,5.75rem)] leading-none font-light tracking-[0.16em] whitespace-nowrap text-[var(--d-night-ink)] uppercase [text-align-last:justify] text-justify"
        >
          {CLOSING_PHRASE}
        </p>
      </div>
    </div>
  );
}
