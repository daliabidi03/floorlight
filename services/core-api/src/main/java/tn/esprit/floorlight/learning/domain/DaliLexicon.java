package tn.esprit.floorlight.learning.domain;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Le lexique de Dali (EXT-103) : les mots anglais, les mots de la derja tunisienne en lettres latines
 * et les abréviations du français écrit vite, ramenés aux mots français de nos contenus. Un mot
 * ramené à rien est un mot vide (« what », « chnowa », « koi »). Les mots inconnus restent tels
 * quels : la correction des fautes de frappe s'en occupe ensuite.
 */
public final class DaliLexicon {

    private static final List<String> NOTHING = List.of();

    /** L'anglais vers le français de nos contenus. */
    private static final Map<String, List<String>> ENGLISH = words(
            "what whats s is are does do did the a an of to in for on and or it its this that these those me i you"
                    + " can could would please about who which there here my your mean means meaning how where explain"
                    + " see show find tell much many will get",
            "",
            "why",
            "pourquoi",
            "place placing",
            "passer",
            "order",
            "ordre",
            "orders",
            "ordres",
            "limit",
            "limite",
            "market",
            "marche",
            "markets",
            "marches",
            "bond bonds",
            "obligation",
            "portfolio portfolios",
            "portefeuille",
            "pending waiting",
            "attend",
            "delete remove close",
            "supprimer",
            "account",
            "compte",
            "candlestick candlesticks candle candles",
            "bougie chandelier",
            "arena",
            "arene",
            "computed calculated",
            "calcule",
            "game",
            "jeux",
            "room",
            "salle",
            "history",
            "historique",
            "strategy strategies",
            "strategie",
            "results result",
            "resultats",
            "currency",
            "devise",
            "earn earned earnings",
            "gain",
            "progress",
            "progression",
            "academy",
            "academie",
            "lesson lessons",
            "lecons",
            "balance",
            "solde liquidites",
            "stock stocks share shares",
            "action",
            "buy",
            "acheter",
            "sell",
            "vendre",
            "risk risks",
            "risque",
            "return returns",
            "rendement",
            "volatility",
            "volatilite",
            "price prices",
            "prix",
            "chart charts graph",
            "graphique",
            "dashboard",
            "tableau bord",
            "es",
            "expected shortfall",
            "statistics stats",
            "statistiques",
            "log",
            "journal",
            "users user",
            "utilisateurs",
            "tomorrow",
            "demain",
            "trailing",
            "suiveur",
            "rate rates",
            "taux",
            "curve curves",
            "courbe",
            "fee fees commission commissions",
            "frais",
            "interest",
            "taux interet",
            "inflation",
            "inflation",
            "bank banks banking",
            "banque",
            "central",
            "centrale",
            "currency currencies",
            "devise",
            "pair pairs",
            "paire",
            "exchange",
            "change",
            "debt",
            "dette",
            "dividend dividends",
            "dividende",
            "earnings",
            "benefice",
            "maturity",
            "echeance",
            "coupon coupons",
            "coupon",
            "loss losses",
            "perte",
            "gain gains",
            "gain",
            "cash liquidity",
            "liquidites",
            "position positions",
            "position",
            "trade trades trading",
            "ordre",
            "chart",
            "graphique",
            "indicator indicators",
            "indicateur",
            "average",
            "moyenne",
            "moving",
            "mobile",
            "strike",
            "exercice",
            "premium",
            "prime",
            "hedge hedging",
            "couverture",
            "leverage",
            "levier",
            "insurance",
            "assurance",
            "claim claims",
            "sinistre",
            "reserve reserves reserving",
            "provision",
            "competition score",
            "score",
            "badge badges",
            "badge",
            "challenge challenges",
            "defi",
            "news headline headlines",
            "actualites",
            "sentiment",
            "sentiment",
            "prediction predictions forecast",
            "prediction",
            "agent",
            "agent",
            "report reports",
            "rapport",
            "unrealized unrealised",
            "latent",
            "pnl",
            "gain perte",
            "realized realised",
            "realise",
            "reset",
            "reinitialiser",
            "competition competitions contest contests",
            "concours",
            "up rise",
            "hausse",
            "screen",
            "ecran",
            "two-factor 2fa",
            "double authentification",
            "password",
            "mot passe",
            "page",
            "page");

    /** La derja tunisienne en lettres latines (chiffres pour les sons arabes : 3, 7, 9, 5). */
    private static final Map<String, List<String>> DERJA = words(
            "chnowa chnoua chnou chno chnouwa achnowa achnoua chnia chniya chneya chnya ma3neha ma3neh ma3nah ya3ni"
                    + " win wine nal9a nalka nal9ah nlawej mte3i mta3i mte3ek mta3ek mte3 mta3 mte3ou ta3 el w fi f bel"
                    + " men 3al ala hedha hedhi hadhi hadha elli ken ya fama famma mazel mezel chkoun chkon nheb n7eb"
                    + " na3ref n3ref lehna houni bech bach wala walla lel lil",
            "",
            "kifech kifeh kifach kifah",
            "comment",
            "n3adi n3addi na3mel",
            "passer",
            "3lech 3lach 3leh alech aleh",
            "pourquoi",
            "yestanna testanna yestana",
            "attend",
            "nfasa5 nfasakh nfasa7 nna77i na7i",
            "supprimer",
            "nechri nachri nichri",
            "acheter",
            "nbi3 nbe3",
            "vendre",
            "nerba7 rba7 rbe7 rbe7t nerbe7",
            "gain",
            "9addech 9adech kaddech 9adeh 9dech",
            "combien",
            "flous",
            "argent",
            "khsara khsart khsar",
            "perte",
            "yet7seb yt7seb ta7seb",
            "calcule",
            "aslema asslema 3aslema salam ahla ahlan",
            "bonjour",
            "choukran chokran ya3tik saha barcha",
            "merci",
            "nzid zid nzidou tzid",
            "ajouter",
            "nchouf chouf nchoufou tchouf",
            "voir",
            "mektoub mektouba mekteb",
            "ecrit",
            "soum soumha soumou essoum",
            "prix",
            "nbaddel baddel tbaddel",
            "changer",
            "n7el 7el nhel",
            "ouvrir",
            "na3mel a3mel ta3mel",
            "",
            "na9ra a9ra e9ra",
            "lire",
            "kalma kelma",
            "mot",
            "flousi",
            "argent",
            "ghodwa ghodoua",
            "demain",
            "dersi drous dars",
            "lecons",
            "9rit kret 9rayt",
            "lu",
            "nraja3 nraje3 nrajja3",
            "reinitialiser",
            "tjareb",
            "tester",
            "yetbaddel",
            "variation");

    /** Le français écrit vite et les fautes fréquentes qu'aucune distance d'édition ne corrige. */
    private static final Map<String, List<String>> SHORTHAND = words(
            "c sa ca cest stp svp jsp kwa",
            "",
            "koi",
            "quoi",
            "kesako",
            "quoi",
            "pk pq pkoi pourkoi pourqoi pourcoi porquoi",
            "pourquoi",
            "kesqe keske kske qesque kesk",
            "quoi",
            "koman coment komment",
            "comment",
            "los",
            "loss",
            "spread",
            "fourchette spread");

    /** Les mots qui disent l'anglais, sans être aussi des mots du français de la finance. */
    private static final Set<String> ENGLISH_MARKERS = Set.of(
            "what",
            "whats",
            "how",
            "where",
            "why",
            "is",
            "the",
            "my",
            "should",
            "which",
            "does",
            "hello",
            "hi",
            "hey",
            "thanks",
            "thank",
            "explain",
            "mean",
            "and",
            "can",
            "i",
            "much",
            "did",
            "earn",
            "will",
            "who",
            "won",
            "risk",
            "bond",
            "portfolio",
            "portfolios",
            "order",
            "pending",
            "account",
            "delete",
            "buy",
            "sell",
            "stock",
            "chart",
            "this",
            "progress",
            "academy",
            "lessons",
            "world",
            "cup",
            "tomorrow",
            "room",
            "game",
            "in",
            "best",
            "good",
            "time",
            "are",
            "do",
            "reset",
            "trailing",
            "unrealized",
            "yield",
            "curve",
            "rates",
            "fees",
            "earnings",
            "maturity",
            "hedge",
            "leverage",
            "forecast",
            "headlines",
            "here",
            "help");

    private DaliLexicon() {}

    /** Les mots d'une question ramenés au français de nos contenus, dans l'ordre. */
    /**
     * Les expressions de plusieurs mots, lues avant les mots seuls : « yield curve » est la courbe
     * des taux, pas un rendement (seul échec du jeu inédit du 13/11/2026, ADR-076).
     */
    private static final Map<List<String>, List<String>> PHRASES = Map.ofEntries(
            Map.entry(List.of("yield", "curve"), List.of("courbe", "taux")),
            Map.entry(List.of("yield", "to", "maturity"), List.of("rendement", "actuariel")),
            Map.entry(List.of("dividend", "yield"), List.of("rendement", "dividende")),
            Map.entry(List.of("market", "order"), List.of("ordre", "marche")),
            Map.entry(List.of("limit", "order"), List.of("ordre", "limite")),
            Map.entry(List.of("stop", "order"), List.of("ordre", "stop")),
            Map.entry(List.of("stop", "limit"), List.of("stop", "limite")),
            // Des mots que le français garde tels quels : « loss » n'y devient pas « perte » (AUD-08)
            Map.entry(List.of("stop", "loss"), List.of("stop", "loss")),
            Map.entry(List.of("take", "profit"), List.of("take", "profit")),
            Map.entry(List.of("pending", "order"), List.of("ordre", "attente")),
            Map.entry(List.of("exchange", "rate"), List.of("taux", "change")),
            Map.entry(List.of("stock", "exchange"), List.of("place", "cotation")),
            Map.entry(List.of("short", "selling"), List.of("vente", "decouvert")),
            Map.entry(List.of("risk", "free"), List.of("sans", "risque")),
            Map.entry(List.of("value", "at", "risk"), List.of("var")),
            Map.entry(List.of("call", "option"), List.of("option", "achat")),
            Map.entry(List.of("put", "option"), List.of("option", "vente")),
            Map.entry(List.of("stress", "test"), List.of("stress", "testing")),
            Map.entry(List.of("game", "room"), List.of("salle", "jeux")),
            Map.entry(List.of("policy", "rate"), List.of("taux", "directeur")),
            Map.entry(List.of("bid", "ask"), List.of("fourchette", "spread")),
            Map.entry(List.of("two", "factor"), List.of("double", "authentification")));

    private static final int LONGEST_PHRASE = 3;

    public static List<String> toFrench(List<String> words) {
        List<String> french = new ArrayList<>();
        int index = 0;
        while (index < words.size()) {
            int length = phraseLengthAt(words, index);
            if (length > 0) {
                french.addAll(PHRASES.get(words.subList(index, index + length)));
                index += length;
            } else {
                french.addAll(meaningOf(words.get(index)));
                index++;
            }
        }
        return List.copyOf(french);
    }

    /** La longueur de la plus longue expression connue qui commence à ce mot ; 0 s'il n'y en a pas. */
    private static int phraseLengthAt(List<String> words, int index) {
        for (int length = Math.min(LONGEST_PHRASE, words.size() - index); length >= 2; length--) {
            if (PHRASES.containsKey(words.subList(index, index + length))) {
                return length;
            }
        }
        return 0;
    }

    private static List<String> meaningOf(String word) {
        for (Map<String, List<String>> table : List.of(SHORTHAND, DERJA, ENGLISH)) {
            List<String> meaning = table.get(word);
            if (meaning != null) {
                return meaning;
            }
        }
        return List.of(word);
    }

    /**
     * La langue de la question : la derja dès qu'un de ses mots apparaît (ou un mot écrit avec les
     * chiffres de l'arabe, « 9addech »), l'anglais si ses mots l'emportent, sinon le français.
     */
    public static DaliLanguage languageOf(List<String> words) {
        long derja = words.stream().filter(DaliLexicon::isDerja).count();
        long english = words.stream().filter(ENGLISH_MARKERS::contains).count();
        if (derja > 0 && derja >= english) {
            return DaliLanguage.DERJA;
        }
        return english > 0 ? DaliLanguage.EN : DaliLanguage.FR;
    }

    /** Vrai si un mot dit la langue (anglais ou derja) : sinon, la question suit la conversation. */
    public static boolean hasLanguageMarker(List<String> words) {
        return words.stream().anyMatch(word -> isDerja(word) || ENGLISH_MARKERS.contains(word));
    }

    /** Vrai si un mot est de la derja : sans lui, « kesk », « cmt », « pr » sont du français abrégé. */
    public static boolean hasDerjaWord(List<String> words) {
        return words.stream().anyMatch(DaliLexicon::isDerja);
    }

    private static boolean isDerja(String word) {
        return DERJA.containsKey(word)
                        && !Set.of("el", "w", "f", "fi", "ya", "ala", "men").contains(word)
                || word.matches("[a-z]*[a-z][379][a-z]+|[379][a-z]{2,}");
    }

    /**
     * Une table : des groupes de mots (séparés par des espaces), chacun suivi de ce qu'ils veulent
     * dire en français (vide : un mot vide).
     */
    private static Map<String, List<String>> words(String... groupsAndMeanings) {
        Map<String, List<String>> table = new HashMap<>();
        for (int index = 0; index < groupsAndMeanings.length; index += 2) {
            String meaning = groupsAndMeanings[index + 1];
            List<String> french = meaning.isEmpty() ? NOTHING : List.of(meaning.split(" "));
            for (String word : groupsAndMeanings[index].split(" ")) {
                table.put(word, french);
            }
        }
        return Map.copyOf(table);
    }
}
