import { StepChain } from "@/shared/ui/StepChain";

/** Comment on apprend ici, en quatre gestes, toujours les mêmes (EXT-81). */
const LEARNING_STEPS = [
  { title: "Lire l'essentiel", text: "Ce qu'il faut retenir d'abord ; le détail se déplie." },
  { title: "Manipuler le schéma", text: "Un curseur, et le résultat change sous vos yeux." },
  { title: "Répondre au quiz", text: "Cinq questions, corrigées et expliquées." },
  { title: "Essayer", text: "Sur les vrais écrans, en argent virtuel." },
];

/** Le chemin d'une leçon, montré une fois sur l'accueil de l'Académie. */
export function HowToLearn() {
  return (
    <section aria-labelledby="comment-apprendre" className="flex flex-col gap-3">
      <h2 id="comment-apprendre" className="text-lg text-text">
        Comment apprendre ici
      </h2>
      <StepChain steps={LEARNING_STEPS} label="Les quatre gestes de chaque leçon" />
    </section>
  );
}
