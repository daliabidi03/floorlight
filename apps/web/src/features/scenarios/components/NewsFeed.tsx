import { Link } from "react-router";

import { formatPercent } from "@/shared/i18n/format";
import type { ScenarioRunResponse } from "@/shared/lib/api/generated/market-engine";
import { ARCHIVE_IMAGES } from "@/shared/lib/archive-images";
import { ArchivePicture } from "@/shared/ui/ArchivePicture";
import { Card } from "@/shared/ui/Card";

import { phaseStories } from "../utils/phase-story";
import { scenarioImage } from "../utils/scenario-images";
import { liquidityText } from "../utils/scenario-text";

const IMAGE_SIZE = 72;

function changeClass(change: number): string {
  if (change > 0) {
    return "text-gain-text";
  }
  return change < 0 ? "text-loss-text" : "text-text-muted";
}

/**
 * Ce qui s'est passé et pourquoi (EXT-82) : la situation de départ, puis chaque phase commencée,
 * la plus récente en haut, avec sa nouvelle, son mécanisme et ce qu'elle a fait à chaque actif.
 * Rien des phases à venir (ADR-025 D3).
 */
export function NewsFeed({ run }: { run: ScenarioRunResponse }) {
  const stories = phaseStories(run);
  const image = scenarioImage(run.scenario.code);
  return (
    <Card isContent title="Ce qui s'est passé et pourquoi" headingLevel={2}>
      <figure className="mb-4 flex items-center gap-3">
        <ArchivePicture slug={image} size={IMAGE_SIZE} />
        <figcaption className="text-xs text-text-muted">
          {ARCHIVE_IMAGES[image].alt} {ARCHIVE_IMAGES[image].licence},{" "}
          <Link to="/sources#credits" className="underline underline-offset-4">
            crédits
          </Link>
          .
        </figcaption>
      </figure>
      <ol className="flex flex-col gap-4" aria-label="Phases de la partie, la plus récente en haut">
        {stories.map((story) => (
          <li
            key={story.firstSession}
            className={`flex flex-col gap-2 rounded-card border p-3 text-sm ${story.isCurrent ? "border-accent" : "border-border"}`}
          >
            <p className="font-medium text-text">
              Séance {story.firstSession} : {story.title}
              {story.isCurrent && <span className="ml-2 text-xs text-accent-text">en cours</span>}
            </p>
            <p>
              <span className="font-medium">Ce qui s&apos;est passé. </span>
              {story.headline}
            </p>
            {story.why !== "" && (
              <p>
                <span className="font-medium">Pourquoi. </span>
                {story.why}
              </p>
            )}
            {story.effects.length > 0 && (
              <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Effet de la phase">
                {story.effects.map((effect) => (
                  <li key={effect.asset}>
                    {effect.name}{" "}
                    <span className={`font-numeric ${changeClass(effect.change)}`}>
                      {formatPercent(effect.change)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {story.liquidityFactor > 1 && (
              <p className="text-text-muted">Liquidité : {liquidityText(story.liquidityFactor)}.</p>
            )}
          </li>
        ))}
        <li className="flex flex-col gap-1 rounded-card border border-border p-3 text-sm">
          <p className="font-medium">Au départ</p>
          <p>{run.scenario.context}</p>
        </li>
      </ol>
    </Card>
  );
}
