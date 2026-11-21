import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { Card } from "@/shared/ui/Card";
import type { CardIconTone } from "@/shared/ui/icon-tones";
import { Skeleton } from "@/shared/ui/Skeleton";

/** Un chiffre d'un aperçu, déjà écrit (format fr-FR, unité comprise). */
export interface PreviewFigure {
  label: string;
  value: string;
}

/**
 * Un aperçu d'onglet dans l'Aperçu de la fiche (EXT-230) : deux ou trois chiffres lus dans les
 * mêmes données que l'onglet (le passage à l'onglet ne redemande rien), une ligne au plus, et le
 * lien « Voir l'onglet ». L'aperçu résume ; le détail reste dans l'onglet.
 */
export function OverviewPreviewCard({
  title,
  icon,
  iconTone = "info",
  tab,
  isLoading,
  problem,
  figures,
  note,
}: {
  title: string;
  icon: ReactNode;
  iconTone?: CardIconTone;
  /** La valeur de l'onglet dans l'adresse (`?onglet=`). */
  tab: string;
  isLoading: boolean;
  /** Pourquoi rien ne s'affiche (erreur, donnée absente), dit tel quel. */
  problem: string | null;
  figures: readonly PreviewFigure[];
  note?: ReactNode;
}) {
  return (
    <Card title={title} icon={icon} iconTone={iconTone} className="flex h-full flex-col">
      <div className="flex flex-1 flex-col gap-3">
        {isLoading && <Skeleton className="h-16 w-full" />}
        {!isLoading && problem !== null && <p className="text-sm text-text-muted">{problem}</p>}
        {!isLoading && problem === null && figures.length > 0 && (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {figures.map((figure) => (
              <div key={figure.label} className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-xs text-text-muted">{figure.label}</dt>
                <dd className="font-numeric text-text">{figure.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {!isLoading && problem === null && note !== undefined && (
          <div className="text-sm text-text-muted">{note}</div>
        )}
        <Link
          to={{ search: `?onglet=${tab}` }}
          className="mt-auto inline-flex w-fit items-center gap-1 text-sm font-medium text-accent-text underline-offset-4 hover:underline"
        >
          Voir l'onglet
          <span className="sr-only"> {title}</span>
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </Card>
  );
}
