import { RotateCcw } from "lucide-react";
import { useState } from "react";

import { Button } from "@/shared/ui/Button";
import { Formula } from "@/shared/ui/Formula";
import { MaskReveal } from "@/shared/ui/motion/MaskReveal";
import { Parallax } from "@/shared/ui/motion/Parallax";
import { ScrollZoom } from "@/shared/ui/motion/ScrollZoom";
import { RangeField } from "@/shared/ui/RangeField";

/**
 * Le récit de la page d'accueil (ADR-015) : titre révélé par masque, parallaxe, zoom au défilement,
 * formule KaTeX et curseur, les mêmes composants que sur la page d'accueil.
 */
export function EditorialGallery() {
  const [replay, setReplay] = useState(0);
  const [volatility, setVolatility] = useState(20);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-3 rounded-card border border-border p-5">
        <p className="text-sm text-text-muted">Révélation par masque (MaskReveal)</p>
        <MaskReveal
          key={replay}
          as="p"
          text="Le prix, l'ordre, le risque."
          isImmediate
          className="font-display text-3xl leading-tight font-semibold"
        />
        <div>
          <Button
            variant="secondary"
            size="sm"
            icon={<RotateCcw size={16} aria-hidden="true" />}
            onClick={() => {
              setReplay(replay + 1);
            }}
          >
            Rejouer la révélation
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-3 rounded-card border border-border p-5">
        <p className="text-sm text-text-muted">
          Parallaxe et zoom au défilement : faites défiler la page (immobiles avec moins
          d'animations)
        </p>
        <div className="flex items-center gap-6">
          <Parallax distance={16}>
            <span
              aria-hidden="true"
              className="chapter-number font-numeric text-[4.5rem] leading-none"
            >
              01
            </span>
          </Parallax>
          <ScrollZoom className="flex-1">
            <div className="h-20 rounded-card border border-border bg-surface-2" />
          </ScrollZoom>
        </div>
      </div>
      <div className="flex flex-col gap-3 rounded-card border border-border p-5">
        <p className="text-sm text-text-muted">Formule (KaTeX, lue en MathML)</p>
        <Formula
          tex="\mathrm{VaR}_{95\,\%} = 1{,}645 \times \frac{\sigma}{\sqrt{252}} \times V"
          plainText="VaR 95 % = 1,645 × σ / √252 × V"
        />
      </div>
      <div className="flex flex-col gap-3 rounded-card border border-border p-5">
        <RangeField
          label="Volatilité annuelle"
          value={volatility}
          min={5}
          max={80}
          step={1}
          onChange={setVolatility}
          valueText={`${String(volatility)} %`}
          description="Curseur : flèches, Page précédente et suivante, Début et Fin."
        />
      </div>
    </div>
  );
}
