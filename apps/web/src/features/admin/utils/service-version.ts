/** Ce qui suit le commit quand l'image a été construite avec des changements non commités. */
const MODIFIED_SUFFIX = ".modifie";

/**
 * La version d'un service, lisible : « 0.1.0+f0221a8 » (version du projet, commit construit, voir
 * `task build:images`) → « 0.1.0 · commit f0221a8 » ; une version sans commit reste telle quelle.
 */
export function serviceVersionText(version: string): string {
  const [project, build] = version.split("+", 2);
  if (build === undefined || build === "") {
    return version;
  }
  const isModified = build.endsWith(MODIFIED_SUFFIX);
  const commit = isModified ? build.slice(0, -MODIFIED_SUFFIX.length) : build;
  return `${project} · commit ${commit}${isModified ? " modifié" : ""}`;
}
