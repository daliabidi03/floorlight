package tn.esprit.floorlight.trading.application;

import java.math.BigDecimal;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.portfolio.TradeSettlements;
import tn.esprit.floorlight.portfolio.TradeSettlements.Settlement;
import tn.esprit.floorlight.shared.CsvDocument;
import tn.esprit.floorlight.trading.domain.ExecutionExport;
import tn.esprit.floorlight.trading.domain.ExecutionExport.ExportLine;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryCriteria;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistorySort;

/**
 * L'export détaillé de l'historique (EXT-147, ADR-091) : une ligne par exécution, 36 colonnes, au
 * format d'Excel en français (« ; », virgule décimale, BOM), une ligne de totaux par devise de
 * portefeuille, et le dictionnaire des colonnes dans un second fichier. Rien n'est reconstitué : ce
 * que la base n'a pas gardé est écrit « non enregistré ».
 */
@Service
public class ExecutionExportService {

    /** Au-delà, l'export s'arrête et le dit : un fichier de cette taille s'ouvre encore dans Excel. */
    public static final int MAX_LINES = 10_000;

    static final String NOT_RECORDED = "non enregistré";
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final DateTimeFormatter OFFSET = DateTimeFormatter.ofPattern("xxx");

    private static final Map<String, String> SIDES = Map.of("BUY", "Achat", "SELL", "Vente");
    private static final Map<String, String> TYPES =
            Map.of("MARKET", "Au marché", "LIMIT", "À cours limité", "STOP", "Stop", "STOP_LIMIT", "Stop limite");
    private static final Map<String, String> VALIDITIES = Map.of("DAY", "Jour", "GTC", "Jusqu'à annulation");
    private static final Map<String, String> SOURCES = Map.of(
            "MANUAL", "Manuel",
            "STOP_LOSS", "Stop-loss",
            "TAKE_PROFIT", "Take-profit",
            "TRAILING_STOP", "Stop suiveur",
            "STRATEGY", "Stratégie automatique");
    private static final Map<String, String> PRICE_SOURCES = Map.of(
            "SIMULATED", "Simulé",
            "HISTORICAL_REPLAY", "Rejeu historique",
            "REAL_DELAYED", "Réel différé",
            "COMPUTED_FROM_CURVE", "Calculé (courbe officielle)");
    private static final Map<String, String> LIGHTS = Map.of("GREEN", "Vert", "ORANGE", "Orange", "RED", "Rouge");
    private static final Map<String, String> CLASSES =
            Map.of("EQUITY", "Action", "BOND", "Obligation", "COMMODITY", "Matière première", "FOREX", "Devise");

    /** Une exécution, son règlement dans le portefeuille et son instrument. */
    record Row(ExportLine line, Optional<Settlement> settlement, Optional<InstrumentTerms> terms, ZoneId zone) {

        ZonedDateTime local() {
            return line.executedAt().atZone(zone);
        }

        BigDecimal rate() {
            return settlement.flatMap(Settlement::exchangeRate).orElse(BigDecimal.ONE);
        }

        BigDecimal totalCost() {
            return line.commission().add(line.spreadCost()).add(line.impactCost());
        }
    }

    /** Une colonne : son titre, sa définition (le dictionnaire) et sa valeur. */
    record Column(String header, String definition, Function<Row, String> value) {}

    static final List<Column> COLUMNS = List.of(
            new Column(
                    "Date et heure",
                    "Moment de l'exécution, dans votre fuseau horaire (AAAA-MM-JJ HH:MM:SS).",
                    row -> row.local().format(DATE_TIME)),
            new Column(
                    "Fuseau horaire",
                    "Fuseau de la colonne précédente et son décalage avec UTC ce jour-là.",
                    row -> row.zone().getId() + " (UTC" + row.local().format(OFFSET) + ")"),
            new Column(
                    "Portefeuille",
                    "Nom du portefeuille virtuel.",
                    row -> row.settlement().map(Settlement::portfolioName).orElse("")),
            new Column(
                    "Devise du portefeuille",
                    "Devise de référence du portefeuille (ISO 4217).",
                    row -> row.settlement().map(Settlement::referenceCurrency).orElse("")),
            new Column(
                    "Identifiant de l'ordre",
                    "Identifiant unique de l'ordre ; un ordre peut avoir plusieurs exécutions.",
                    row -> row.line().orderId().toString()),
            new Column(
                    "Identifiant de l'exécution",
                    "Identifiant unique de l'exécution (journal en ajout seul).",
                    row -> row.line().executionId().toString()),
            new Column(
                    "Symbole",
                    "Symbole de l'instrument sur la plateforme.",
                    row -> row.line().symbol()),
            new Column(
                    "Nom de l'instrument",
                    "Nom de l'instrument dans le catalogue.",
                    row -> row.terms().map(InstrumentTerms::name).orElse("")),
            new Column(
                    "ISIN",
                    "Code ISIN publié (Wikidata) ; vide quand le catalogue ne le connaît pas.",
                    row -> row.terms().flatMap(InstrumentTerms::isin).orElse("")),
            new Column(
                    "Classe d'actifs",
                    "Action, obligation, matière première ou devise.",
                    row -> row.terms()
                            .map(terms -> CLASSES.getOrDefault(terms.assetClass(), terms.assetClass()))
                            .orElse("")),
            new Column(
                    "Place de cotation",
                    "Code de la place où l'instrument est coté.",
                    row -> row.terms().map(InstrumentTerms::marketCode).orElse("")),
            new Column(
                    "Devise de l'instrument",
                    "Devise de cotation : celle des prix et des coûts ci-dessous.",
                    row -> row.line().currency()),
            new Column(
                    "Sens",
                    "Achat ou vente.",
                    row -> SIDES.get(row.line().side().name())),
            new Column(
                    "Type d'ordre",
                    "Au marché, à cours limité, stop ou stop limite.",
                    row -> TYPES.get(row.line().orderType().name())),
            new Column(
                    "Validité",
                    "Jour : l'ordre expire à la clôture de sa place ; sinon jusqu'à annulation.",
                    row -> VALIDITIES.get(row.line().timeInForce().name())),
            new Column(
                    "Quantité", "Quantité exécutée.", row -> number(row.line().quantity())),
            new Column(
                    "Prix limite",
                    "Prix limite de l'ordre ; vide s'il n'en a pas.",
                    row -> row.line()
                            .limitPrice()
                            .map(ExecutionExportService::number)
                            .orElse("")),
            new Column(
                    "Prix de déclenchement",
                    "Prix stop de l'ordre ; vide s'il n'en a pas.",
                    row -> row.line()
                            .stopPrice()
                            .map(ExecutionExportService::number)
                            .orElse("")),
            new Column(
                    "Prix exécuté",
                    "Prix obtenu, fourchette et glissement compris (devise de l'instrument).",
                    row -> number(row.line().price())),
            new Column(
                    "Dernier cours",
                    "Dernier cours donné au modèle d'exécution avant l'exécution.",
                    row -> number(row.line().referencePrice())),
            new Column(
                    "Nature du cours",
                    "Simulé, rejeu historique, réel différé ou calculé ; « non enregistré » avant le 17/11/2026.",
                    row -> row.line().priceSource().map(PRICE_SOURCES::get).orElse(NOT_RECORDED)),
            new Column(
                    "Taux de change",
                    "1 unité de la devise de l'instrument en devise du portefeuille ; 1 pour une même devise.",
                    row -> number(row.rate())),
            new Column(
                    "Nature du taux",
                    "Origine du taux ; vide pour une même devise.",
                    row -> row.settlement()
                            .flatMap(Settlement::exchangeRateSource)
                            .map(PRICE_SOURCES::get)
                            .orElse("")),
            new Column(
                    "Montant (devise de l'instrument)",
                    "Quantité × prix exécuté.",
                    row -> number(row.line().notional())),
            new Column(
                    "Mouvement de liquidités (devise du portefeuille)",
                    "Montant converti : négatif pour un achat (sortie), positif pour une vente ; frais non compris.",
                    row -> row.settlement()
                            .map(Settlement::cashMovement)
                            .map(ExecutionExportService::number)
                            .orElse("")),
            new Column(
                    "Fourchette (devise de l'instrument)",
                    "Coût de l'écart entre achat et vente, déjà dans le prix.",
                    row -> number(row.line().spreadCost())),
            new Column(
                    "Glissement (devise de l'instrument)",
                    "Coût de l'impact de l'ordre sur le cours, déjà dans le prix.",
                    row -> number(row.line().impactCost())),
            new Column(
                    "Frais de courtage (devise de l'instrument)",
                    "Frais payés en plus du prix.",
                    row -> number(row.line().commission())),
            new Column(
                    "Coût total (devise de l'instrument)",
                    "Fourchette + glissement + frais.",
                    row -> number(row.totalCost())),
            new Column(
                    "Coût total (devise du portefeuille)",
                    "Coût total × taux de change.",
                    row -> number(row.totalCost().multiply(row.rate()))),
            new Column(
                    "Résultat réalisé (devise du portefeuille)",
                    "Gain ou perte d'une vente, frais compris ; vide pour un achat.",
                    row -> row.settlement()
                            .flatMap(Settlement::realizedPnl)
                            .map(ExecutionExportService::number)
                            .orElse("")),
            new Column(
                    "Position après",
                    "Quantité détenue après l'exécution, depuis la dernière remise à zéro.",
                    row -> row.settlement()
                            .map(Settlement::positionAfter)
                            .map(ExecutionExportService::number)
                            .orElse("")),
            new Column(
                    "Liquidités après (devise du portefeuille)",
                    "Liquidités du portefeuille après l'exécution et ses frais.",
                    row -> row.settlement()
                            .map(Settlement::cashAfter)
                            .map(ExecutionExportService::number)
                            .orElse("")),
            new Column(
                    "Feu de risque au passage",
                    "Feu des limites revérifiées au passage de l'ordre ; vide pour une protection ; « non enregistré » avant le 17/11/2026.",
                    row -> row.line()
                            .riskLight()
                            .map(LIGHTS::get)
                            .orElse(row.line().source().isCheckedAgainstRiskLimits() ? NOT_RECORDED : "")),
            new Column(
                    "Origine",
                    "Manuel, protection (stop-loss, take-profit, stop suiveur) ou stratégie automatique.",
                    row -> SOURCES.get(row.line().source().name())),
            new Column(
                    "Raison de l'ordre",
                    "La raison écrite par l'auteur au passage de l'ordre, si elle existe.",
                    row -> row.line().note().orElse("")));

    private final ExecutionExport export;
    private final TradeSettlements settlements;
    private final InstrumentCatalogue catalogue;
    private final ExecutionHistoryService history;

    ExecutionExportService(
            ExecutionExport export,
            TradeSettlements settlements,
            InstrumentCatalogue catalogue,
            ExecutionHistoryService history) {
        this.export = export;
        this.settlements = settlements;
        this.catalogue = catalogue;
        this.history = history;
    }

    /** Le fichier et ce qu'il contient : nombre de lignes exportées et nombre total trouvé. */
    public record ExportFile(String csv, int exported, long total) {}

    @Transactional(readOnly = true)
    public ExportFile export(HistoryCriteria criteria, HistorySort sort, ZoneId zone) {
        // Le portefeuille d'un autre compte : 404, jamais un fichier vide (AUD-20)
        history.requireOwnedPortfolio(criteria);
        List<ExportLine> lines = export.lines(criteria, sort, MAX_LINES);
        long total = lines.size() < MAX_LINES ? lines.size() : export.count(criteria);
        Map<UUID, Settlement> settled = settlements.of(
                criteria.ownerId(), lines.stream().map(ExportLine::executionId).toList());
        List<Row> rows = lines.stream()
                .map(line -> new Row(
                        line,
                        Optional.ofNullable(settled.get(line.executionId())),
                        catalogue.find(line.symbol()),
                        zone))
                .toList();
        CsvDocument document =
                new CsvDocument(COLUMNS.stream().map(Column::header).toList());
        rows.forEach(row -> document.line(
                COLUMNS.stream().map(column -> column.value().apply(row)).toList()));
        totals(rows).forEach(document::line);
        return new ExportFile(document.text(), lines.size(), total);
    }

    /** Le dictionnaire : chaque colonne et sa définition, dans l'ordre du fichier. */
    public String dictionary() {
        CsvDocument document = new CsvDocument(List.of("Colonne", "Définition"));
        COLUMNS.forEach(column -> document.line(List.of(column.header(), column.definition())));
        document.line(List.of(
                "Ligne « Total »",
                "Une par devise de portefeuille : nombre d'exécutions, mouvements, coûts et résultats additionnés."));
        return document.text();
    }

    /** Une ligne de totaux par devise de portefeuille : on n'additionne jamais deux devises. */
    static List<List<String>> totals(List<Row> rows) {
        Map<String, List<Row>> byCurrency = new TreeMap<>();
        rows.stream()
                .filter(row -> row.settlement().isPresent())
                .forEach(row -> byCurrency
                        .computeIfAbsent(row.settlement().get().referenceCurrency(), currency -> new ArrayList<>())
                        .add(row));
        List<List<String>> lines = new ArrayList<>();
        byCurrency.forEach((currency, group) -> {
            List<String> cells =
                    new ArrayList<>(COLUMNS.stream().map(column -> "").toList());
            cells.set(index("Date et heure"), "Total " + currency);
            cells.set(index("Portefeuille"), group.size() + (group.size() > 1 ? " exécutions" : " exécution"));
            cells.set(index("Devise du portefeuille"), currency);
            cells.set(
                    index("Mouvement de liquidités (devise du portefeuille)"),
                    number(sum(group, row -> row.settlement().get().cashMovement())));
            cells.set(
                    index("Coût total (devise du portefeuille)"),
                    number(sum(group, row -> row.totalCost().multiply(row.rate()))));
            cells.set(
                    index("Résultat réalisé (devise du portefeuille)"),
                    number(sum(
                            group, row -> row.settlement().get().realizedPnl().orElse(BigDecimal.ZERO))));
            lines.add(cells);
        });
        return lines;
    }

    private static BigDecimal sum(List<Row> rows, Function<Row, BigDecimal> value) {
        return rows.stream().map(value).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static int index(String header) {
        for (int position = 0; position < COLUMNS.size(); position++) {
            if (COLUMNS.get(position).header().equals(header)) {
                return position;
            }
        }
        throw new IllegalArgumentException(header);
    }

    /** Un nombre comme Excel l'attend en français : virgule décimale, sans séparateur de milliers. */
    static String number(BigDecimal value) {
        return value.stripTrailingZeros().toPlainString().replace('.', ',');
    }
}
