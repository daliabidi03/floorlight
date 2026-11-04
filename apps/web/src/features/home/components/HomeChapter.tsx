import type { ReactNode, Ref } from "react";

import { MaskReveal } from "@/shared/ui/motion/MaskReveal";
import { Parallax } from "@/shared/ui/motion/Parallax";
import { Reveal } from "@/shared/ui/motion/Reveal";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { type ChapterId, chapterOf } from "../utils/chapters";

interface HomeChapterProps {
  id: ChapterId;
  /** Ce que le chapitre explique, en deux ou trois phrases. */
  lead: ReactNode;
  /** La phrase à retenir. */
  takeaway: ReactNode;
  /** Démonstration en pleine largeur, sous le texte (un chemin en étapes, un schéma). */
  isWide?: boolean;
  sectionRef?: Ref<HTMLElement>;
  children: ReactNode;
}

function ChapterTitle({ id }: { id: ChapterId }) {
  const { number, title } = chapterOf(id);
  return (
    <>
      <Parallax distance={24}>
        <span
          aria-hidden="true"
          className="chapter-number block font-numeric text-[clamp(4.5rem,11vw,10rem)] leading-none font-medium"
        >
          {number}
        </span>
      </Parallax>
      <p className="mt-2 font-numeric text-xs tracking-widest text-accent-text uppercase">
        Chapitre {number}
      </p>
      <MaskReveal
        as="h2"
        id={`${id}-title`}
        text={title}
        className="mt-2 font-display text-[clamp(2.25rem,4.6vw,4.5rem)] leading-[1.06] font-extralight tracking-[-0.035em] text-balance"
      />
    </>
  );
}

function ChapterLead({ lead, takeaway }: { lead: ReactNode; takeaway: ReactNode }) {
  return (
    <>
      <Reveal isOnView className="flex flex-col gap-3 text-base text-text-muted">
        {lead}
      </Reveal>
      <TakeawayLine>{takeaway}</TakeawayLine>
    </>
  );
}

/**
 * Un chapitre du récit (ADR-015 D1) : un grand numéro qui glisse en parallaxe (décoratif), le
 * titre révélé par masque, ce qu'il explique et la phrase à retenir, puis sa démonstration. Sur
 * grand écran, le texte reste en place pendant que la démonstration défile à côté ; une
 * démonstration large passe sous le texte, sur toute la largeur.
 */
export function HomeChapter({
  id,
  lead,
  takeaway,
  isWide = false,
  sectionRef,
  children,
}: HomeChapterProps) {
  return (
    <section
      id={id}
      ref={sectionRef}
      aria-labelledby={`${id}-title`}
      tabIndex={-1}
      className="scroll-mt-20 border-t border-border py-20 outline-none md:py-28"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 md:px-6 lg:grid-cols-12 lg:gap-12">
        {isWide ? (
          <>
            <header className="lg:col-span-5">
              <ChapterTitle id={id} />
            </header>
            <div className="flex flex-col lg:col-span-7 lg:self-end">
              <ChapterLead lead={lead} takeaway={takeaway} />
            </div>
            <div className="lg:col-span-12">{children}</div>
          </>
        ) : (
          <>
            <header className="lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
              <ChapterTitle id={id} />
              <div className="mt-6">
                <ChapterLead lead={lead} takeaway={takeaway} />
              </div>
            </header>
            <div className="lg:col-span-7">{children}</div>
          </>
        )}
      </div>
    </section>
  );
}
