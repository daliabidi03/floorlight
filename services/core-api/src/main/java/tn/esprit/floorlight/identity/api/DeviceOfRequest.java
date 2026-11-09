package tn.esprit.floorlight.identity.api;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;
import tn.esprit.floorlight.identity.domain.DeviceFingerprint;

/**
 * L'appareil d'une requête : son navigateur et le réseau d'où elle vient (EXT-52). L'adresse est celle
 * que le gateway a écrite après l'avoir lue chez le Nginx ; le début de X-Forwarded-For, écrit par le
 * client, n'est jamais lu (ADR-051 D8). Sans cet en-tête (appel interne), l'adresse de la connexion.
 */
final class DeviceOfRequest {

    /** Écrit par le gateway ({@code ClientAddresses.HEADER}), celui du client écrasé. */
    static final String CLIENT_ADDRESS = "X-Floorlight-Client-Address";

    private DeviceOfRequest() {}

    static DeviceFingerprint of(HttpServletRequest request) {
        String address = request.getHeader(CLIENT_ADDRESS);
        return DeviceFingerprint.of(
                request.getHeader(HttpHeaders.USER_AGENT),
                address == null || address.isBlank() ? request.getRemoteAddr() : address);
    }
}
