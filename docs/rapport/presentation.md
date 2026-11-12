---
marp: true
lang: fr
title: Floorlight — Présentation
author: Mouhamed Ali ABIDI
paginate: true
size: 16:9
style: |
  @import url('https://fonts.googleapis.com/css2?family=Bodoni+Moda:opsz,wght@6..96,400;6..96,500&family=Atkinson+Hyperlegible+Next:wght@400;600&family=Atkinson+Hyperlegible+Mono:wght@400;500&display=swap');
  section {
    background: #08070f;
    color: #f1f0fa;
    font-family: "Atkinson Hyperlegible Next", sans-serif;
    font-size: 26px;
    padding: 56px 72px;
  }
  h1, h2 {
    font-family: "Bodoni Moda", Georgia, serif;
    font-weight: 400;
    color: #f1f0fa;
    letter-spacing: -0.01em;
  }
  h1 { font-size: 64px; }
  h2 { font-size: 40px; margin-bottom: 18px; }
  h2::before { content: ""; display: inline-block; width: 10px; height: 34px; background: #b4a4ff; border-radius: 3px; margin-right: 14px; vertical-align: -4px; }
  strong { color: #b4a4ff; }
  em { color: #a5a3bd; font-style: normal; }
  a { color: #5aa9ff; }
  code { font-family: "Atkinson Hyperlegible Mono", monospace; background: #191828; color: #f1f0fa; padding: 0 6px; border-radius: 6px; }
  section::after { color: #a5a3bd; font-family: "Atkinson Hyperlegible Mono", monospace; font-size: 16px; }
  footer { color: #a5a3bd; font-size: 15px; font-family: "Atkinson Hyperlegible Mono", monospace; left: 72px; }
  img { border-radius: 10px; }
  img[alt~="diagramme"] { background: #ffffff; padding: 14px; }
  .chiffres { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; margin-top: 10px; }
  .chiffres div { background: #100f1c; border: 1px solid #2a2840; border-radius: 14px; padding: 16px 20px; }
  .chiffres b { display: block; font-family: "Atkinson Hyperlegible Mono", monospace; font-size: 40px; color: #b4a4ff; }
  section.titre { justify-content: center; }
  section.titre p { color: #a5a3bd; }
---

<!-- _class: titre -->
<!-- _paginate: false -->

# Floorlight

**La salle de marché, pour apprendre.**

Simulateur pédagogique de salle de marché
Projet Intégré ESPRIT · option Fintech · 2026-2027
Mouhamed Ali ABIDI

---

## Le problème, et l'objectif

- Apprendre la finance de marché sans risquer d'argent réel
- Comprendre **avant** d'agir : coût, risque, source de chaque prix
- Un seul outil : trading, risque, formation, IA, stress testing bancaire, actuariat

**Objectif** : une plateforme web honnête, exacte et lisible par tous

<!-- _footer: docs/00-cahier-des-charges-original.pdf · docs/01-cahier-des-charges.md (188 exigences) -->

---

## L'accueil : un portail de marché vivant

![h:500](captures/01-accueil.jpg)

<!-- _footer: apps/web/src/features/home · ADR-022 -->

---

## Les marchés : 1 105 instruments, 62 places avec des données

![h:500](captures/06-marches.jpg)

<!-- _footer: apps/web/src/features/markets · services/market-engine/app/domain/catalogue_filter.py · ADR-016 -->

---

## Un ordre : coût et risque connus avant l'envoi

![h:520](captures/07-trader-cout-risque.jpg)

<!-- _footer: apps/web/src/features/trading · libs/execution-model · docs/formules.md F-TRD, F-RSK-11 -->

---

## Le portefeuille et son risque

![h:500](captures/08-portefeuille.jpg)

<!-- _footer: services/core-api/.../portfolio · .../risk · VaR et ES : F-RSK-02 à 04 -->

---

## Les stratégies : backtests sans biais d'anticipation

![h:500](captures/10-strategies.jpg)

<!-- _footer: services/market-engine/app/domain/backtest · F-STR-03 · ADR-021 -->

---

## La Salle des jeux : 20 niveaux, des crises réelles aux mondes fictifs

![h:500](captures/20-salle-des-jeux.jpg)

<!-- _footer: ADR-047 · F-GAM-01 à 07 · services/market-engine/app/domain/game_room.py -->

---

## Le rapport de fin de niveau, calculé à partir de la partie

![h:500](captures/21-rapport-de-niveau.jpg)

<!-- _footer: ADR-047 D8 · F-GAM-03 -->

---

## L'administration : comptes, audit, données

![h:500](captures/13-admin-journal.jpg)

<!-- _footer: apps/web/src/features/admin · audit chaîné HMAC-SHA256 · ADR-019, ADR-022 D11 -->

---

## Nouveautés du 09/11 : connexion sociale et notifications

- **Connexion avec Google et Microsoft** : OpenID Connect, code + PKCE ; jamais de liaison sur une adresse non vérifiée
- **E-mails de sécurité** : nouvelle connexion, 2FA, changement d'adresse, liaison d'un compte
- **Cloche en temps réel** : ordres, stops, alertes de prix, calculs, concours, annonces
- **Préférences par type** : dans l'application, aussi par e-mail, ou désactivé
- **Salle des jeux administrée** : suivi des joueurs, niveaux réglés, tout audité

<!-- _footer: ADR-050 · ADR-051 · ADR-052 · EXT-45 à EXT-55 -->

---

## Semaine du 10/11 : tout s'explique

- **Des prix réels** : 93,3 % des valeurs réelles, « fil interrompu » plutôt qu'un faux prix
- **Chaque valeur en un clic** : comment, sur quelles données, d'où, selon quelle norme
- **Stress testing, Trader, Stratégies, Agent IA** : chaque écran répond à ses propres questions
- **Salle des jeux** : chandeliers, temps compressé, « ce qui s'est passé et pourquoi »
- **Dali** : l'assistant du site, à 0 €, qui cite toujours sa source et ne conseille jamais

<!-- _footer: ADR-053 à ADR-062 · EXT-56 à EXT-85 -->

---

## Architecture

![diagramme h:480](diagrammes/architecture-diapo.svg)

<!-- _footer: docs/architecture.md · ADR-002 · Java pour l'argent et les droits, Python pour le calcul et l'IA -->

---

## Le temps réel

![diagramme w:1050](diagrammes/sequence-temps-reel.svg)

<!-- _footer: redis_quote_publisher.py · RedisMarketSubscription.java · StompQuoteBroadcast.java -->

---

## Les données et leurs sources

- **Réel différé** : Yahoo Finance, Banque centrale de Tunisie
- **Calculé** : obligations sur les courbes officielles (Trésor US, BCE, Bundesbank)
- **Officiel** : Fed de New York, INS, Banque mondiale, EIA, SEC, calendriers
- **Actualités** : 12 éditeurs (banques centrales, BBC, FT, BRI, AllAfrica…)
- **Simulé** quand aucune source n'est autorisée — **toujours signalé**

41 sources citées avec leur licence · repli automatique sur le simulé

<!-- _footer: docs/rapport/rapport-technique.md §7 · ADR-010, ADR-014, ADR-020 -->

---

## Sécurité

- Argon2id · JWT ES256 de 15 min · rafraîchissement à rotation
- 2FA TOTP · verrouillage après 5 échecs · e-mails chiffrés AES-256-GCM
- Permissions vérifiées **par chaque service**, refus audités
- Journal d'audit **en ajout seul**, chaîné par HMAC, vérifiable
- Débit limité, en-têtes stricts, SSRF bloqué, ordres idempotents

<!-- _footer: ADR-005 · rapport-technique.md §10 -->

---

## Qualité et chiffres

<div class="chiffres">
<div><b>5 018+</b>tests automatisés</div>
<div><b>356</b>cas de parcours Playwright</div>
<div><b>192</b>formules documentées</div>
<div><b>62</b>décisions (ADR)</div>
<div><b>p95 &lt; 300 ms</b>budget de l'API</div>
<div><b>0 €</b>outils et données</div>
</div>

CI : interface, Python, Java, **plateforme réelle** démarrée et parcourue

<!-- _footer: .github/workflows/ci.yml · Taskfile.yml (task check) -->

---

## Couverture du cahier des charges

<div class="chiffres">
<div><b>213</b>exigences faites</div>
<div><b>13</b>en cours (semaine du 10/11)</div>
<div><b>3</b>reportées (mise en ligne)</div>
</div>

Faits : interface, trading, risque, analyse, formation, IA et XAI, stress testing, actuariat, sécurité, administration, fonctionnalités originales

<!-- _footer: docs/matrice-tracabilite.md · 229 exigences numérotées -->

---

## La suite — merci

Programme de la semaine : prix réels, site plus clair, stress testing qui s'explique (faits) ; marchés et Trader expliqués, Dali l'assistant (en cours)
Relance de la CI dès le retour des minutes · seuils pédagogiques validés par l'encadrant · mise en ligne à 0 €

**Merci.** Questions ?

<!-- _footer: docs/planning.md · docs/rapport/demo.md · docs/rapport/demo.webm -->
