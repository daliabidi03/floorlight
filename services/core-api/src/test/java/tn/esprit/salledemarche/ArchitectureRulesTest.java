package tn.esprit.salledemarche;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.Architectures.layeredArchitecture;
import static com.tngtech.archunit.library.GeneralCodingRules.NO_CLASSES_SHOULD_ACCESS_STANDARD_STREAMS;
import static com.tngtech.archunit.library.GeneralCodingRules.NO_CLASSES_SHOULD_USE_FIELD_INJECTION;
import static com.tngtech.archunit.library.GeneralCodingRules.NO_CLASSES_SHOULD_USE_JAVA_UTIL_LOGGING;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.springframework.web.bind.annotation.RestController;

/** Règles de CLAUDE.md §6 et §2, vérifiées à chaque build. */
@AnalyzeClasses(packages = "tn.esprit.salledemarche", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureRulesTest {

    private static final String ROOT = "tn.esprit.salledemarche";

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
