# Captures de la Phase 2

Preuves visuelles du rituel de fin de phase, prises le 27/10/2026 sur la plateforme démarrée (`task up`, `task seed`), en HTTPS (https://localhost:5443), 1440 px de large. Les comptes visibles sont des comptes de démonstration ou de test créés en local (domaine réservé `.test`).

| Fichier | Ce qu'elle montre |
|---|---|
| `connexion.png` | écran de connexion (SEC-01) |
| `inscription-validation.png` | inscription : la saisie est vérifiée avant tout appel au serveur |
| `e-mail-de-verification-mailpit.png` | e-mail de confirmation reçu dans Mailpit : le jeton est dans le fragment `#token=`, jamais envoyé au serveur web |
| `adresse-confirmee.png` | lien ouvert : adresse confirmée, compte actif |
| `barre-laterale-trader.png` | un client (rôle Trader) ne voit ni l'administration ni le Risk Lab (SEC-02) |
| `profil-client.png` | profil d'un client : e-mail, type de compte, rôles, préférences (EXT-08, SEC-05) |
| `profil-activation-2fa.png` | activation de la double authentification : QR code et clé à saisir à la main (compte de test local) |
| `utilisateurs.png` | Admin › Utilisateurs & rôles : recherche par e-mail exact (ADM-01, CTX-01) |
| `roles-et-permissions.png` | rôles et permissions fines, lus dans la base (SEC-02) |
| `journal-audit-verifie.png` | Admin › Journal d'audit : vérification d'intégrité « journal intact » et dernière empreinte (SEC-07, EXT-07) |

La détection d'une ligne modifiée ou supprimée est prouvée par `AuditTrailIntegrationTest` (le trigger est contourné en base, la vérification désigne la ligne altérée) plutôt que par une capture : altérer la base de développement la rendrait définitivement « non intègre ».
