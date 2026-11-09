package tn.esprit.floorlight.learning.application;

import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.LearningSummaries;
import tn.esprit.floorlight.learning.domain.LearnerSummaries;

@Service
class LearningSummariesService implements LearningSummaries {

    private final LearnerSummaries summaries;

    LearningSummariesService(LearnerSummaries summaries) {
        this.summaries = summaries;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, LessonActivity> all() {
        return summaries.all().entrySet().stream()
                .collect(Collectors.toMap(
                        Map.Entry::getKey,
                        entry -> new LessonActivity(
                                entry.getValue().lessonsRead(), entry.getValue().lastActivityAt())));
    }
}
