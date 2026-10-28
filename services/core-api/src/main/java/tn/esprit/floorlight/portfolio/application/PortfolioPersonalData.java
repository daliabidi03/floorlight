package tn.esprit.floorlight.portfolio.application;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransaction;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransactions;
import tn.esprit.floorlight.portfolio.domain.Portfolios;
import tn.esprit.floorlight.shared.PersonalDataSection;

/** Section « portefeuilles » de l'export des données personnelles (SEC-05) : chaque portefeuille et son journal. */
@Component
class PortfolioPersonalData implements PersonalDataSection {

    private final Portfolios portfolios;
    private final PortfolioTransactions transactions;

    PortfolioPersonalData(Portfolios portfolios, PortfolioTransactions transactions) {
        this.portfolios = portfolios;
        this.transactions = transactions;
    }

    @Override
    public String name() {
        return "portefeuilles";
    }

    @Override
    @Transactional(readOnly = true)
    public Object exportFor(UUID userId) {
        return portfolios.findByOwner(userId).stream().map(this::export).toList();
    }

    private Map<String, Object> export(Portfolio portfolio) {
        Map<String, Object> section = new LinkedHashMap<>();
        section.put("name", portfolio.name());
        section.put("referenceCurrency", portfolio.referenceCurrency().name());
        section.put("initialCapital", portfolio.initialCapital().toPlainString());
        section.put("cash", portfolio.cash().toPlainString());
        section.put("createdAt", portfolio.createdAt().toString());
        section.put("journal", journal(transactions.findByPortfolio(portfolio.id())));
        return section;
    }

    private static List<Map<String, Object>> journal(List<PortfolioTransaction> lines) {
        return lines.stream()
                .map(line -> {
                    Map<String, Object> exported = new LinkedHashMap<>();
                    exported.put("occurredAt", line.occurredAt().toString());
                    exported.put("kind", line.kind().name());
                    exported.put("amount", line.amount().toPlainString());
                    exported.put("cashAfter", line.cashAfter().toPlainString());
                    exported.put("description", line.description());
                    return exported;
                })
                .toList();
    }
}
