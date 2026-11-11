import type { BankGuideResponse } from "@/shared/lib/api/generated/risk-lab";
import { DataTable } from "@/shared/ui/DataTable";

const SYNTHETIC = "SYNTHETIC";
const ORIGIN_LABELS: Record<string, string> = {
  REPORTED: "Publié par la BCT",
  COMPUTED: "Calculé d'après la BCT",
  SYNTHETIC: "Fictive",
};
const TYPE_LABELS: Record<string, string> = {
  CONVENTIONAL: "Conventionnelle",
  ISLAMIC: "Islamique",
};

/**
 * Le choix des banques (EXT-69) : les deux groupes publiés par la BCT, chacun avec sa raison et les
 * sites officiels des banques réelles qu'il réunit ; puis les banques fictives, dites une fois.
 */
export function GuideBanks({ banks }: { banks: BankGuideResponse[] }) {
  const published = banks.filter((bank) => bank.origin !== SYNTHETIC);
  const fictional = banks.filter((bank) => bank.origin === SYNTHETIC);
  return (
    <div className="flex flex-col gap-4">
      <PublishedBanks banks={published} />
      {fictional.length > 0 && (
        <p className="max-w-3xl text-sm text-text-muted">
          <span className="font-medium text-text">
            {fictional.map((bank) => bank.name).join(", ")} :
          </span>{" "}
          {fictional[0]?.why}
        </p>
      )}
    </div>
  );
}

function PublishedBanks({ banks }: { banks: BankGuideResponse[] }) {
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
          render: (bank) => (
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
