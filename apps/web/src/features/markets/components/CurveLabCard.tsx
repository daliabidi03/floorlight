import { useEffect, useState } from "react";

import { formatDate, formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  CurveLabPricingResponse,
  CurveLabRequest,
  CurveLabStartResponse,
  NelsonSiegelBody,
  VasicekBody,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { Notice } from "@/shared/ui/Notice";
import { RangeField } from "@/shared/ui/RangeField";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useCurveLab } from "../hooks/useCurveLab";

type LabModel = CurveLabRequest["model"];

const RATE_STEP = 0.0005;
const percent = (value: number) => formatRate(value, 2);

interface LabModelOption {
  value: LabModel;
  label: string;
  glossaryCode: GlossaryCode;
}

const NELSON_SIEGEL: LabModelOption = {
  value: "NELSON_SIEGEL",
  label: "Nelson-Siegel",
  glossaryCode: "nelson-siegel-curve",
};
const MODELS: LabModelOption[] = [
  NELSON_SIEGEL,
  { value: "VASICEK", label: "Vasicek", glossaryCode: "vasicek-model" },
];

function CurveChart({ pricing }: { pricing: CurveLabPricingResponse }) {
  const dates = pricing.maturities.map((maturity) => String(maturity));
  return (
    <LineChart
      label="Courbe des taux zéro-coupon du laboratoire"
      dates={dates}
      series={[
        { key: "lab", label: "Votre courbe", values: pricing.rates },
        { key: "start", label: "Courbe de départ", values: pricing.officialRates },
      ]}
      formatValue={percent}
      formatAxisValue={(value) => formatRate(value, 1)}
      formatAxisDate={(maturity) => `${maturity} ans`}
      formatDate={(maturity) => `Maturité ${maturity} ans`}
      keyboardHint="Flèches gauche et droite : maturité suivante ou précédente."
      height={240}
    />
  );
}

function NelsonSiegelFields({
  values,
  onChange,
}: {
  values: NelsonSiegelBody;
  onChange: (values: NelsonSiegelBody) => void;
}) {
  return (
    <>
      <RangeField
        label="Niveau β0 : le taux très long"
        min={-0.02}
        max={0.15}
        step={RATE_STEP}
        value={values.level}
        valueText={percent(values.level)}
        onChange={(level) => {
          onChange({ ...values, level });
        }}
      />
      <RangeField
        label="Pente β1 : l'écart du taux court"
        min={-0.1}
        max={0.1}
        step={RATE_STEP}
        value={values.slope}
        valueText={percent(values.slope)}
        onChange={(slope) => {
          onChange({ ...values, slope });
        }}
      />
      <RangeField
        label="Courbure β2 : la bosse du milieu"
        min={-0.1}
        max={0.1}
        step={RATE_STEP}
        value={values.curvature}
        valueText={percent(values.curvature)}
        onChange={(curvature) => {
          onChange({ ...values, curvature });
        }}
      />
      <RangeField
        label="Forme τ : où tombe cette bosse"
        min={0.25}
        max={10}
        step={0.25}
        value={values.decayTime}
        valueText={`${formatNumber(values.decayTime, 2)} ans`}
        onChange={(decayTime) => {
          onChange({ ...values, decayTime });
        }}
      />
    </>
  );
}

function VasicekFields({
  values,
  onChange,
}: {
  values: VasicekBody;
  onChange: (values: VasicekBody) => void;
}) {
  return (
    <>
      <RangeField
        label="Taux court r : celui d'aujourd'hui"
        min={-0.02}
        max={0.15}
        step={RATE_STEP}
        value={values.shortRate}
        valueText={percent(values.shortRate)}
        onChange={(shortRate) => {
          onChange({ ...values, shortRate });
        }}
      />
      <RangeField
        label="Taux long b : vers où il revient"
        min={-0.02}
        max={0.15}
        step={RATE_STEP}
        value={values.longRun}
        valueText={percent(values.longRun)}
        onChange={(longRun) => {
          onChange({ ...values, longRun });
        }}
      />
      <RangeField
        label="Vitesse a : à quel rythme il revient"
        min={0.05}
        max={2}
        step={0.05}
        value={values.speed}
        valueText={formatNumber(values.speed, 2)}
        onChange={(speed) => {
          onChange({ ...values, speed });
        }}
      />
      <RangeField
        label="Volatilité σ : l'agitation du taux"
        min={0}
        max={0.05}
        step={0.0005}
        value={values.volatility}
        valueText={percent(values.volatility)}
        onChange={(volatility) => {
          onChange({ ...values, volatility });
        }}
      />
    </>
  );
}

function LabBody({ start, symbol }: { start: CurveLabStartResponse; symbol: string }) {
  const lab = useCurveLab(symbol);
  const [model, setModel] = useState<LabModel>("NELSON_SIEGEL");
  const [nelsonSiegel, setNelsonSiegel] = useState(start.nelsonSiegel);
  const [vasicek, setVasicek] = useState(start.vasicek);
  const [spread, setSpread] = useState(start.creditSpreadBps);
  const { price, pricing, problem } = lab;
  const chosen = MODELS.find((item) => item.value === model) ?? NELSON_SIEGEL;
  useEffect(() => {
    price({ model, nelsonSiegel, vasicek, creditSpreadBps: spread });
  }, [model, nelsonSiegel, price, spread, vasicek]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <SegmentedControl label="Modèle" options={MODELS} value={model} onChange={setModel} />
        {/* Une bulle, celle du modèle choisi : les noms sont déjà écrits dans le sélecteur */}
        <span className="inline-flex items-center gap-1 pb-2 text-sm text-text-muted">
          Le modèle choisi
          <InfoBubble code={chosen.glossaryCode} label={chosen.label} />
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {model === "NELSON_SIEGEL" ? (
          <NelsonSiegelFields values={nelsonSiegel} onChange={setNelsonSiegel} />
        ) : (
          <VasicekFields values={vasicek} onChange={setVasicek} />
        )}
        <RangeField
          label="Écart de crédit de l'émetteur"
          min={0}
          max={500}
          step={5}
          value={spread}
          valueText={`${String(spread)} points de base`}
          onChange={setSpread}
        />
      </div>
      {pricing !== null && (
        <>
          <CurveChart pricing={pricing} />
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-text-muted">
                <TermLabel label="Prix sur votre courbe" code="clean-price" />
              </dt>
              <dd className="font-numeric text-text">{formatNumber(pricing.cleanPrice, 3)}</dd>
            </div>
            <div>
              <dt className="text-text-muted">
                <TermLabel
                  label="Prix avec les réglages de départ"
                  code="clean-price"
                  context="Le même calcul, sur la courbe de départ : l'écart montre l'effet de vos réglages."
                />
              </dt>
              <dd className="font-numeric text-text">{formatNumber(pricing.startPrice, 3)}</dd>
            </div>
            <div>
              <dt className="text-text-muted">
                <TermLabel label="Rendement sur votre courbe" code="yield-to-maturity" />
              </dt>
              <dd className="font-numeric text-text">{percent(pricing.yieldToMaturity)}</dd>
            </div>
          </dl>
        </>
      )}
      {problem !== null && (
        <Notice tone="error" title="Calcul refusé">
          {problem}
        </Notice>
      )}
      <p className="text-sm text-text-muted">
        {start.curveDay === null || start.curveDay === undefined
          ? "Pas de courbe officielle pour cette obligation : le laboratoire part de son coupon."
          : `Réglages de départ : la courbe officielle du ${formatDate(start.curveDay)}.`}{" "}
        {start.notice}
      </p>
    </div>
  );
}

/** Le laboratoire de courbe (EXT-06) : changer une hypothèse, et voir le prix bouger. */
export function CurveLabCard({ symbol }: { symbol: string }) {
  const { start, error, retry } = useCurveLab(symbol);
  return (
    <Card
      title="Laboratoire de courbe"
      description="Réglez une courbe des taux et voyez ce que vaudrait cette obligation."
      headingLevel={3}
      actions={<DataBadge kind="computed" />}
    >
      {start === null && error === null && <Skeleton className="h-64 w-full" />}
      {error !== null && <ErrorState message={toProblem(error).detail} onRetry={retry} />}
      {start !== null && <LabBody start={start} symbol={symbol} />}
    </Card>
  );
}
