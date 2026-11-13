import { useQuery } from "@tanstack/react-query";

import {
  type AvatarResponse,
  getGetMyAvatarImageUrl,
  useGetMyAvatar,
} from "@/shared/lib/api/generated/core-api";
import { fetchFile } from "@/shared/lib/api/http-client";
import { useBlobDataUrl } from "@/shared/lib/useBlobDataUrl";

const PNG_MEDIA_TYPE = "image/png";

/** L'image d'un avatar de la galerie (Fluent Emoji 3D, licence MIT, créditée dans Sources). */
export function galleryImageOf(key: string): string {
  return `/media/avatars/${key}.webp`;
}

/** La clé de la photo téléversée : elle change à chaque nouvelle photo (pas d'image périmée). */
export function avatarImageQueryKey(updatedAt: string) {
  return [getGetMyAvatarImageUrl(), updatedAt] as const;
}

/**
 * Ma photo de profil (EXT-102) : l'avatar choisi dans la galerie, ou la photo téléversée. Une balise
 * `<img>` ne peut pas porter le jeton de session : la photo est lue avec lui, puis montrée depuis une
 * adresse locale. `null` : les initiales.
 */
export function useMyAvatar(isEnabled = true) {
  const query = useGetMyAvatar({ query: { enabled: isEnabled, staleTime: 5 * 60_000 } });
  const avatar: AvatarResponse | null = query.data?.status === 200 ? query.data.data : null;
  const isUpload = avatar?.kind === "UPLOAD";
  const image = useQuery({
    queryKey: avatarImageQueryKey(avatar?.updatedAt ?? ""),
    queryFn: () => fetchFile(getGetMyAvatarImageUrl(), PNG_MEDIA_TYPE),
    enabled: isEnabled && isUpload,
    staleTime: Infinity,
  });
  const uploadedUrl = useBlobDataUrl(isUpload ? image.data : undefined);
  const galleryKey = avatar?.kind === "GALLERY" ? avatar.galleryKey : null;
  return {
    avatar,
    pictureUrl: galleryKey === null ? uploadedUrl : galleryImageOf(galleryKey),
    isLoading: query.isPending && isEnabled,
  };
}
