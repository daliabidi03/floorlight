import { RotateCcw } from "lucide-react";
import { useState } from "react";

import { formatAmount } from "@/shared/i18n/currencies";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";
import { AnimatedNumber } from "@/shared/ui/motion/AnimatedNumber";
import { ChartReveal } from "@/shared/ui/motion/ChartReveal";
import { DURATION, EASE, STAGGER_STEP } from "@/shared/ui/motion/motion-tokens";
import { PriceFlash, type PriceMove } from "@/shared/ui/motion/PriceFlash";
import { Reveal } from "@/shared/ui/motion/Reveal";
import { Stagger, StaggerItem } from "@/shared/ui/motion/Stagger";
import { Skeleton } from "@/shared/ui/Skeleton";

const DURATIONS = [
  { name: "Rapide", value: DURATION.fast, usage: "survol, pression d'un bouton, focus" },
  {
    name: "Standard",
    value: DURATION.standard,
    usage: "apparition d'un élément, changement d'état",
  },
  { name: "Ample", value: DURATION.ample, usage: "transition de page, graphique, compteur" },
];

const CURVES = [
  { name: "standard", usage: "mouvement dans l'écran" },
  { name: "enter", usage: "ce qui arrive : décélère" },
  { name: "exit", usage: "ce qui part : accélère" },
  { name: "emphasized", usage: "pièce maîtresse, graphique qui se dessine" },
] as const;

/** Courbe d'illustration (12 points), dessinée par la révélation de graphique. */
const EXAMPLE_CURVE =
  "0,60 20,52 40,56 60,40 80,44 100,30 120,34 140,22 160,26 180,14 200,18 220,8";

const EXAMPLE_AMOUNTS = ["99983.14", "102450.75"] as const;

const usd = (value: string) => formatAmount(value, "USD");

/**
 * Système de mouvement (docs/02 §8 bis) : ses tokens et chaque composant partagé, rejouables.
 * Les valeurs sont des exemples d'illustration, signalés comme tels.
 */
export function MotionGallery() {
  const [replay, setReplay] = useState(0);
  const [amountIndex, setAmountIndex] = useState(0);
  const [flash, setFlash] = useState<{ move: PriceMove; token: number }>({
    move: "unchanged",
    token: 0,
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <table className="w-full text-sm">
          <caption className="mb-2 text-left font-medium text-text">Durées</caption>
          <tbody>
            {DURATIONS.map((duration) => (
              <tr key={duration.name} className="border-t border-border">
                <th scope="row" className="py-2 text-left font-normal">
                  {duration.name}
                </th>
                <td className="py-2 text-right font-numeric">
                  {String(Math.round(duration.value * 1000))} ms
                </td>
                <td className="py-2 pl-4 text-text-muted">{duration.usage}</td>
              </tr>
            ))}
            <tr className="border-t border-border">
              <th scope="row" className="py-2 text-left font-normal">
                Cascade
              </th>
              <td className="py-2 text-right font-numeric">
                {String(Math.round(STAGGER_STEP * 1000))} ms
              </td>
              <td className="py-2 pl-4 text-text-muted">écart entre deux éléments d'une liste</td>
            </tr>
          </tbody>
        </table>
        <table className="w-full text-sm">
          <caption className="mb-2 text-left font-medium text-text">Courbes nommées</caption>
          <tbody>
            {CURVES.map((curve) => (
              <tr key={curve.name} className="border-t border-border">
                <th scope="row" className="py-2 text-left font-normal">
                  --ease-{curve.name}
                </th>
                <td className="py-2 text-right font-numeric text-xs">
                  {EASE[curve.name].join(" · ")}
                </td>
                <td className="py-2 pl-4 text-text-muted">{curve.usage}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          size="sm"
          icon={<RotateCcw size={16} aria-hidden="true" />}
          onClick={() => {
            setReplay(replay + 1);
          }}
        >
          Rejouer les apparitions
        </Button>
        <DataBadge kind="editorial" />
      </div>
      <div key={replay} className="grid gap-4 lg:grid-cols-3">
        <Reveal className="rounded-card border border-border bg-surface-1 p-5">
          <p className="text-sm font-medium">Apparition</p>
          <p className="mt-1 text-sm text-text-muted">
            Fondu et montée de 8 px : le bloc ne change jamais de place.
          </p>
        </Reveal>
        <div className="rounded-card border border-border bg-surface-1 p-5">
          <p className="text-sm font-medium">Cascade</p>
          <Stagger as="ul" label="Exemple de cascade" className="mt-2 flex flex-col gap-1 text-sm">
            {["Valeur", "Performance", "Risque", "Actualités"].map((item) => (
              <StaggerItem key={item} as="li" className="rounded-field bg-surface-2 px-2 py-1">
                {item}
              </StaggerItem>
            ))}
          </Stagger>
        </div>
        <figure className="rounded-card border border-border bg-surface-1 p-5">
          <figcaption className="text-sm font-medium">Graphique qui se dessine</figcaption>
          <ChartReveal className="mt-3">
            <svg viewBox="0 0 220 64" className="h-16 w-full" aria-hidden="true">
              <polyline
                points={EXAMPLE_CURVE}
                fill="none"
                stroke="var(--chart-1)"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </ChartReveal>
        </figure>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-5">
          <p className="text-sm font-medium">Compteur numérique</p>
          <AnimatedNumber
            value={EXAMPLE_AMOUNTS[amountIndex] ?? EXAMPLE_AMOUNTS[0]}
            format={usd}
            decimals={2}
            className="font-numeric text-xl"
          />
          <div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setAmountIndex(amountIndex === 0 ? 1 : 0);
              }}
            >
              Changer la valeur
            </Button>
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-5">
          <p className="text-sm font-medium">Flash d'un prix</p>
          <PriceFlash
            move={flash.move}
            token={flash.token}
            className="w-fit px-1 font-numeric text-xl"
          >
            {flash.move === "down" ? "91,20" : "91,30"}
          </PriceFlash>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setFlash({ move: "up", token: flash.token + 1 });
              }}
            >
              Faire monter
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setFlash({ move: "down", token: flash.token + 1 });
              }}
            >
              Faire baisser
            </Button>
          </div>
        </div>
        <div
          aria-busy="true"
          className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-5"
        >
          <p className="text-sm font-medium">Chargement</p>
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-4 w-full" />
        </div>
      </div>

      <p className="max-w-3xl text-sm text-text-muted">
        Moins d'animations demandé par le système (prefers-reduced-motion) : plus aucun déplacement
        ni reflet, un fondu de 120 ms seulement ; le flash des prix et le défilement du bandeau
        s'arrêtent. Aucune animation ne retarde une action : un bouton répond dès le clic.
      </p>
    </div>
  );
}
