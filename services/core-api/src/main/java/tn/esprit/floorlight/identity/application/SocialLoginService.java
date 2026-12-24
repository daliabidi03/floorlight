package tn.esprit.floorlight.identity.application;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.DeviceFingerprint;
import tn.esprit.floorlight.identity.domain.EmailFingerprint;
import tn.esprit.floorlight.identity.domain.EmailIdentity;
import tn.esprit.floorlight.identity.domain.ExternalIdentities;
import tn.esprit.floorlight.identity.domain.ExternalIdentityLink;
import tn.esprit.floorlight.identity.domain.IdentityMailer;
import tn.esprit.floorlight.identity.domain.OidcClient;
import tn.esprit.floorlight.identity.domain.OidcClient.OidcFailure;
import tn.esprit.floorlight.identity.domain.OidcEmailRequest;
import tn.esprit.floorlight.identity.domain.OidcEmailRequests;
import tn.esprit.floorlight.identity.domain.OidcIdentity;
import tn.esprit.floorlight.identity.domain.OidcProvider;
import tn.esprit.floorlight.identity.domain.OidcRequest;
import tn.esprit.floorlight.identity.domain.OidcRequests;
import tn.esprit.floorlight.identity.domain.OpaqueToken;
import tn.esprit.floorlight.identity.domain.Pkce;
import tn.esprit.floorlight.identity.domain.TokenPurpose;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.identity.domain.UserPreferences;
import tn.esprit.floorlight.identity.domain.UserPreferencesStore;
import tn.esprit.floorlight.shared.AuditAction;

/**
 * La connexion avec Google, Microsoft, Facebook, X, Apple ou le fournisseur de test (EXT-50, EXT-51,
 * EXT-95, ADR-051, ADR-070).
 *
 * <p>Jamais de liaison sur une adresse que le fournisseur ne dit pas vérifiée : le titulaire du
 * compte confirme alors par le lien reçu à son adresse (D2). Un fournisseur qui ne donne aucune
 * adresse fait saisir la sienne à la personne, qui la confirme par le lien reçu (ADR-070). Le retour
 * du fournisseur ne pose aucune session : il rend un ticket d'une minute, échangé par la page de
 * Floorlight (D1). Le fournisseur de test n'est montré et accepté qu'avec la clé des tests.
 */
@Service
public class SocialLoginService {

    /** Une liaison en attente se confirme dans les 24 heures. */
    static final Duration LINK_CONFIRMATION_LIFETIME = Duration.ofHours(24);

    private static final int MAX_DISPLAY_NAME_LENGTH = 40;
    private static final String DEFAULT_DISPLAY_NAME = "Nouveau joueur";

    private final OidcClient client;
    private final OidcRequests requests;
    private final OidcEmailRequests emailRequests;
    private final ExternalIdentities links;
    private final UserAccounts accounts;
    private final UserPreferencesStore preferences;
    private final EmailFingerprint emailFingerprint;
    private final OneTimeTokens oneTimeTokens;
    private final IdentityMailer mailer;
    private final IdentityAudit audit;
    private final AuthenticationService authentication;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    SocialLoginService(
            OidcClient client,
            OidcRequests requests,
            OidcEmailRequests emailRequests,
            ExternalIdentities links,
            UserAccounts accounts,
            UserPreferencesStore preferences,
            EmailFingerprint emailFingerprint,
            OneTimeTokens oneTimeTokens,
            IdentityMailer mailer,
            IdentityAudit audit,
            AuthenticationService authentication,
            Clock clock) {
        this.client = client;
        this.requests = requests;
        this.emailRequests = emailRequests;
        this.links = links;
        this.accounts = accounts;
        this.preferences = preferences;
        this.emailFingerprint = emailFingerprint;
        this.oneTimeTokens = oneTimeTokens;
        this.mailer = mailer;
        this.audit = audit;
        this.authentication = authentication;
        this.clock = clock;
    }

    /** L'adresse du fournisseur, et la valeur du cookie qui lie la demande à ce navigateur. */
    public record Started(String authorizationUrl, String binding) {}

    /** Ce que la page de Floorlight montre au retour du fournisseur. */
    public sealed interface Returned {

        /** Le ticket qui achève la connexion (avec la 2FA si elle est activée). */
        record Ticket(String value) implements Returned {}

        /** Une liaison attend la confirmation envoyée à l'adresse du compte. */
        record LinkPending(String emailHint) implements Returned {}

        /** Un compte créé attend la confirmation de son adresse. */
        record AccountPending() implements Returned {}

        /** La liaison demandée depuis le profil existait déjà. */
        record AlreadyLinked() implements Returned {}

        /** Le fournisseur n'a donné aucune adresse : la personne en saisit une (jeton de 30 minutes). */
        record EmailNeeded(String request) implements Returned {}

        record Failed(String code) implements Returned {}
    }

    /** Un bouton de l'écran : activé si les clés du fournisseur sont dans l'environnement. */
    public record ProviderChoice(OidcProvider provider, boolean isEnabled) {}

    /**
     * Google, Microsoft, Facebook et X toujours, activés ou non (EXT-95) ; Apple s'il est activé ; le
     * fournisseur de test seulement pour les tests, avec leur clé (EXT-94).
     */
    public List<ProviderChoice> providers(boolean hasTestAccess) {
        Set<OidcProvider> configured = client.configured();
        List<ProviderChoice> choices = new ArrayList<>();
        for (OidcProvider provider : OidcProvider.ALWAYS_SHOWN) {
            choices.add(new ProviderChoice(provider, configured.contains(provider)));
        }
        if (configured.contains(OidcProvider.APPLE)) {
            choices.add(new ProviderChoice(OidcProvider.APPLE, true));
        }
        if (hasTestAccess && configured.contains(OidcProvider.TEST)) {
            choices.add(new ProviderChoice(OidcProvider.TEST, true));
        }
        return choices;
    }

    @Transactional
    public Started start(OidcProvider provider, OidcRequest.Intent intent, UUID userId, boolean hasTestAccess) {
        return start(provider, intent, userId, hasTestAccess, null);
    }

    /**
     * @param origin l'origine de la page qui demande la connexion (en-tête {@code Origin}) : un tunnel
     *     permis y fait revenir le navigateur (ADR-075) ; sinon, l'adresse par défaut
     */
    @Transactional
    public Started start(
            OidcProvider provider, OidcRequest.Intent intent, UUID userId, boolean hasTestAccess, String origin) {
        boolean isHidden = provider == OidcProvider.TEST && !hasTestAccess;
        if (isHidden || !client.configured().contains(provider)) {
            throw IdentityErrors.providerUnavailable();
        }
        Instant now = clock.instant();
        OpaqueToken state = OpaqueToken.generate(random);
        OpaqueToken nonce = OpaqueToken.generate(random);
        OpaqueToken binding = OpaqueToken.generate(random);
        String redirectBase = client.redirectBaseFor(origin);
        requests.save(
                new OidcRequest(
                        state.hash(),
                        provider,
                        intent,
                        userId,
                        nonce.value(),
                        binding.hash(),
                        now.plus(OidcRequest.LIFETIME),
                        redirectBase),
                now);
        String url = client.authorizationUrl(
                provider, state.value(), nonce.value(), Pkce.challengeOf(verifierOf(state.value())), redirectBase);
        return new Started(url, binding.value());
    }

    /**
     * Le retour du fournisseur : la demande doit exister, venir de ce navigateur, être encore valable
     * et ne servir qu'une fois ; puis le code est échangé et le jeton d'identité vérifié.
     */
    @Transactional
    public Returned returned(OidcProvider provider, String code, String state, String error, String binding) {
        Instant now = clock.instant();
        if (state == null || state.isBlank()) {
            return new Returned.Failed("STATE_MISSING");
        }
        Optional<OidcRequest> found = requests.consume(OpaqueToken.hashOf(state), now);
        if (found.isEmpty() || found.get().provider() != provider) {
            return new Returned.Failed("REQUEST_EXPIRED");
        }
        OidcRequest request = found.get();
        if (binding == null || !OpaqueToken.hashOf(binding).equals(request.bindingHash())) {
            return new Returned.Failed("OTHER_BROWSER");
        }
        if (error != null || code == null || code.isBlank()) {
            return new Returned.Failed("REFUSED");
        }
        OidcIdentity identity;
        try {
            identity = client.identify(provider, code, verifierOf(state), request.nonce(), request.redirectBase());
        } catch (OidcFailure failure) {
            return new Returned.Failed("PROVIDER_ERROR");
        }
        return request.intent() == OidcRequest.Intent.LINK
                ? linkFromProfile(request.userId(), identity, now)
                : login(identity, now);
    }

    /** La page de Floorlight échange le ticket : la connexion s'achève comme avec un mot de passe. */
    @Transactional
    public LoginOutcome complete(String ticket, DeviceFingerprint device) {
        UUID userId = oneTimeTokens
                .consume(ticket, TokenPurpose.SOCIAL_LOGIN, clock.instant())
                .userId();
        return authentication.continueVerifiedLogin(userId, device);
    }

    @Transactional
    public void confirmLink(String rawToken) {
        Instant now = clock.instant();
        ExternalIdentityLink link = links.findPendingByTokenHash(OpaqueToken.hashOf(rawToken))
                .filter(pending ->
                        pending.createdAt().plus(LINK_CONFIRMATION_LIFETIME).isAfter(now))
                .orElseThrow(IdentityErrors::invalidToken);
        if (!links.confirm(link.id(), now)) {
            throw IdentityErrors.invalidToken();
        }
        UserAccount user = accounts.findById(link.userId()).orElseThrow(IdentityErrors::invalidToken);
        audit.ownAction(
                user,
                AuditAction.EXTERNAL_IDENTITY_LINKED,
                Map.of("provider", link.provider().name()));
        user.email()
                .ifPresent(email -> mailer.sendAccountLinkedNotice(
                        email, user.displayName(), link.provider().label()));
    }

    /**
     * L'adresse saisie après un fournisseur qui n'en donnait pas : jamais tenue pour vérifiée. Un
     * compte existant n'est relié qu'après le lien reçu à son adresse ; un compte nouveau attend la
     * confirmation de l'adresse saisie.
     */
    @Transactional
    public Returned provideEmail(String rawRequest, String email) {
        Instant now = clock.instant();
        OidcEmailRequest request =
                emailRequests.consume(OpaqueToken.hashOf(rawRequest), now).orElseThrow(IdentityErrors::invalidToken);
        OidcIdentity identity =
                new OidcIdentity(request.provider(), request.subject(), email.strip(), false, request.displayName());
        return login(identity, now);
    }

    @Transactional(readOnly = true)
    public List<ExternalIdentityLink> linksOf(UUID userId) {
        return links.findAllOf(userId);
    }

    /** Délier, sauf le dernier moyen d'entrer d'un compte sans mot de passe. */
    @Transactional
    public void unlink(UUID userId, UUID linkId) {
        UserAccount user = accounts.findByIdForUpdate(userId).orElseThrow(IdentityErrors::userNotFound);
        List<ExternalIdentityLink> owned = links.findAllOf(userId);
        ExternalIdentityLink link = owned.stream()
                .filter(candidate -> candidate.id().equals(linkId))
                .findFirst()
                .orElseThrow(IdentityErrors::linkNotFound);
        long otherWaysIn = owned.stream()
                        .filter(ExternalIdentityLink::isActive)
                        .filter(candidate -> !candidate.id().equals(linkId))
                        .count()
                + (user.passwordHash().isPresent() ? 1 : 0);
        if (link.isActive() && otherWaysIn == 0) {
            throw IdentityErrors.lastWayIn();
        }
        links.delete(linkId, userId);
        audit.ownAction(
                user,
                AuditAction.EXTERNAL_IDENTITY_UNLINKED,
                Map.of("provider", link.provider().name()));
    }

    private Returned login(OidcIdentity identity, Instant now) {
        Optional<ExternalIdentityLink> linked = links.findByProviderAndSubject(identity.provider(), identity.subject())
                .filter(ExternalIdentityLink::isActive);
        if (linked.isPresent()) {
            return ticketFor(linked.get().userId(), now);
        }
        if (identity.email() == null || identity.email().isBlank()) {
            return requestEmail(identity, now);
        }
        EmailIdentity email = EmailIdentity.of(identity.email(), emailFingerprint);
        Optional<UserAccount> existing = accounts.findByEmailLookup(email.lookup());
        if (existing.isPresent()) {
            return identity.isEmailVerified() && !existing.get().isEmailUnconfirmed()
                    ? linkVerified(existing.get(), identity, now)
                    : requestConfirmation(existing.get(), identity, now);
        }
        return createAccount(email, identity, now);
    }

    /** Aucune adresse du fournisseur : l'identité attend celle que la personne va saisir. */
    private Returned requestEmail(OidcIdentity identity, Instant now) {
        OpaqueToken token = OpaqueToken.generate(random);
        emailRequests.save(
                new OidcEmailRequest(
                        token.hash(),
                        identity.provider(),
                        identity.subject(),
                        displayNameOf(identity),
                        now.plus(OidcEmailRequest.LIFETIME)),
                now);
        return new Returned.EmailNeeded(token.value());
    }

    /** L'adresse est vérifiée par le fournisseur : liaison faite, le titulaire est prévenu. */
    private Returned linkVerified(UserAccount user, OidcIdentity identity, Instant now) {
        links.save(new ExternalIdentityLink(
                UUID.randomUUID(),
                user.id(),
                identity.provider(),
                identity.subject(),
                ExternalIdentityLink.hintOf(identity.email()),
                ExternalIdentityLink.Status.ACTIVE,
                null,
                now,
                now));
        audit.ownAction(
                user,
                AuditAction.EXTERNAL_IDENTITY_LINKED,
                Map.of("provider", identity.provider().name()));
        user.email()
                .ifPresent(email -> mailer.sendAccountLinkedNotice(
                        email, user.displayName(), identity.provider().label()));
        return ticketFor(user.id(), now);
    }

    /** Adresse non vérifiée, ou liaison demandée depuis le profil : le titulaire confirme par e-mail. */
    private Returned requestConfirmation(UserAccount user, OidcIdentity identity, Instant now) {
        OpaqueToken token = OpaqueToken.generate(random);
        links.save(new ExternalIdentityLink(
                UUID.randomUUID(),
                user.id(),
                identity.provider(),
                identity.subject(),
                ExternalIdentityLink.hintOf(identity.email()),
                ExternalIdentityLink.Status.PENDING,
                token.hash(),
                now,
                null));
        String address = user.email().orElseThrow(IdentityErrors::invalidToken);
        mailer.sendAccountLinkConfirmation(
                address, user.displayName(), identity.provider().label(), token.value());
        return new Returned.LinkPending(ExternalIdentityLink.hintOf(address));
    }

    private Returned linkFromProfile(UUID userId, OidcIdentity identity, Instant now) {
        Optional<ExternalIdentityLink> existing = links.findByProviderAndSubject(
                        identity.provider(), identity.subject())
                .filter(ExternalIdentityLink::isActive);
        if (existing.isPresent()) {
            return existing.get().userId().equals(userId)
                    ? new Returned.AlreadyLinked()
                    : new Returned.Failed("LINKED_ELSEWHERE");
        }
        UserAccount user = accounts.findById(userId).orElseThrow(IdentityErrors::userNotFound);
        return requestConfirmation(user, identity, now);
    }

    private Returned createAccount(EmailIdentity email, OidcIdentity identity, Instant now) {
        UserAccount user = UserAccount.registerClient(UUID.randomUUID(), email, displayNameOf(identity), null, now);
        if (identity.isEmailVerified()) {
            user.verifyEmail(now);
        }
        accounts.save(user);
        // La liaison est écrite en SQL et cite le compte : il doit être en base avant elle
        accounts.flush();
        preferences.save(UserPreferences.defaultsFor(user.id(), now));
        links.save(new ExternalIdentityLink(
                UUID.randomUUID(),
                user.id(),
                identity.provider(),
                identity.subject(),
                ExternalIdentityLink.hintOf(identity.email()),
                ExternalIdentityLink.Status.ACTIVE,
                null,
                now,
                now));
        audit.ownAction(
                user,
                AuditAction.USER_REGISTERED,
                Map.of("provider", identity.provider().name()));
        if (identity.isEmailVerified()) {
            return ticketFor(user.id(), now);
        }
        String token = oneTimeTokens.issue(user.id(), TokenPurpose.EMAIL_VERIFICATION, now);
        mailer.sendEmailVerification(identity.email(), user.displayName(), token);
        return new Returned.AccountPending();
    }

    /** Le vérificateur PKCE de ce {@code state} : un HMAC avec une clé du serveur, jamais gardé. */
    private String verifierOf(String state) {
        return emailFingerprint.of(OidcRequest.verifierMaterial(state));
    }

    private Returned ticketFor(UUID userId, Instant now) {
        return new Returned.Ticket(oneTimeTokens.issue(userId, TokenPurpose.SOCIAL_LOGIN, now));
    }

    static String displayNameOf(OidcIdentity identity) {
        String name = identity.name() == null ? "" : identity.name().strip();
        if (name.isEmpty()) {
            return DEFAULT_DISPLAY_NAME;
        }
        return name.length() > MAX_DISPLAY_NAME_LENGTH
                ? name.substring(0, MAX_DISPLAY_NAME_LENGTH).strip()
                : name;
    }
}
