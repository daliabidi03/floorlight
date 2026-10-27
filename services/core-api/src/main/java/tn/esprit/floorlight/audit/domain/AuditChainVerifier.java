package tn.esprit.floorlight.audit.domain;

/**
 * Vérification de la chaîne, ligne après ligne, dans l'ordre des numéros (EXT-07). S'arrête à la
 * première ligne altérée et dit pourquoi.
 *
 * <ul>
 *   <li>{@code previousHash} ne correspond pas à la ligne d'avant : une ligne a été supprimée, insérée
 *       ou déplacée juste avant celle-ci ;
 *   <li>l'empreinte recalculée diffère de {@code hash} : le contenu de la ligne a été modifié.
 * </ul>
 */
public final class AuditChainVerifier {

    /** Nature de l'altération détectée. */
    public enum Problem {
        CHAIN_BROKEN("La chaîne est rompue : une ligne a été supprimée, insérée ou déplacée juste avant celle-ci."),
        CONTENT_MODIFIED("Le contenu de cette ligne a été modifié après son enregistrement.");

        private final String explanation;

        Problem(String explanation) {
            this.explanation = explanation;
        }

        public String explanation() {
            return explanation;
        }
    }

    /** Résultat : intacte, ou première ligne altérée et raison. */
    public record Result(
            boolean isIntact, long checkedCount, String lastHash, Long firstBrokenEntryId, Problem problem) {}

    private final AuditChain chain;
    private String expectedPreviousHash = AuditChain.GENESIS_HASH;
    private long checkedCount;
    private Long firstBrokenEntryId;
    private Problem problem;

    public AuditChainVerifier(AuditChain chain) {
        this.chain = chain;
    }

    /** Vérifie la ligne suivante de la chaîne ; sans effet après la première altération. */
    public void accept(AuditEntry entry) {
        if (firstBrokenEntryId != null) {
            return;
        }
        if (!expectedPreviousHash.equals(entry.previousHash())) {
            fail(entry, Problem.CHAIN_BROKEN);
            return;
        }
        if (!chain.hashOf(entry).equals(entry.hash())) {
            fail(entry, Problem.CONTENT_MODIFIED);
            return;
        }
        expectedPreviousHash = entry.hash();
        checkedCount++;
    }

    private void fail(AuditEntry entry, Problem detected) {
        firstBrokenEntryId = entry.id();
        problem = detected;
    }

    public Result result() {
        return new Result(firstBrokenEntryId == null, checkedCount, expectedPreviousHash, firstBrokenEntryId, problem);
    }
}
