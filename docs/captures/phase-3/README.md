# Captures de la Phase 3

Preuves visuelles du rituel de fin de phase, prises le 28/10/2026 sur la plateforme démarrée (`task up`, `task seed`), en HTTPS (https://localhost:5443), 1440 px de large, compte administrateur de démonstration. Les places de New York et de Paris étaient fermées (nuit en Europe) : leurs prix sont les derniers connus.

| Fichier | Ce qu'elle montre |
|---|---|
| `marches.png` | écran Marchés : instruments des 4 classes avec cotations en direct, bandeau, horloge de séance et mode des données ; actualités financières (titres et liens) ; indicateurs macroéconomiques des 5 zones avec source et date (UI-06, OBJ-03) |
| `marches-clair.png` | le même écran en thème clair |
| `graphique-indicateurs.png` | graphique en chandeliers d'Airbus, volumes, moyenne mobile 20 et RSI 14 superposés, avec leur valeur et leur bulle d'explication ; sources citées (UI-07, ANA-01) |
| `historique-mensuel.png` | le même graphique en bougies mensuelles : historique réel depuis 2007 (ANA-03) |
| `fondamentaux-action.png` | fiche fondamentale de Coca-Cola : comptes publiés (SEC EDGAR), PER, rendement du dividende, endettement, au cours du moment (ANA-02) |
| `fondamentaux-obligation.png` | fiche d'une obligation du Trésor : coupon, échéance, rendement actuariel, notations des trois agences (ANA-02) |
| `fondamentaux-matiere-premiere.png` | fiche du pétrole WTI : facteurs d'offre et de demande, publications à suivre (ANA-02) |
| `fondamentaux-devise.png` | fiche de l'euro-dollar : taux directeurs et inflation des deux zones (ANA-02) |
| `mode-rejeu.png` | mode Rejeu historique : horloge du 04/01/2007 à ×1000, prix réels de 2007 étiquetés « Rejeu » |
| `mode-reel-differe-fiche.png` | mode Réel différé : cotation réelle de Coca-Cola (Yahoo Finance), avec l'heure du cours sur sa place |
| `mode-reel-differe-obligations-simulees.png` | en Réel différé, les obligations restent simulées et le disent sur leur ligne |
| `parametres-simulation.png` | Admin › Paramètres de simulation : mode des données, rejeu, paramètres des modèles par classe d'actifs, courbes des taux (ADM-06) |
| `donnees-de-marche-instruments.png` | Admin › Données de marché & actualités, onglet Instruments (ADM-02) |
| `donnees-de-marche-flux.png` | onglet Flux d'actualités : dernière lecture et erreur de chaque flux (ADM-02) |
| `donnees-de-marche-sources.png` | onglet Sources de données : nature, lien, licence, dernière récupération (ADM-02, règle d'or 6) |
| `fiche-320px.png` | fiche actif sur un écran de 320 px de large : rien ne déborde (NFR-03) |
| `https-local-chrome.png` | https://localhost:5443 ouvert dans **Google Chrome 156** (le navigateur installé), **sans** accepter d'erreur de certificat : certificat de `localhost` émis par l'autorité locale mkcert, TLS 1.3 (ADR-005 §3) |
| `https-local-safari-webkit.png` | la même page dans **WebKit 27.2**, le moteur de Safari (Playwright), sans accepter d'erreur de certificat : TLS 1.3, certificat de `localhost` |

**Certificat HTTPS local (28/10/2026).** Les deux captures ont été prises par Playwright, sans option `ignoreHTTPSErrors` : un certificat non reconnu aurait fait échouer le chargement. Elles montrent la page, pas la barre d'adresse (navigateurs sans fenêtre). Le magasin de confiance de macOS, utilisé par Safari et Chrome, valide aussi le certificat (`security verify-cert -c infra/certs/localhost.crt -p ssl -s localhost` : « certificate verification successful »).

Le repli du mode Réel différé (« Simulé (repli) ») a été provoqué sur la plateforme réelle, en rendant le fournisseur injoignable, pendant la tranche 6 (journal de bord). Il n'a pas été refait pour ces captures : il demande de redémarrer `market-feed` avec une surcharge temporaire.
