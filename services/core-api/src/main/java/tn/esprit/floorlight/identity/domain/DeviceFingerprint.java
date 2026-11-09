package tn.esprit.floorlight.identity.domain;

import java.util.Locale;

/**
 * Ce qui reconnaît un appareil sans le suivre (EXT-52) : la famille du navigateur, son système et le
 * réseau (les trois premiers octets d'une adresse IPv4, les quatre premiers groupes d'une IPv6).
 * Le libellé dit en clair ce que l'e-mail d'alerte montre ; l'empreinte HMAC est ce qui est gardé.
 */
public record DeviceFingerprint(String label, String networkPrefix) {

    public static final DeviceFingerprint UNKNOWN = new DeviceFingerprint("", "");

    public boolean isUnknown() {
        return label.isEmpty();
    }

    public static DeviceFingerprint of(String userAgent, String clientAddress) {
        return new DeviceFingerprint(labelOf(userAgent == null ? "" : userAgent), prefixOf(clientAddress));
    }

    /** Le texte haché : le libellé et le réseau. */
    public String material() {
        return "device|" + label + "|" + networkPrefix;
    }

    static String labelOf(String userAgent) {
        String agent = userAgent.toLowerCase(Locale.ROOT);
        String browser = agent.contains("edg/")
                ? "Edge"
                : agent.contains("firefox/")
                        ? "Firefox"
                        : agent.contains("chrome/") ? "Chrome" : agent.contains("safari/") ? "Safari" : "Navigateur";
        String system = agent.contains("windows")
                ? "Windows"
                : agent.contains("android")
                        ? "Android"
                        : agent.contains("iphone") || agent.contains("ipad")
                                ? "iOS"
                                : agent.contains("mac os")
                                        ? "macOS"
                                        : agent.contains("linux") ? "Linux" : "système inconnu";
        return browser + " sur " + system;
    }

    static String prefixOf(String address) {
        if (address == null || address.isBlank()) {
            return "";
        }
        String trimmed = address.trim();
        if (trimmed.contains(":")) {
            String[] groups = trimmed.split(":");
            return String.join(":", java.util.Arrays.copyOf(groups, Math.min(groups.length, 4)));
        }
        int last = trimmed.lastIndexOf('.');
        return last < 0 ? trimmed : trimmed.substring(0, last);
    }
}
