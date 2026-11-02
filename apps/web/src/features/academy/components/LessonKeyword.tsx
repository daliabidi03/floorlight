import { isGlossaryCode, useGlossaryTerm } from "@/shared/lib/glossary";
import { InfoBubble } from "@/shared/ui/InfoBubble";

/** Un mot du glossaire qu'explique la leçon, avec sa bulle « C'est quoi ? » (EXT-08). */
export function LessonKeyword({ code }: { code: string }) {
  if (!isGlossaryCode(code)) {
    return null;
  }
  return <KnownKeyword code={code} />;
}

function KnownKeyword({ code }: { code: Parameters<typeof useGlossaryTerm>[0] }) {
  const { term } = useGlossaryTerm(code);
  const label = term?.term ?? code;
  return (
    <li className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-1 py-1 pr-2 pl-3 text-sm text-text">
      {label}
      <InfoBubble code={code} label={label} />
    </li>
  );
}
