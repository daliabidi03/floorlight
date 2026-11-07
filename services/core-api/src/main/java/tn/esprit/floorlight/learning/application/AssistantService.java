package tn.esprit.floorlight.learning.application;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.learning.domain.CourseOutline;
import tn.esprit.floorlight.learning.domain.GlossaryAssistant;
import tn.esprit.floorlight.learning.domain.LessonOutline;
import tn.esprit.floorlight.learning.domain.VocabularyAssistant;
import tn.esprit.floorlight.learning.domain.VocabularyAssistant.AssistantEntry;
import tn.esprit.floorlight.learning.domain.VocabularyAssistant.AssistantMatch;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/** L'assistant pédagogique (EXT-09) : optionnel, et jamais relié à un service payant. */
@Service
public class AssistantService {

    private final GlossaryQueries glossary;
    private final AcademyQueries academy;
    private final VocabularyAssistant assistant = new GlossaryAssistant();
    private final boolean isEnabled;

    AssistantService(
            GlossaryQueries glossary,
            AcademyQueries academy,
            @Value("${floorlight.assistant.enabled:true}") boolean isEnabled) {
        this.glossary = glossary;
        this.academy = academy;
        this.isEnabled = isEnabled;
    }

    public boolean isEnabled() {
        return isEnabled;
    }

    /** Une réponse ; {@code match} vide si le glossaire ne connaît pas ce mot. */
    public record AssistantReply(Optional<AssistantMatch> match, Map<String, String> lessonTitles) {}

    public AssistantReply answer(String question) {
        if (!isEnabled) {
            throw new BusinessException(
                    Kind.UNAVAILABLE, "ASSISTANT_DISABLED", "L'assistant est désactivé sur cette plateforme.");
        }
        List<AssistantEntry> entries = glossary.allTerms().stream()
                .map(entry -> new AssistantEntry(
                        entry.term().code(),
                        entry.term().term(),
                        entry.term().definition(),
                        entry.term().example(),
                        entry.lessonSlug()))
                .toList();
        return new AssistantReply(assistant.answer(question, entries), lessonTitles());
    }

    private Map<String, String> lessonTitles() {
        return academy.courses().stream()
                .map(CourseOutline::lessons)
                .flatMap(List::stream)
                .collect(Collectors.toMap(LessonOutline::slug, LessonOutline::title, (first, second) -> first));
    }
}
