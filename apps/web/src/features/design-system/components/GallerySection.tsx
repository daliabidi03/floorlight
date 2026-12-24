import { type ReactNode, useId } from "react";

interface GallerySectionProps {
  /** L'ancre du sommaire. */
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}

/** Section de la page /design : un titre, à quoi sert l'élément, puis ses variantes. */
export function GallerySection({ id, title, description, children }: GallerySectionProps) {
  const titleId = useId();
  return (
    <section id={id} aria-labelledby={titleId} className="scroll-mt-32 border-t border-border pt-8">
      <h2 id={titleId} className="text-xl">
        {title}
      </h2>
      <p className="mt-1 max-w-3xl text-sm text-text-muted">{description}</p>
      <div className="mt-6">{children}</div>
    </section>
  );
}
