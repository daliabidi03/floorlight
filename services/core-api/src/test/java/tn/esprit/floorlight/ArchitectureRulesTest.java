package tn.esprit.floorlight;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.Architectures.layeredArchitecture;
import static com.tngtech.archunit.library.GeneralCodingRules.NO_CLASSES_SHOULD_ACCESS_STANDARD_STREAMS;
import static com.tngtech.archunit.library.GeneralCodingRules.NO_CLASSES_SHOULD_USE_FIELD_INJECTION;
import static com.tngtech.archunit.library.GeneralCodingRules.NO_CLASSES_SHOULD_USE_JAVA_UTIL_LOGGING;
import static org.assertj.core.api.Assertions.assertThat;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.RestController;

/** Règles de CLAUDE.md §6 et §2, vérifiées à chaque build. */
@AnalyzeClasses(packages = "tn.esprit.floorlight", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureRulesTest {

    private static final String ROOT = "tn.esprit.floorlight";

    /**
     * Couches de chaque module : api → application → domain ; infrastructure → domain. L'api peut
     * lire les types du domaine pour construire ses DTO, jamais l'infrastructure.
     */
    @ArchTest
    static final ArchRule layersAreRespected = layeredArchitecture()
            .consideringOnlyDependenciesInLayers()
            .withOptionalLayers(true)
            .layer("API")
            .definedBy(ROOT + "..api..")
            .layer("Application")
            .definedBy(ROOT + "..application..")
            .layer("Domain")
            .definedBy(ROOT + "..domain..")
            .layer("Infrastructure")
            .definedBy(ROOT + "..infrastructure..")
            .whereLayer("API")
            .mayNotBeAccessedByAnyLayer()
            .whereLayer("Application")
            .mayOnlyBeAccessedByLayers("API")
            .whereLayer("Infrastructure")
            .mayNotBeAccessedByAnyLayer()
            .whereLayer("Domain")
            .mayOnlyBeAccessedByLayers("API", "Application", "Infrastructure");

    /**
     * Le contrat OpenAPI nomme chaque schéma par le nom simple de sa classe : deux DTO de même nom
     * dans deux contrôleurs n'en font qu'un, sans erreur, et le client TypeScript perd des champs.
     * Constaté le 03/11/2026 : l'exercice de l'éditeur avait effacé celui de l'élève.
     */
    @ArchTest
    static void apiContractsHaveDistinctNames(JavaClasses imported) {
        Map<String, List<String>> byName = imported.stream()
                .filter(type -> type.getPackageName().contains(".api"))
                .filter(type -> type.isRecord() || type.isEnum())
                .filter(type -> type.getSimpleName().matches(".*(Response|Request)"))
                .collect(Collectors.groupingBy(
                        JavaClass::getSimpleName, Collectors.mapping(JavaClass::getName, Collectors.toList())));
        assertThat(byName.entrySet().stream()
                        .filter(entry -> entry.getValue().size() > 1)
                        .map(entry -> entry.getKey() + " " + entry.getValue())
                        .toList())
                .isEmpty();
    }

    /** Le domaine contient les règles métier pures : aucune dépendance à Spring. */
    @ArchTest
    static final ArchRule domainDoesNotDependOnSpring = noClasses()
            .that()
            .resideInAPackage(ROOT + "..domain..")
            .should()
            .dependOnClassesThat()
            .resideInAPackage("org.springframework..")
            .allowEmptyShould(true);

    @ArchTest
    static final ArchRule controllersLiveInTheApiLayer = classes()
            .that()
            .areAnnotatedWith(RestController.class)
            .should()
            .resideInAPackage(ROOT + "..api..")
            .allowEmptyShould(true);

    /** Ni System.out ni printStackTrace : on journalise (CLAUDE.md, règle d'or 3). */
    @ArchTest
    static final ArchRule noStandardStreams = NO_CLASSES_SHOULD_ACCESS_STANDARD_STREAMS;

    @ArchTest
    static final ArchRule noJavaUtilLogging = NO_CLASSES_SHOULD_USE_JAVA_UTIL_LOGGING;

    /** Injection par constructeur uniquement : les dépendances d'une classe se lisent dans sa signature. */
    @ArchTest
    static final ArchRule noFieldInjection = NO_CLASSES_SHOULD_USE_FIELD_INJECTION;
}
