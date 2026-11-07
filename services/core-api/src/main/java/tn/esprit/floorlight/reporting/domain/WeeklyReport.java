package tn.esprit.floorlight.reporting.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.hibernate.annotations.Immutable;

/** Un rapport produit : une photographie, jamais recalculée. En ajout seul. */
@Entity
@Immutable
@Table(name = "weekly_reports")
public class WeeklyReport {

    @Id
    private UUID id;

    @Column(name = "portfolio_id")
    private UUID portfolioId;

    @Column(name = "owner_id")
    private UUID ownerId;

    @Column(name = "portfolio_name")
    private String portfolioName;

    @Column(name = "first_day")
    private LocalDate firstDay;

    @Column(name = "last_day")
    private LocalDate lastDay;

    private String content;

    @Column(name = "created_at")
    private Instant createdAt;

    /** Réservé à JPA. */
    protected WeeklyReport() {}

    public WeeklyReport(
            UUID id,
            UUID portfolioId,
            UUID ownerId,
            String portfolioName,
            ReportWeek week,
            String content,
            Instant createdAt) {
        this.id = id;
        this.portfolioId = portfolioId;
        this.ownerId = ownerId;
        this.portfolioName = portfolioName;
        this.firstDay = week.firstDay();
        this.lastDay = week.lastDay();
        this.content = content;
        this.createdAt = createdAt;
    }

    public UUID id() {
        return id;
    }

    public UUID portfolioId() {
        return portfolioId;
    }

    public UUID ownerId() {
        return ownerId;
    }

    public String portfolioName() {
        return portfolioName;
    }

    public LocalDate firstDay() {
        return firstDay;
    }

    public LocalDate lastDay() {
        return lastDay;
    }

    public String content() {
        return content;
    }

    public Instant createdAt() {
        return createdAt;
    }
}
