import { METHOD_ANCHORS, METHODS } from "../utils/methods";

/** Méthodes des chiffres calculés par Floorlight : la destination des liens « source » (ADR-029 D5). */
export function MethodList() {
  return (
    <section aria-labelledby="methodes" className="flex flex-col gap-6">
      <div className="flex max-w-3xl flex-col gap-2">
        <h2 id="methodes" className="font-display text-2xl font-normal">
          Les chiffres calculés par Floorlight
        </h2>
        <p className="text-text-muted">
          Quand un chiffre ne vient pas d'une source, voici comment il est calculé. Les formules
          sont documentées et testées sur un exemple calculé à la main.
        </p>
      </div>
      <dl className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2">
        {METHODS.map((method) => (
          <div
            key={method.key}
            id={METHOD_ANCHORS[method.key]}
            className="flex scroll-mt-24 flex-col gap-2 border-t border-border pt-4"
          >
            <dt className="font-medium text-text">{method.title}</dt>
            <dd className="text-sm text-text-muted">{method.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
