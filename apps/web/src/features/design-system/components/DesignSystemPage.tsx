import { ActionsGallery } from "./ActionsGallery";
import { BrandGallery } from "./BrandGallery";
import { ColorTokens } from "./ColorTokens";
import { DataGallery } from "./DataGallery";
import { EditorialGallery } from "./EditorialGallery";
import { FinanceTouchGallery } from "./FinanceTouchGallery";
import { GallerySection } from "./GallerySection";
import { IndicatorsGallery } from "./IndicatorsGallery";
import { LayoutGallery } from "./LayoutGallery";
import { MotionGallery } from "./MotionGallery";
import { OverlaysGallery } from "./OverlaysGallery";
import { ShapeTokens } from "./ShapeTokens";
import { StatesGallery } from "./StatesGallery";
import { TypographyScale } from "./TypographyScale";
import { PageHeader } from "@/shared/ui/PageHeader";

/** Guide vivant du design system (docs/02 §7) : tokens et composants, dans le registre public. */
export function DesignSystemPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-10 md:px-6">
      <PageHeader title="Design system" />

      <GallerySection title="Couleurs" description="Définis dans styles/tokens.css.">
        <ColorTokens />
      </GallerySection>
      <GallerySection
        title="Logo"
        description="Un F en dalles sur le plancher de la salle ; une dalle s'allume au fond."
      >
        <BrandGallery />
      </GallerySection>
      <GallerySection title="Typographie" description="Trois polices, une échelle de 12 à 44 px.">
        <TypographyScale />
      </GallerySection>
      <GallerySection
        title="Espacements et rayons"
        description="Base 4 px ; la profondeur vient des surfaces, pas des ombres."
      >
        <ShapeTokens />
      </GallerySection>
      <GallerySection
        title="Mouvement"
        description="Un seul système, réutilisé partout : trois durées, quatre courbes, des composants partagés (shared/ui/motion). La lisibilité passe avant l'effet."
      >
        <MotionGallery />
      </GallerySection>
      <GallerySection
        title="Touche finance"
        description="Grille de terminal, mèches de bougies, lueur ambrée, chiffres à chasse fixe."
      >
        <FinanceTouchGallery />
      </GallerySection>
      <GallerySection
        title="Boutons"
        description="Le texte d'un bouton est toujours un verbe d'action."
      >
        <ActionsGallery />
      </GallerySection>
      <GallerySection
        title="Indicateurs"
        description="Carte d'indicateur, badges de données, bulle « C'est quoi ? », ligne « À retenir »."
      >
        <IndicatorsGallery />
      </GallerySection>
      <GallerySection
        title="États"
        description="Chargement, vide et erreur sont dessinés pour chaque écran."
      >
        <StatesGallery />
      </GallerySection>
      <GallerySection
        title="Tableaux et onglets"
        description="Chiffres à droite en police mono, tri, pagination, export CSV."
      >
        <DataGallery />
      </GallerySection>
      <GallerySection
        title="Fenêtres et notifications"
        description="Accessibles au clavier (Radix UI)."
      >
        <OverlaysGallery />
      </GallerySection>
      <GallerySection
        title="Récit de la page d'accueil"
        description="Révélation par masque, parallaxe, zoom au défilement, formule et curseur (ADR-015)."
      >
        <EditorialGallery />
      </GallerySection>
      <GallerySection
        title="En-têtes et variations"
        description="Le même en-tête pour chaque écran, la même flèche pour chaque variation."
      >
        <LayoutGallery />
      </GallerySection>
    </div>
  );
}
