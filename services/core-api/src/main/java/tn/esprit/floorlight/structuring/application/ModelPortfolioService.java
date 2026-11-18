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
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.risk.ModelRisk;
import tn.esprit.floorlight.risk.ModelRisk.ModelRiskSummary;
import tn.esprit.floorlight.risk.ModelRisk.ModelWeight;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.structuring.domain.ModelPortfolio;
import tn.esprit.floorlight.structuring.domain.ModelPortfolios;
import tn.esprit.floorlight.structuring.domain.StructuringRules;

/**
 * Les portefeuilles modèles (EXT-145) : l'analyste les construit, les mesure et les publie ; tout
 * compte qui lit la structuration voit ceux qui sont publiés. Un modèle d'un autre, non publié,
 * n'existe pas pour moi (404, jamais 403).
 */
@Service
public class ModelPortfolioService {

    static final int MAX_NAME_LENGTH = 80;
    static final int MIN_NAME_LENGTH = 3;
    static final int MAX_DESCRIPTION_LENGTH = 300;
    private static final String TARGET = "MODEL_PORTFOLIO";

    private final ModelPortfolios models;
    private final InstrumentCatalogue catalogue;
    private final ModelRisk modelRisk;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    ModelPortfolioService(
            ModelPortfolios models,
            InstrumentCatalogue catalogue,
            ModelRisk modelRisk,
            ApplicationEventPublisher events,
            Clock clock) {
        this.models = models;
        this.catalogue = catalogue;
        this.modelRisk = modelRisk;
        this.events = events;
        this.clock = clock;
    }

    /** Les publiés ; plus les miens si je structure. */
    @Transactional(readOnly = true)
    public List<ModelPortfolio> visible(UUID viewerId, boolean canManage) {
        return models.visible(canManage ? Optional.of(viewerId) : Optional.empty());
    }

    @Transactional
    public ModelPortfolio create(
            StructuringActor author,
            String name,
            String description,
            String referenceCurrency,
            List<ModelPortfolio.Line> lines) {
        String cleanName = PolicyService.text(name, MIN_NAME_LENGTH, MAX_NAME_LENGTH, "Le nom");
        String cleanDescription = description == null ? "" : description.strip();
        if (cleanDescription.length() > MAX_DESCRIPTION_LENGTH) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "MODEL_DESCRIPTION_TOO_LONG", "La description fait au plus 300 caractères.");
        }
        StructuringRules.modelProblem(lines, this::isTradable).ifPresent(problem -> {
            throw new BusinessException(Kind.RULE_VIOLATION, problem.code(), problem.detail());
        });
        ModelPortfolio model = new ModelPortfolio(
                UUID.randomUUID(),
                author.id(),
                cleanName,
                cleanDescription,
                referenceCurrency,
                lines,
                false,
                clock.instant(),
                Optional.empty());
        models.insert(model);
        audit(author, AuditAction.MODEL_PORTFOLIO_CREATED, model);
        return model;
    }

    @Transactional
    public ModelPortfolio setPublished(StructuringActor owner, UUID modelId, boolean isPublished) {
        ModelPortfolio model = models.find(modelId)
                .filter(found -> found.ownerId().equals(owner.id()))
                .orElseThrow(ModelPortfolioService::notFound);
        Instant now = clock.instant();
        ModelPortfolio changed = isPublished ? model.published(now) : model.withdrawn();
        models.update(changed);
        audit(
                owner,
                isPublished ? AuditAction.MODEL_PORTFOLIO_PUBLISHED : AuditAction.MODEL_PORTFOLIO_UNPUBLISHED,
                changed);
        return changed;
    }

    /** Le risque d'un modèle publié, ou du mien. */
    @Transactional(readOnly = true)
    public ModelRiskSummary risk(UUID viewerId, UUID modelId) {
        ModelPortfolio model = models.find(modelId)
                .filter(found -> found.isPublished() || found.ownerId().equals(viewerId))
                .orElseThrow(ModelPortfolioService::notFound);
        return modelRisk.measure(
                model.referenceCurrency(),
                model.lines().stream()
                        .map(line -> new ModelWeight(line.symbol(), line.weight()))
                        .toList());
    }

    private boolean isTradable(String symbol) {
        return catalogue.find(symbol).filter(InstrumentTerms::isTradable).isPresent();
    }

    private void audit(StructuringActor actor, AuditAction action, ModelPortfolio model) {
        events.publishEvent(new AuditableAction(
                actor.id(), actor.roles(), action, TARGET, model.id().toString(), Map.of("name", model.name())));
    }

    static BusinessException notFound() {
        return new BusinessException(
                Kind.NOT_FOUND, "MODEL_PORTFOLIO_NOT_FOUND", "Ce portefeuille modèle n'existe pas.");
    }
}
