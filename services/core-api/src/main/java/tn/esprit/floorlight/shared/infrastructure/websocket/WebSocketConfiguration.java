package tn.esprit.floorlight.shared.infrastructure.websocket;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketTransportRegistration;

/**
 * WebSocket STOMP de core-api (ADR-002 D4, D12) : point d'entrée {@code /ws}, routé par le gateway.
 *
 * <ul>
 *   <li>broker simple en mémoire : {@code /topic} (cotations, état du marché) et {@code /queue}
 *       (messages personnels, adressés par {@code /user}) ;
 *   <li>battements de cœur toutes les 10 secondes dans les deux sens ;
 *   <li>origines limitées à celles de l'interface ; messages de 16 Kio au plus.
 * </ul>
 */
@Configuration
@EnableWebSocketMessageBroker
@EnableConfigurationProperties(WebSocketProperties.class)
class WebSocketConfiguration implements WebSocketMessageBrokerConfigurer {

    private static final long HEARTBEAT_MILLISECONDS = 10_000;
    private static final int MESSAGE_SIZE_LIMIT_BYTES = 16 * 1024;

    private final WebSocketProperties properties;
    private final StompAuthorizationInterceptor authorization;
    private final WebSocketSessionRegistry sessions;
    private final TaskScheduler scheduler;

    WebSocketConfiguration(
            WebSocketProperties properties,
            StompAuthorizationInterceptor authorization,
            WebSocketSessionRegistry sessions,
            @Qualifier("taskScheduler") TaskScheduler scheduler) {
        this.properties = properties;
        this.authorization = authorization;
        this.sessions = sessions;
        this.scheduler = scheduler;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
                .setAllowedOrigins(properties.allowedOrigins().toArray(String[]::new));
        registry.setErrorHandler(new StompErrorHandler());
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic", "/queue")
                .setTaskScheduler(scheduler)
                .setHeartbeatValue(new long[] {HEARTBEAT_MILLISECONDS, HEARTBEAT_MILLISECONDS});
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(authorization);
    }

    @Override
    public void configureWebSocketTransport(WebSocketTransportRegistration registration) {
        registration.setMessageSizeLimit(MESSAGE_SIZE_LIMIT_BYTES).addDecoratorFactory(sessions::decorate);
    }
}
