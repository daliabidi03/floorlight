import type { ReactNode } from "react";

import { CardHeadingLevelContext } from "@/shared/ui/card-heading-level";

interface ProfileSectionProps {
  /** L'ancre de la section (« /profile#securite ») : les notifications de sécurité y mènent. */
  id: string;
  title: string;
  children: ReactNode;
}

/** Une section de Mon profil : un titre, puis ses cartes, dont les titres passent au niveau 3. */
export function ProfileSection({ id, title, children }: ProfileSectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-titre`} className="flex scroll-mt-24 flex-col gap-4">
      <h2 id={`${id}-titre`} className="font-display text-xl">
        {title}
      </h2>
      <CardHeadingLevelContext value={3}>{children}</CardHeadingLevelContext>
    </section>
  );
}
