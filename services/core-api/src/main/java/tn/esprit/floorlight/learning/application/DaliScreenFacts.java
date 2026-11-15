package tn.esprit.floorlight.learning.application;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;

/**
 * Les données de l'écran ouvert (ADR-078 D2) : sur la fiche d'un instrument, ce qu'il est et son
 * dernier prix, avec la catégorie de ce prix (ADR-034 : simulé, cotation différée, calculé, rejeu).
 * Lues ici, côté serveur, et seulement si le compte peut lire les marchés ; rien de personnel :
 * elles peuvent aller au modèle comme un passage du site.
 */
@Component
class DaliScreenFacts {

    static final String MARKET_PERMISSION = "market:read";
    private static final Pattern INSTRUMENT_SHEET = Pattern.compile("^/markets/([A-Za-z0-9._-]{1,20})$");
    /** Les pages sous /markets qui ne sont pas la fiche d'un instrument. */
    private static final Set<String> NOT_SYMBOLS = Set.of("places");

    private static final Map<String, String> ASSET_CLASSES = Map.of(
            "EQUITY", "action",
            "BOND", "obligation",
            "COMMODITY", "matière première",
            "FOREX", "paire de devises",
            "INDEX", "indice boursier (suivi, non négociable)");
    private static final Map<String, String> PRICE_KINDS = Map.of(
            "SIMULATED", "simulé par le moteur de marché",
            "REAL_DELAYED", "cotation différée d'une source publique",
            "COMPUTED_FROM_CURVE", "calculé à partir de la courbe des taux officielle",
            "HISTORICAL_REPLAY", "rejoué depuis l'historique réel");
    private static final DateTimeFormatter AT =
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm").withZone(ZoneId.of("Africa/Tunis"));

    private final InstrumentCatalogue catalogue;
    private final LatestPrices prices;

    DaliScreenFacts(InstrumentCatalogue catalogue, LatestPrices prices) {
        this.catalogue = catalogue;
        this.prices = prices;
    }

    /** Le passage de l'instrument de la fiche ouverte, s'il y en a une et si le compte lit les marchés. */
    Optional<Passage> of(String page, Set<String> permissions) {
        if (page == null || !permissions.contains(MARKET_PERMISSION)) {
            return Optional.empty();
        }
        Matcher matcher = INSTRUMENT_SHEET.matcher(page);
        if (!matcher.matches() || NOT_SYMBOLS.contains(matcher.group(1))) {
            return Optional.empty();
        }
        return catalogue.find(matcher.group(1).toUpperCase(Locale.ROOT)).map(this::passageOf);
    }

    private Passage passageOf(InstrumentTerms terms) {
        String price = prices.latest(terms.symbol())
                .map(latest -> " Dernier prix : " + number(latest.price()) + " " + terms.currency() + ", "
                        + PRICE_KINDS.getOrDefault(latest.source(), latest.source())
                        + timeOf(latest) + ".")
                .orElse(" Aucun prix reçu pour le moment.");
        String text = "L'instrument affiché sur cette fiche : " + terms.symbol() + ", « " + terms.name() + " », "
                + ASSET_CLASSES.getOrDefault(terms.assetClass(), terms.assetClass()) + ", place " + terms.marketCode()
                + ", coté en " + terms.currency() + ", pas de cotation " + number(terms.tickSize()) + ", quotité "
                + number(terms.lotSize()) + "." + price;
        return new Passage(
                "screen:/markets/" + terms.symbol(),
                "DATA",
                terms.symbol() + " — " + terms.name(),
                text,
                "/markets/" + terms.symbol(),
                "La fiche de l'instrument, lue à l'instant",
                MARKET_PERMISSION);
    }

    private static String timeOf(LatestPrice latest) {
        return latest.quotedAt() == null ? "" : ", à " + AT.format(latest.quotedAt()) + " (heure de Tunis)";
    }

    private static String number(BigDecimal value) {
        NumberFormat format = NumberFormat.getNumberInstance(Locale.FRANCE);
        // Les décimales du prix telles quelles : 2 650,40 USD, pas 2 650,4
        int decimals = Math.max(value.scale(), 0);
        format.setMinimumFractionDigits(decimals);
        format.setMaximumFractionDigits(decimals);
        return format.format(value);
    }
}
