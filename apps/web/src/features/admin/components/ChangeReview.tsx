/** Un réglage modifié : sa valeur en vigueur et la nouvelle, déjà mises en forme. */
export interface SettingChange {
  label: string;
  before: string;
  after: string;
}

/**
 * Les changements à confirmer avant l'enregistrement (refonte 2, ADR-022 D11) : chaque réglage,
 * sa valeur en vigueur et la nouvelle. L'administrateur relit avant que toute la plateforme suive.
 */
export function ChangeReview({ changes }: { changes: SettingChange[] }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-text">
        Vérifiez avant d'enregistrer : le changement vaut pour toute la plateforme et sera inscrit
        au journal d'audit.
      </p>
      <ul
        aria-label="Changements à confirmer"
        className="flex flex-col gap-1 rounded-field border border-border bg-surface-2 p-3 text-sm"
      >
        {changes.map((change) => (
          <li key={change.label}>
            <span className="text-text-muted">{change.label} : </span>
            <span className="font-numeric">{change.before}</span>
            <span aria-hidden="true"> → </span>
            <span className="sr-only"> devient </span>
            <span className="font-numeric font-medium">{change.after}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
