package tn.esprit.floorlight.shared.infrastructure.websocket;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Origines autorisées à ouvrir un WebSocket (mêmes que CORS au gateway). */
@ConfigurationProperties("floorlight.websocket")
public record WebSocketProperties(List<String> allowedOrigins) {}
