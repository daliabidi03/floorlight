package tn.esprit.floorlight.structuring.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.risk.PolicyAdoption;
import tn.esprit.floorlight.risk.PolicyAdoption.AdoptedRule;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.structuring.domain.DiversificationPolicies;
import tn.esprit.floorlight.structuring.domain.DiversificationPolicy;
import tn.esprit.floorlight.structuring.domain.DiversificationPolicy.Status;
import tn.esprit.floorlight.structuring.domain.StructuringRules;

/**
 * Les politiques de diversification (EXT-145, EXT-146) : l'analyste propose, l'administration
 * valide ou refuse, le trader adopte une politique validée pour un de ses portefeuilles. Chaque geste
 * est audité ; adopter remplace des limites, ne passe jamais d'ordre.
 */
@Service
public class PolicyService {

    private static final String TARGET = "DIVERSIFICATION_POLICY";
    private static final int MAX_NOTE_LENGTH = 300;

    private final DiversificationPolicies policies;
    private final PolicyAdoption adoption;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    PolicyService(
            DiversificationPolicies policies, PolicyAdoption adoption, ApplicationEventPublisher events, Clock clock) {
        this.policies = policies;
        this.adoption = adoption;
        this.events = events;
        this.clock = clock;
    }

    /** L'administration voit tout ; l'auteur, les siennes et les validées ; les autres, les validées. */
    @Transactional(readOnly = true)
    public List<DiversificationPolicy> visible(UUID viewerId, boolean canApprove) {
        return policies.all().stream()
                .filter(policy -> canApprove
                        || policy.status() == Status.APPROVED
                        || policy.authorId().equals(viewerId))
                .toList();
    }

    @Transactional
    public DiversificationPolicy propose(
            StructuringActor author, String name, String description, List<DiversificationPolicy.Rule> rules) {
        String cleanName =
                text(name, ModelPortfolioService.MIN_NAME_LENGTH, ModelPortfolioService.MAX_NAME_LENGTH, "Le nom");
        String cleanDescription = description == null ? "" : description.strip();
        if (cleanDescription.length() > ModelPortfolioService.MAX_DESCRIPTION_LENGTH) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "POLICY_DESCRIPTION_TOO_LONG", "La description fait au plus 300 caractères.");
        }
        StructuringRules.policyProblem(rules).ifPresent(problem -> {
            throw new BusinessException(Kind.RULE_VIOLATION, problem.code(), problem.detail());
        });
        // Les mêmes contrôles qu'un changement de limites : une politique validée doit pouvoir s'adopter
        adoption.problemOf(adoptedRules(rules)).ifPresent(problem -> {
            throw new BusinessException(Kind.RULE_VIOLATION, problem.code(), problem.detail());
        });
        DiversificationPolicy policy = new DiversificationPolicy(
                UUID.randomUUID(),
                author.id(),
                cleanName,
                cleanDescription,
                Status.PROPOSED,
                rules,
                Optional.empty(),
                clock.instant());
        policies.insert(policy);
        audit(author, AuditAction.DIVERSIFICATION_POLICY_PROPOSED, policy, Map.of("name", policy.name()));
        return policy;
    }

    @Transactional
    public DiversificationPolicy review(StructuringActor admin, UUID policyId, boolean isApproved, String note) {
        DiversificationPolicy policy = policies.find(policyId).orElseThrow(PolicyService::notFound);
        if (policy.status() != Status.PROPOSED) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION, "POLICY_ALREADY_REVIEWED", "Cette politique a déjà été examinée.");
        }
        Optional<String> cleanNote =
                Optional.ofNullable(note).map(String::strip).filter(text -> !text.isEmpty());
        if (cleanNote.map(String::length).orElse(0) > MAX_NOTE_LENGTH) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "POLICY_NOTE_TOO_LONG", "La note fait au plus 300 caractères.");
        }
        DiversificationPolicy reviewed = policy.reviewed(isApproved ? Status.APPROVED : Status.REJECTED, cleanNote);
        Instant now = clock.instant();
        policies.review(reviewed, admin.id(), now);
        audit(
                admin,
                AuditAction.DIVERSIFICATION_POLICY_REVIEWED,
                reviewed,
                Map.of("name", reviewed.name(), "decision", reviewed.status().name()));
        return reviewed;
    }

    /** Adopter une politique validée : ses règles deviennent les limites du portefeuille (le mien). */
    @Transactional
    public void adopt(StructuringActor owner, UUID policyId, UUID portfolioId) {
        DiversificationPolicy policy = policies.find(policyId)
                .filter(found -> found.status() == Status.APPROVED)
                .orElseThrow(PolicyService::notFound);
        adoption.adopt(owner.id(), owner.roles(), portfolioId, adoptedRules(policy.rules()));
        audit(
                owner,
                AuditAction.DIVERSIFICATION_POLICY_ADOPTED,
                policy,
                Map.of("name", policy.name(), "portfolioId", portfolioId.toString()));
    }

    private static List<AdoptedRule> adoptedRules(List<DiversificationPolicy.Rule> rules) {
        return rules.stream()
                .map(rule -> new AdoptedRule(rule.kind(), rule.target(), rule.threshold(), rule.severity()))
                .toList();
    }

    static String text(String value, int minLength, int maxLength, String name) {
        String trimmed = value == null ? "" : value.strip();
        if (trimmed.length() < minLength || trimmed.length() > maxLength) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST,
                    "STRUCTURING_NAME_INVALID",
                    name + " fait de " + minLength + " à " + maxLength + " caractères.");
        }
        return trimmed;
    }

    private void audit(
            StructuringActor actor, AuditAction action, DiversificationPolicy policy, Map<String, String> details) {
        events.publishEvent(new AuditableAction(
                actor.id(), actor.roles(), action, TARGET, policy.id().toString(), details));
    }

    static BusinessException notFound() {
        return new BusinessException(
                Kind.NOT_FOUND, "POLICY_NOT_FOUND", "Cette politique de diversification n'existe pas.");
    }
}
