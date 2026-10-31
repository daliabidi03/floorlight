package tn.esprit.floorlight.jobs.infrastructure;

import java.nio.charset.StandardCharsets;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import tn.esprit.floorlight.jobs.domain.JobEventReceived;
import tn.esprit.floorlight.shared.DemoReplayProfile;
import tools.jackson.databind.json.JsonMapper;

/**
 * Abonnement à Redis {@code jobs.events} (ADR-002 D8) : chaque message devient un événement interne, relayé à
 * son propriétaire par la couche application.
 */
@Configuration
@Profile("!" + DemoReplayProfile.NAME)
class RedisJobSubscription {

    static final String JOB_EVENTS_CHANNEL = "jobs.events";
    private static final Logger LOGGER = LoggerFactory.getLogger(RedisJobSubscription.class);

    @Bean
    RedisMessageListenerContainer jobMessageListenerContainer(
            RedisConnectionFactory connectionFactory, ApplicationEventPublisher events, JsonMapper jsonMapper) {
        JobEventParser parser = new JobEventParser(jsonMapper);
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connectionFactory);
        container.addMessageListener(
                (Message message, byte[] pattern) -> {
                    String body = new String(message.getBody(), StandardCharsets.UTF_8);
                    try {
                        events.publishEvent(new JobEventReceived(parser.parse(body)));
                    } catch (IllegalArgumentException error) {
                        // Un message illisible est journalisé et ignoré : il ne doit pas arrêter l'abonnement
                        LOGGER.atWarn().setCause(error).log("Message de job ignoré");
                    }
                },
                new ChannelTopic(JOB_EVENTS_CHANNEL));
        return container;
    }
}
