package tn.esprit.floorlight.learning.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.domain.DaliConversation;
import tn.esprit.floorlight.learning.domain.DaliConversations;
import tn.esprit.floorlight.learning.domain.DaliExchange;
import tn.esprit.floorlight.learning.domain.DaliExchangeCount;
import tn.esprit.floorlight.learning.domain.DaliExchanges;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * L'historique des conversations avec Dali (EXT-116, ADR-082) : chaque échange est gardé, chiffré,
 * dans la conversation de son titulaire ; il la retrouve, la reprend, la renomme, la supprime ou
 * l'exporte. Personne d'autre n'en lit le contenu : une conversation d'un autre compte est
 * introuvable, et l'administration ne reçoit que des compteurs.
 */
@Service
public class DaliHistory {

    private final DaliConversations conversations;
    private final DaliExchanges exchanges;
    private final Clock clock;

    public DaliHistory(DaliConversations conversations, DaliExchanges exchanges, Clock clock) {
        this.conversations = conversations;
        this.exchanges = exchanges;
        this.clock = clock;
    }

    /** Une conversation, avec son nombre d'échanges. */
    public record Summary(UUID id, String title, Instant createdAt, Instant updatedAt, long exchangeCount) {}

    /** Une conversation et ses échanges, dans l'ordre. */
    public record Opened(Summary summary, List<DaliExchange> exchanges) {}

    /** Ce que l'administration voit : des nombres, jamais un titre ni un message. */
    public record Usage(long conversationCount, long exchangeCount, long userCount) {}

    /**
     * Garde un échange. Sans conversation (ou si la sienne est pleine), en commence une, titrée par
     * la question ; une conversation d'un autre compte est introuvable. Rend la conversation où
     * l'échange est rangé.
     */
    @Transactional
    public UUID record(UUID userId, UUID conversationId, String question, String answerJson) {
        Instant now = clock.instant();
        DaliConversation conversation = conversationId == null ? null : owned(userId, conversationId);
        long count = conversation == null ? 0 : exchanges.countByConversationId(conversation.id());
        if (conversation == null || count >= DaliExchanges.MAX_PER_CONVERSATION) {
            conversation = conversations.save(DaliConversation.start(userId, question, now));
            count = 0;
        } else {
            conversation.touch(now);
        }
        exchanges.save(new DaliExchange(conversation.id(), (int) count + 1, question, answerJson, now));
        return conversation.id();
    }

    @Transactional(readOnly = true)
    public List<Summary> list(UUID userId) {
        List<DaliConversation> found = conversations.findByUserIdOrderByUpdatedAtDesc(userId);
        Map<UUID, Long> counts = found.isEmpty()
                ? Map.of()
                : exchanges.countsOf(found.stream().map(DaliConversation::id).toList()).stream()
                        .collect(Collectors.toMap(DaliExchangeCount::conversationId, DaliExchangeCount::count));
        return found.stream()
                .map(conversation -> summaryOf(conversation, counts.getOrDefault(conversation.id(), 0L)))
                .toList();
    }

    @Transactional(readOnly = true)
    public Opened open(UUID userId, UUID conversationId) {
        DaliConversation conversation = owned(userId, conversationId);
        List<DaliExchange> found = exchanges.findByConversationIdOrderByPosition(conversation.id());
        return new Opened(summaryOf(conversation, found.size()), found);
    }

    @Transactional
    public Summary rename(UUID userId, UUID conversationId, String title) {
        DaliConversation conversation = owned(userId, conversationId);
        if (title == null || title.isBlank()) {
            throw new BusinessException(Kind.INVALID_REQUEST, "TITLE_REQUIRED", "Donnez un titre à la conversation.");
        }
        conversation.rename(title, clock.instant());
        return summaryOf(conversation, exchanges.countByConversationId(conversation.id()));
    }

    @Transactional
    public void delete(UUID userId, UUID conversationId) {
        conversations.delete(owned(userId, conversationId));
    }

    /** Toutes les conversations d'un compte, échanges compris : pour l'export de ses données. */
    @Transactional(readOnly = true)
    public List<Opened> everythingOf(UUID userId) {
        return conversations.findByUserIdOrderByUpdatedAtDesc(userId).stream()
                .map(conversation -> {
                    List<DaliExchange> found = exchanges.findByConversationIdOrderByPosition(conversation.id());
                    return new Opened(summaryOf(conversation, found.size()), found);
                })
                .toList();
    }

    /** Un compte effacé (SEC-05) : ses conversations et leurs échanges disparaissent. */
    @Transactional
    public void eraseAllOf(UUID userId) {
        conversations.deleteByUserId(userId);
    }

    @Transactional(readOnly = true)
    public Usage usage() {
        return new Usage(conversations.count(), exchanges.count(), conversations.countDistinctUsers());
    }

    private DaliConversation owned(UUID userId, UUID conversationId) {
        return conversations
                .findByIdAndUserId(conversationId, userId)
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND, "CONVERSATION_NOT_FOUND", "Cette conversation n'existe pas ou plus."));
    }

    private static Summary summaryOf(DaliConversation conversation, long exchangeCount) {
        return new Summary(
                conversation.id(),
                conversation.title(),
                conversation.createdAt(),
                conversation.updatedAt(),
                exchangeCount);
    }
}
