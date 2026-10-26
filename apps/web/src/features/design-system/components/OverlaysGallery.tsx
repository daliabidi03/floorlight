import { Bell } from "lucide-react";

import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { useToastStore } from "@/shared/ui/toast-store";

/** Fenêtre modale et notifications. */
export function OverlaysGallery() {
  const notify = useToastStore((state) => state.notify);
  return (
    <div className="flex flex-wrap gap-3">
      <Modal
        trigger={<Button variant="secondary">Ouvrir une fenêtre</Button>}
        title="Confirmer l'ordre"
        description="Exemple de fenêtre modale : le focus y reste piégé, Échap la ferme."
        footer={<Button>Confirmer</Button>}
      >
        <p className="text-sm">Achat de 10 actions ALPHA au marché (exemple fictif).</p>
      </Modal>
      <Button
        variant="secondary"
        icon={<Bell size={18} aria-hidden="true" />}
        onClick={() => {
          notify({
            title: "Ordre exécuté",
            description: "Exemple : 10 ALPHA achetées.",
            tone: "success",
          });
        }}
      >
        Notification de succès
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          notify({
            title: "Ordre refusé",
            description: "Exemple : liquidités insuffisantes.",
            tone: "error",
          });
        }}
      >
        Notification d'erreur
      </Button>
    </div>
  );
}
