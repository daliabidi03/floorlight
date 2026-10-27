import QRCode from "qrcode";
import { useEffect, useRef } from "react";

const QR_CODE_SIZE_PX = 192;

/**
 * QR code de l'adresse otpauth:// à scanner avec l'application d'authentification. Dessiné dans le
 * navigateur (canvas) : le secret ne passe par aucun service tiers. Noir sur blanc dans les deux
 * thèmes, pour que tous les téléphones le lisent.
 */
export function TotpQrCode({ provisioningUri }: { provisioningUri: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvasRef.current !== null) {
      void QRCode.toCanvas(canvasRef.current, provisioningUri, {
        width: QR_CODE_SIZE_PX,
        margin: 2,
        color: { dark: "#000000", light: "#ffffff" },
      });
    }
  }, [provisioningUri]);
  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="QR code à scanner avec votre application d'authentification"
      width={QR_CODE_SIZE_PX}
      height={QR_CODE_SIZE_PX}
      className="rounded-field"
    />
  );
}
