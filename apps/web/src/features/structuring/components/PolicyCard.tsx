import { useState } from "react";
import { Link } from "react-router";

import { formatDate } from "@/shared/i18n/format";
import type { PolicyResponse, PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { usePolicyActions } from "../hooks/usePolicies";
import { POLICY_STATUS_LABELS, policyRuleText } from "../utils/structuring-text";

const STATUS_CLASSES: Record<PolicyResponse["status"], string> = {
  PROPOSED: "border-warning text-warning-text",
  APPROVED: "border-gain text-gain-text",
  REJECTED: "border-loss text-loss-text",
};

/**
 * Une politique : ses règles en clair, son statut ; l'administration la valide ou la refuse ; un
 * trader adopte une politique validée pour un de ses portefeuilles (ses limites, jamais un ordre).
 */
export function PolicyCard({
  policy,
  canApprove,
  portfolios,
}: {
  policy: PolicyResponse;
  canApprove: boolean;
  /** Mes portefeuilles, si je peux en gérer ; null sinon. */
  portfolios: PortfolioResponse[] | null;
}) {
  const actions = usePolicyActions();
  const [note, setNote] = useState("");
  const [portfolioId, setPortfolioId] = useState("");
  const chosenPortfolio = portfolioId === "" ? (portfolios?.[0]?.id ?? "") : portfolioId;
  const adoptedName = portfolios?.find((item) => item.id === actions.adoptedPortfolioId)?.name;
  return (
    <Card
      isPanel
      title={policy.name}
      headingLevel={3}
      actions={
        <span
          className={classNames(
            "rounded-full border px-2 py-0.5 text-xs font-medium",
            STATUS_CLASSES[policy.status],
          )}
        >
          {POLICY_STATUS_LABELS[policy.status]}
        </span>
      }
    >
      <div className="flex flex-col gap-4">
        <ul className="flex flex-col gap-1 text-sm text-text">
          {policy.rules.map((rule) => (
            <li key={`${rule.kind}-${rule.target ?? ""}-${rule.severity}`}>
              {policyRuleText(rule)}
            </li>
          ))}
        </ul>
        <p className="text-xs text-text-muted">
          {policy.isMine ? "Proposée par vous" : "Proposée par un analyste"} le{" "}
          {formatDate(policy.createdAt)}
          {policy.description === "" ? "" : ` · ${policy.description}`}
        </p>
        {policy.reviewNote !== null && (
          <p className="text-sm text-text-muted">
            Note de l&apos;administration : {policy.reviewNote}
          </p>
        )}
        {canApprove && policy.status === "PROPOSED" && (
          <div className="flex flex-col gap-3 border-t border-border pt-3">
            <TextField
              label="Note pour l'analyste"
              hint="Facultative."
              value={note}
              maxLength={300}
              onChange={(event) => {
                setNote(event.target.value);
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={actions.isReviewing}
                onClick={() => {
                  actions.review(policy.id, true, note);
                }}
              >
                Valider
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={actions.isReviewing}
                onClick={() => {
                  actions.review(policy.id, false, note);
                }}
              >
                Refuser
              </Button>
            </div>
            {actions.reviewProblem !== null && (
              <Notice tone="error" title="Décision impossible">
                {actions.reviewProblem.detail}
              </Notice>
            )}
          </div>
        )}
        {portfolios !== null && policy.status === "APPROVED" && (
          <div className="flex flex-col gap-3 border-t border-border pt-3">
            {portfolios.length === 0 ? (
              <p className="text-sm text-text-muted">
                Ouvrez un portefeuille pour adopter cette politique.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-end gap-2">
                  <SelectField
                    label="Portefeuille"
                    className="min-w-48 flex-1"
                    options={portfolios.map((item) => ({ value: item.id, label: item.name }))}
                    value={chosenPortfolio}
                    onChange={(event) => {
                      setPortfolioId(event.target.value);
                    }}
                  />
                  <Button
                    disabled={actions.isAdopting || chosenPortfolio === ""}
                    onClick={() => {
                      actions.adopt(policy.id, chosenPortfolio);
                    }}
                  >
                    Adopter
                  </Button>
                </div>
                <p className="text-xs text-text-muted">
                  Ses règles remplacent les limites du portefeuille. Aucun ordre n&apos;est passé.
                </p>
              </>
            )}
            {actions.adoptedPortfolioId !== null && (
              <Notice tone="success" title="Politique adoptée">
                Les limites de{" "}
                <Link className="underline" to={`/portfolios/${actions.adoptedPortfolioId}`}>
                  {adoptedName ?? "ce portefeuille"}
                </Link>{" "}
                suivent maintenant cette politique.
              </Notice>
            )}
            {actions.adoptProblem !== null && (
              <Notice tone="error" title="Adoption impossible">
                {actions.adoptProblem.detail}
              </Notice>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
