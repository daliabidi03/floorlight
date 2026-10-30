package tn.esprit.floorlight.market.infrastructure;

import java.nio.charset.StandardCharsets;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.PatternTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import tn.esprit.floorlight.market.domain.MarketFeedStatusReceived;
import tn.esprit.floorlight.market.domain.QuoteReceived;
import tn.esprit.floorlight.shared.DemoReplayProfile;
import tools.jackson.databind.json.JsonMapper;

/**
 * Abonnement aux cotations de market-engine (Redis pub/sub, ADR-002 D5) : chaque message devient un
 * événement interne, traité par la couche application (cache, puis envoi aux navigateurs).
 */
@Configuration
@Profile("!" + DemoReplayProfile.NAME)
class RedisMarketSubscription {

    private static final Logger LOGGER = LoggerFactory.getLogger(RedisMarketSubscription.class);

    @Bean
    RedisMessageListenerContainer marketMessageListenerContainer(
            RedisConnectionFactory connectionFactory, ApplicationEventPublisher events, JsonMapper jsonMapper) {
        QuoteMessageParser parser = new QuoteMessageParser(jsonMapper);
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connectionFactory);
        container.addMessageListener(
                listener(message -> events.publishEvent(new QuoteReceived(parser.parseQuote(message)))),
                List.of(new PatternTopic(RedisMarketChannels.TICKS_PATTERN)));
        container.addMessageListener(
                listener(message -> events.publishEvent(new MarketFeedStatusReceived(parser.parseStatus(message)))),
                new ChannelTopic(RedisMarketChannels.STATUS_CHANNEL));
        return container;
    }

    /** Un message illisible est journalisé et ignoré : il ne doit pas arrêter l'abonnement. */
    private static MessageListener listener(java.util.function.Consumer<String> handler) {
        return (Message message, byte[] pattern) -> {
            try {
                handler.accept(new String(message.getBody(), StandardCharsets.UTF_8));
            } catch (IllegalArgumentException error) {
                LOGGER.atWarn()
                        .addKeyValue("channel", new String(message.getChannel(), StandardCharsets.UTF_8))
                        .setCause(error)
                        .log("Message de market-engine ignoré");
            }
        };
    }
}
