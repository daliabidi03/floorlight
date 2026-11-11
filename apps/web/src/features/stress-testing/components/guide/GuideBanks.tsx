import type { BankGuideResponse } from "@/shared/lib/api/generated/risk-lab";
import { DataTable } from "@/shared/ui/DataTable";

const ORIGIN_LABELS: Record<string, string> = {
  REPORTED: "Publié par la BCT",
  COMPUTED: "Calculé d'après la BCT",
  SYNTHETIC: "Fictive",
};
const TYPE_LABELS: Record<string, string> = {
  CONVENTIONAL: "Conventionnelle",
  ISLAMIC: "Islamique",
};

/** Le choix des banques (EXT-69) : pourquoi chacune, d'où viennent ses chiffres, leurs sites. */
export function GuideBanks({ banks }: { banks: BankGuideResponse[] }) {
  return (
    <DataTable<BankGuideResponse>
      caption="Les banques du panel et pourquoi"
      rows={banks}
      getRowId={(bank) => bank.code}
      emptyState={null}
      hasCardsOnPhone
      columns={[
        {
          key: "name",
          header: "Banque",
          render: (bank) => (
            <span className="flex flex-col gap-0.5">
              <span className="font-medium text-text">{bank.name}</span>
              <span className="text-xs text-text-muted">
                {TYPE_LABELS[bank.bankType] ?? bank.bankType} ·{" "}
                {ORIGIN_LABELS[bank.origin] ?? bank.origin}
              </span>
            </span>
          ),
        },
        {
          key: "why",
          header: "Pourquoi elle est là",
          render: (bank) => <span className="block max-w-lg">{bank.why}</span>,
        },
        {
          key: "members",
          header: "Sites officiels",
          render: (bank) =>
            bank.members.length === 0 ? (
              <span className="text-text-muted">Aucun : banque fictive</span>
            ) : (
              <span className="flex flex-col gap-1">
                {bank.members.map((member) => (
                  <a
                    key={member.url}
                    href={member.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-accent-text underline underline-offset-2"
                  >
                    {member.name}
                    <span className="sr-only"> (nouvel onglet)</span>
                  </a>
                ))}
              </span>
            ),
          csvValue: (bank) => bank.members.map((member) => member.url).join(" ; "),
        },
      ]}
    />
  );
}
