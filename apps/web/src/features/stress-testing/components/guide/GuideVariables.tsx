import type { VariableGuideResponse } from "@/shared/lib/api/generated/risk-lab";
import { DataTable } from "@/shared/ui/DataTable";

/** Les variables d'un scénario (EXT-69) : ce qu'elles disent, pourquoi, et ce qu'elles touchent. */
export function GuideVariables({ variables }: { variables: VariableGuideResponse[] }) {
  return (
    <DataTable<VariableGuideResponse>
      caption="Les variables d'un scénario"
      rows={variables}
      getRowId={(variable) => variable.variable}
      emptyState={null}
      hasCardsOnPhone
      columns={[
        {
          key: "label",
          header: "Variable",
          render: (variable) => (
            <span className="flex flex-col gap-0.5">
              <span className="font-medium text-text">{variable.label}</span>
              <span className="text-xs text-text-muted">{variable.meaning}</span>
            </span>
          ),
        },
        {
          key: "why",
          header: "Pourquoi elle est là",
          render: (variable) => <span className="block max-w-md">{variable.why}</span>,
        },
        {
          key: "channels",
          header: "Ce qu'elle touche",
          render: (variable) => (
            <span className="flex flex-wrap gap-1">
              {variable.channels.map((channel) => (
                <span
                  key={channel}
                  className="rounded-full border border-border px-2 py-0.5 text-xs whitespace-nowrap text-text-muted"
                >
                  {channel}
                </span>
              ))}
            </span>
          ),
          csvValue: (variable) => variable.channels.join(" ; "),
        },
      ]}
    />
  );
}
