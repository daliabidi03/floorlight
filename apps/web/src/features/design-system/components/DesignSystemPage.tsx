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
import { SectionNav } from "@/shared/ui/SectionNav";
import { PageHeader } from "@/shared/ui/PageHeader";

const SECTIONS = [
  { id: "couleurs", title: "Couleurs" },
  { id: "logo", title: "Logo" },
  { id: "typographie", title: "Typographie" },
  { id: "espacements-et-rayons", title: "Espacements et rayons" },
  { id: "mouvement", title: "Mouvement" },
  { id: "touche-finance", title: "Touche finance" },
  { id: "boutons", title: "Boutons" },
  { id: "indicateurs", title: "Indicateurs" },
  { id: "etats", title: "États" },
  { id: "tableaux-et-onglets", title: "Tableaux et onglets" },
  { id: "fenetres-et-notifications", title: "Fenêtres et notifications" },
  { id: "recit-de-la-page-d-accueil", title: "Récit de la page d'accueil" },
  { id: "en-tetes-et-variations", title: "En-têtes et variations" },
] as const;

/** Guide vivant du design system (docs/02 §7) : tokens et composants, dans le registre public. */
export function DesignSystemPage() {
  return (
    <div className="public-frame flex flex-col gap-10 py-10">
      <PageHeader title="Design system" />
      <SectionNav label="Sommaire du design system" sections={SECTIONS} topClassName="top-16" />

      <GallerySection id="couleurs" title="Couleurs" description="Définis dans styles/tokens.css.">
        <ColorTokens />
      </GallerySection>
      <GallerySection
        id="logo"
        title="Logo"
        description="Un F en dalles sur le plancher de la salle ; une dalle s'allume au fond."
      >
        <BrandGallery />
      </GallerySection>
      <GallerySection
        id="typographie"
        title="Typographie"
        description="Trois polices, une échelle de 12 à 44 px."
      >
        <TypographyScale />
      </GallerySection>
      <GallerySection
        id="espacements-et-rayons"
        title="Espacements et rayons"
        description="Base 4 px ; la profondeur vient des surfaces, pas des ombres."
      >
        <ShapeTokens />
      </GallerySection>
      <GallerySection
        id="mouvement"
        title="Mouvement"
        description="Un seul système, réutilisé partout : trois durées, quatre courbes, des composants partagés (shared/ui/motion). La lisibilité passe avant l'effet."
      >
        <MotionGallery />
      </GallerySection>
      <GallerySection
        id="touche-finance"
        title="Touche finance"
        description="Grille de terminal, mèches de bougies, lueur ambrée, chiffres à chasse fixe."
      >
        <FinanceTouchGallery />
      </GallerySection>
      <GallerySection
        id="boutons"
        title="Boutons"
        description="Le texte d'un bouton est toujours un verbe d'action."
      >
        <ActionsGallery />
      </GallerySection>
      <GallerySection
        id="indicateurs"
        title="Indicateurs"
        description="Carte d'indicateur, badges de données, bulle « C'est quoi ? », ligne « À retenir »."
      >
        <IndicatorsGallery />
      </GallerySection>
      <GallerySection
        id="etats"
        title="États"
        description="Chargement, vide et erreur sont dessinés pour chaque écran."
      >
        <StatesGallery />
      </GallerySection>
      <GallerySection
        id="tableaux-et-onglets"
        title="Tableaux et onglets"
        description="Chiffres à droite en police mono, tri, pagination, export CSV."
      >
        <DataGallery />
      </GallerySection>
      <GallerySection
        id="fenetres-et-notifications"
        title="Fenêtres et notifications"
        description="Accessibles au clavier (Radix UI)."
      >
        <OverlaysGallery />
      </GallerySection>
      <GallerySection
        id="recit-de-la-page-d-accueil"
        title="Récit de la page d'accueil"
        description="Révélation par masque, parallaxe, zoom au défilement, formule et curseur (ADR-015)."
      >
        <EditorialGallery />
      </GallerySection>
      <GallerySection
        id="en-tetes-et-variations"
        title="En-têtes et variations"
        description="Le même en-tête pour chaque écran, la même flèche pour chaque variation."
      >
        <LayoutGallery />
      </GallerySection>
    </div>
  );
}
