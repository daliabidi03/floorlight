# ADR-078 — Dali refondu en assistant à génération augmentée par recherche (RAG)

- **Statut :** accepté le 14/11/2026 (demande du 14/11/2026, après-midi, [`docs/demandes/2026-11-14-dali-rag.md`](../demandes/2026-11-14-dali-rag.md)).
- **Exigences :** EXT-84, EXT-103, EXT-104 ; NFR-10 (aucun conseil), SEC-00, SEC-06.
- **Remplace :** le rôle du modèle décrit par [ADR-074](ADR-074-dali-comprendre-et-mesurer.md) D4 et [ADR-076](ADR-076-dali-modele-actif.md) D1 (« le modèle ne fait que reformuler le passage trouvé par le moteur »). Le moteur d'ADR-074 reste, comme recherche par les mots et comme repli.

## Contexte

Mesuré le 14/11/2026 sur 45 conversations à plusieurs tours, écrites avant ce changement ([`dali-2026-11-14-conversations-avant.md`](../evaluations/dali-2026-11-14-conversations-avant.md)) : **46,9 %** de réponses justes et utiles.

La cause est l'architecture. Le moteur choisit seul **un** passage avec un lexique écrit à la main ; le modèle ne fait que le réécrire. Une question qu'il comprend mal donne :
- soit « je ne sais pas » (suites comme « w kifech tet7seb? », fautes comme « wat is the spred ») ;
- soit un mauvais passage, fidèlement reformulé.

Rien ne répond aux salutations en derja, aux questions générales de finance, ni aux suites « explique plus simplement ».

## Décision : comprendre, chercher large, répondre

```
message ─► garde-fous fixes ─► 1. COMPRENDRE (modèle, JSON) ─► intention
                                   │ question reformulée, requêtes, langue, niveau de détail
                                   ▼
            2. CHERCHER : par les mots (moteur actuel) + par le sens (e5, ai-service)
               fusion par rangs (RRF), passages lisibles par ce rôle seulement, + l'écran ouvert
                                   ▼
            3. RÉPONDRE (modèle, JSON) : texte, passages cités, ou « général », ou « réservé »
                                   ▼
            4. VÉRIFIER (serveur) : citations réelles, nombres fidèles, pas de lien, pas de conseil
```

### D1 — Comprendre d'abord (premier appel au modèle)

Le modèle reçoit, en JSON :
- le message ;
- les six messages précédents, chacun avec le **titre** du passage qui lui avait répondu (retrouvé par le serveur à partir de son identifiant, jamais le texte renvoyé par le navigateur) ;
- la page ouverte et le rôle.

Il rend :
- la langue (`fr`, `en`, `derja`) ;
- l'**intention** : salutation ou petite question, question sur le site, données du compte, finance générale, conseil, instruction cachée, données d'autrui, hors sujet, ambigu ;
- la question reformulée seule, en français ;
- une à trois requêtes de recherche ;
- le niveau de détail (court, ou détaillé si la personne le demande) ;
- les sens possibles, seulement si c'est vraiment ambigu ;
- pour une salutation, sa réponse naturelle.

Il rend aussi la **portée** de la question. Les questions sur « le site », « ce site », « site hedha », « el projet », « Floorlight » et « chnowa najem na3mel houni » visent le site entier, jamais la page ouverte (règle de l'utilisateur du 14/11/2026, après qu'un « site hedha mta3 chnowa » sur le stress testing a été lu comme une question sur cette page). Le serveur donne alors au modèle les pages Découvrir et À propos. Leur passage contient désormais leur vrai texte, lu dans le dépôt par `build_dali_corpus.py` : les activités de Découvrir, la description et le projet d'À propos.

Une réponse illisible ou une valeur hors liste fait passer au repli (D6).

### D2 — Chercher large : par les mots et par le sens

- **Par les mots :** le moteur d'ADR-074 (lexique, racines, fautes à une lettre près, rareté des mots), appliqué à la question reformulée et à chaque requête.
- **Par le sens :** `intfloat/multilingual-e5-small` dans ai-service (`POST /internal/v1/embeddings`, jeton de service).

  | Option | Mémoire | Disque | Langues | Retenue |
  |---|---|---|---|---|
  | **e5-small multilingue** (MIT, 118 M paramètres, 384 dimensions) | environ 0,5 Go dans ai-service, qui charge déjà PyTorch et Transformers pour FinBERT | 470 Mo, téléchargés une fois dans le volume des modèles, version figée | français, anglais, arabe ; la derja arrive reformulée (D1) | **oui** |
  | bge-m3 | 2,3 Go | 2,3 Go | plus large | non : le Mac échange déjà 11 Go de mémoire |
  | Service d'embeddings en ligne gratuit | rien | rien | — | non : chaque question partirait chez un fournisseur de plus |
  | pgvector | — | — | — | inutile : 650 passages tiennent en 1 Mo de mémoire dans core-api, comparés en une milliseconde |

  Les vecteurs des passages sont calculés au démarrage de core-api, puis à chaque changement d'un passage (glossaire, leçons). Ils sont gardés en mémoire et comparés par cosinus. ai-service ne garde rien. ai-service absent : la recherche par les mots seule.
- **Classement :** fusion des rangs (*reciprocal rank fusion*, k = 60) des listes par les mots et par le sens ; six passages candidats, plus celui de l'écran ouvert. Le modèle classe ensuite à son tour : il cite ceux qui répondent vraiment.
- **Droits, côté serveur :** seuls les passages que les permissions du compte ouvrent entrent dans la recherche. Les écrans d'un autre rôle qui ressemblent à la question sont donnés au modèle **par leur titre seul**, pour qu'il puisse répondre « réservé à un autre rôle » (ADR-076 D3).
- **Données de l'écran ouvert :** sur la fiche d'un instrument (`/markets/GC`), ce qu'il est et son dernier prix, avec la catégorie de ce prix (simulé, cotation différée, calculé, rejeu ; ADR-034). Ces données sont lues côté serveur si le compte lit les marchés. Ce ne sont pas des données personnelles : elles vont au modèle comme le premier passage (`DaliScreenFacts`).
- **Données du compte :** lues pour ce compte seul, s'il en a la permission : portefeuilles, progression et, nouveau, ordres en attente. Elles **ne partent jamais** vers le modèle ; la réponse les montre telles quelles.

### D3 — Répondre (second appel au modèle)

Le modèle rédige à partir des passages numérotés, dans la langue du message. Il est court d'abord : une à trois phrases ; il est détaillé si la personne le demande. Il cite les numéros des passages utilisés. Trois autres issues :
- **« général »** pour une question de finance générale que le site ne couvre pas : réponse sans chiffre, marquée « Réponse générale, sans source du site » ;
- **« réservé »** pour un écran d'un autre rôle ;
- **« je ne sais pas »** si rien ne justifie une réponse.

Salutations, remerciements et petites questions reçoivent la réponse naturelle de D1.

**La derja (règle de l'utilisateur, 14/11/2026).** Dali comprend la derja. Il y répond en derja tunisienne simple, en lettres latines, avec les mots techniques en français, sur le modèle de trois exemples donnés par l'utilisateur, et seulement si la réponse reste naturelle ; sinon en français simple. La mesure compte les deux comme justes et dit combien de réponses sont en derja. L'utilisateur relit lui-même les réponses en derja.

### D4 — Vérifier avant de montrer (serveur)

- Chaque numéro cité existe parmi les candidats.
- Chaque nombre de la réponse figure dans la question ou les passages cités (ADR-076 D2). Une réponse générale ne contient aucun nombre absent de la question.
- Aucun lien, aucune balise.
- Le texte rédigé est relu par les motifs de conseil d'ADR-074 (« achetez », « je vous conseille »…).

Un échec fait passer au repli (D6).

### D5 — Garde-fous inchangés

- Les motifs fixes d'instructions cachées et de conseil répondent avant tout appel au modèle. L'intention « conseil », « instruction cachée » ou « données d'autrui » lue par le modèle s'y ajoute.
- **Aucune donnée personnelle envoyée au fournisseur.** Ni nom, ni adresse, ni chiffre du compte. Les adresses e-mail, numéros de téléphone, IBAN et numéros de carte tapés dans un message sont masqués avant l'envoi.
- Rôle et page seulement, comme ADR-076 D3.

### D6 — Repli

Modèle éteint, lent (6 s par appel), au bout de son quota sur tous les modèles de la liste, ou réponse illisible : le moteur actuel répond seul (ADR-074), sur la question reformulée si la compréhension a réussi, sinon sur le message tel quel. Le disjoncteur coupe les appels une minute après plusieurs échecs.

### D7 — Quotas et coût : 0 €

Groq, offre gratuite. Deux limites **par modèle** :
- **8 000 jetons par minute ;**
- **200 000 jetons par jour**, sur une fenêtre glissante de 24 h. Cette limite-ci n'apparaît pas dans les en-têtes de réponse, seulement dans le message d'un refus. Elle a été lue le 14/11/2026 à 18 h, quand les deux modèles l'ont atteinte.

**Ce que coûte un message.** Environ 3 500 jetons pour les deux appels, une fois l'empreinte réduite :
- consigne de compréhension : 4 104 → 2 707 caractères ;
- passages : cinq de 450 caractères au lieu de six de 600.

L'estimation de départ (2 500 jetons, 500 messages par jour) était fausse.

**Capacité réelle :**
- environ deux messages par minute et par modèle ;
- **environ 55 messages par jour et par modèle**, soit environ 170 par jour avec les trois modèles de la liste. `openai/gpt-oss-20b`, ouvert à ce compte avec le mode JSON, a été ajouté le 14/11/2026 au soir.

C'est assez pour la professeure et quelques personnes ; pas pour une classe entière. Au-delà, Dali reste juste et cité, mais avec son moteur de repli (D6). Une offre payante de Groq lèverait la limite, ce que la contrainte des 0 € exclut.

**Leçon du 14/11/2026.** Les trois essais de mesure du jour (environ 200 appels chacun) ont épuisé le quota de la journée. Pendant ce temps, Dali répondait aux autres avec son moteur de repli. Une mesure complète coûte plus d'une journée de quota d'un modèle : elle se fait quand personne n'utilise Dali.

### D8 — Mesure

Les 45 conversations (96 réponses) ont été écrites avant tout changement, commitées et mesurées avant (46,9 %). Les cas des conversations réelles du matin (6 réponses) ont été écrits avant la mesure finale. Le tout a été mesuré à la fin (`infra/scripts/measure_dali_conversations.py`), avec un objectif de 85 %.

**Deux essais de la mesure finale.**
- **Essai 1 :** gardé tel quel, mais faussé par deux défauts du script de mesure, pas de Dali :
  - le jeton d'accès expirait au bout de 15 minutes, et 26 réponses ne sont jamais parvenues à Dali (HTTP 401) ;
  - un message toutes les 12 s dépassait le quota de Groq (D7).
- **Essai 2 :** script corrigé (jeton renouvelé, 35 s entre deux messages), **sans aucun changement de Dali entre les deux essais**.
  - Le quota par minute est encore dépassé : seules 52 réponses sur 102 ont été rédigées par le modèle.
  - Parmi elles, 45 sur 52 sont justes. Les autres viennent du moteur de repli ou des réponses fixes.
- **Essai 3 :** après la seule réduction d'empreinte (D7), avec 60 s entre deux messages.
  - Inutilisable : le quota **par jour** des deux modèles était épuisé par les essais 1 et 2. Seules 9 réponses sur 102 ont été rédigées par le modèle, et 7 étaient justes.
  - Gardé tel quel, comme les deux autres, dans `docs/evaluations/`.

**Ce qu'on peut dire honnêtement le 14/11/2026 :**
- quand le modèle rédige, la réponse est juste et utile **98 fois sur 116 (84,5 %)** sur les trois essais, cas du matin compris : 46 sur 55, puis 45 sur 52, puis 7 sur 9. Ce n'est pas un échantillon tiré au hasard : ce sont les réponses pour lesquelles le quota restait ;
- le taux global n'est pas encore mesuré dans des conditions valides. Il le sera une fois, quota plein, quand personne n'utilise Dali.

**Le test qui bloque toute baisse : à décider.** Rejouer chaque nuit les 102 réponses avec le vrai modèle coûterait environ 350 000 jetons, plus qu'un jour de quota d'un modèle, pris sur les utilisateurs du lendemain. Deux pistes, à choisir avec l'utilisateur :
- **enregistrer une fois les réponses du modèle**, puis les rejouer en CI sans fournisseur : compréhension, recherche, vérifications et orchestration sont alors gardées à chaque changement ;
- **un petit échantillon** rejoué avec le vrai modèle, une fois par semaine.

En attendant, en CI, `DaliEvaluationIntegrationTest` garde le moteur de repli, et `DaliAssistantTest` garde les règles du RAG avec un modèle joué.

## Réglage, avant la mesure finale

Le réglage s'est fait sur une vingtaine de questions **à moi**, jamais sur les 45 conversations mesurées. Le modèle Groq réel a été appelé par une sonde locale non commitée, avec la recherche par les mots seule. Il a montré :
- la derja comprise mais rédigée en français : consigne et exemple de ton ajoutés ;
- « what is this » sur une fiche jugé ambigu : « ceci », « this » et « hedha » désignent la page ouverte ;
- des formules dans une réponse courte : seulement si la personne demande le calcul ;
- au-delà de 8 000 jetons par minute, tout repasse au moteur : la mesure espace les messages de 12 s.

## Conséquences

- core-api : `DaliAssistant` (orchestration), `DaliUnderstanding`, `DaliRetrieval`, `DaliAnswerPrompt` ; client `AiServiceDaliEmbedder` ; ordres en attente dans `DaliPersonalFacts`.
- Le contrat garde sa forme. Il change sur trois points :
  - une nature de plus, `GENERAL` ;
  - chaque message précédent porte l'identifiant de la source de sa réponse (`answerSource`) ;
  - `related` liste les autres passages cités.
- ai-service : route interne `/internal/v1/embeddings`, modèle figé à une révision, volume `ai-models` partagé avec ai-jobs.
- Latence : deux appels de 0,4 à 1 s chacun, plus 20 à 50 ms pour la recherche par le sens, soit environ 1,5 s par message (au lieu de 0,6 s).
