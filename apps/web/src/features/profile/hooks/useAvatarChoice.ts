import { useQueryClient } from "@tanstack/react-query";

import {
  getGetMyAvatarQueryKey,
  useChooseMyAvatar,
  useListAvatarGallery,
  useRemoveMyAvatar,
  useUploadMyAvatar,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/**
 * Changer ma photo (EXT-102) : téléverser une image (le serveur la recadre au carré, la réduit à
 * 256 px et retire ses métadonnées), choisir un avatar de la galerie, ou revenir aux initiales.
 * Chaque réussite relit la photo partout où elle s'affiche (barre, menu, profil).
 */
export function useAvatarChoice() {
  const queryClient = useQueryClient();
  const refresh = {
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetMyAvatarQueryKey() }),
    },
  };
  const gallery = useListAvatarGallery({ query: { staleTime: Infinity } });
  const upload = useUploadMyAvatar(refresh);
  const choose = useChooseMyAvatar(refresh);
  const remove = useRemoveMyAvatar(refresh);
  const failed = [upload, choose, remove].find((mutation) => mutation.isError);
  return {
    galleryKeys: gallery.data?.status === 200 ? gallery.data.data.keys : [],
    isGalleryLoading: gallery.isPending,
    isBusy: upload.isPending || choose.isPending || remove.isPending,
    problem: failed === undefined ? null : toProblem(failed.error),
    upload: (image: File) => upload.mutateAsync({ data: { image } }),
    choose: (key: string) => choose.mutateAsync({ data: { key } }),
    remove: () => remove.mutateAsync(),
    reset: () => {
      upload.reset();
      choose.reset();
      remove.reset();
    },
  };
}
