# Ownership des features additionnelles

> Projet AREA · Sprint 0 (Plan) · Répartition **proposée**, à valider en sprint planning. Elle s'appuie sur la sélection de [FEATURE_SELECTION.md](../FEATURE_SELECTION.md).

## 1. Équipe

| Membre | Zone de travail déclarée |
|---|---|
| **Eric** | Serveur |
| **Ana** | Serveur |
| **Florent** | Client |
| **Soha** | Client |
| **Hilal** | Mobile / Client |

## 2. Répartition proposée

| Feature | Cat. | Responsable | Suppléant (relecteur technique) |
|---|---|---|---|
| AI-NODE | 3 | **Eric** | Ana |
| ENG-RETRY | 2 | **Ana** | Eric |
| SEC-CRYPTO | 2 | **Florent** | Ana |
| AI-EVAL | 2 | **Soha** | Eric |
| ENG-ADR | 1 | **Soha** (coordination) | Tous : chaque auteur d'ADR en écrit |
| SYS-BACKUP | 2 | **Hilal** | Ana |

### Charge par membre (en points)

| Membre | Features | Points |
|---|---|---|
| Eric | AI-NODE | **3** |
| Ana | ENG-RETRY | **2** |
| Florent | SEC-CRYPTO | **2** |
| Soha | AI-EVAL + ENG-ADR | **3** |
| Hilal | SYS-BACKUP | **2** |
| **Total** | 6 features | **12** |

Écart maximal : 1 point (3, 3, 2, 2, 2). Avec 12 points pour 5 membres, c'est la répartition la plus équilibrée possible (moyenne de 2,4).

### Suppléants : charge de relecture

| Membre | Suppléant de |
|---|---|
| Eric | ENG-RETRY, AI-EVAL |
| Ana | AI-NODE, SEC-CRYPTO, SYS-BACKUP |

Les suppléants ne portent pas de points supplémentaires, mais ils relisent et connaissent la feature. Ana apparaît trois fois : cette charge de relecture est à surveiller (section 6).

## 3. Justification de chaque affectation

| Feature | Responsable | Raison |
|---|---|---|
| AI-NODE | Eric | Cœur serveur : abstraction du fournisseur, clés déclarées par instance, moteur de workflow. Cohérent avec sa zone, et la feature touche directement le modèle de données du moteur |
| ENG-RETRY | Ana | Dépend étroitement du moteur, des runs et des étapes persistés : elle est la mieux placée côté serveur |
| SEC-CRYPTO | Florent | Couche relativement isolée (chiffrement des jetons, clé, note de preuve) qui sort un membre client de sa zone habituelle : c'est un apprentissage voulu. Ana, qui écrira le stockage des jetons OAuth, relit |
| AI-EVAL | Soha | Jeu étiqueté, métrique et commande de mesure : travail indépendant de l'interface, sur une base fournie par AI-NODE. Eric, responsable d'AI-NODE, est suppléant |
| ENG-ADR | Soha | Elle a déjà porté la proposition de méthode et la documentation de processus ; elle coordonne les ADR, chaque membre écrit les siens |
| SYS-BACKUP | Hilal | Travail d'exploitation (conteneur de sauvegarde, planning, restauration) peu couplé au code applicatif : bonne occasion d'apprendre Docker et les scripts hors de sa zone |

### Question architecturale candidate par membre

Chaque membre identifie au Plan au moins une question technique significative.

| Membre | Question candidate |
|---|---|
| Eric | Comment isoler le fournisseur de modèle derrière une abstraction sans casser les key paths ? |
| Ana | Comment garantir qu'une REAction n'est jamais exécutée deux fois lors d'une reprise ? |
| Florent | Où vit la clé de chiffrement et que se passe-t-il pendant une rotation ? |
| Soha | Quelle métrique et quel jeu de données prouvent le comportement du nœud IA ? |
| Hilal | Quel pire cas de perte de données accepte-t-on, et comment le prouver par une restauration ? |

## 4. Points de vigilance sur l'équité

1. **Toutes les features sélectionnées sont majoritairement côté serveur ou infrastructure.** Les membres client portent surtout la base commune : le web (builder, internationalisation, WCAG AA) et le mobile (liste, bascule, historique, WCAG AA). Pour ne pas surcharger les membres serveur, les features éloignées du moteur ont été confiées aux membres client.
2. **Eric et Ana portent le serveur seul** (moteur de workflow, hooks, OAuth, OpenAPI). Les 3 points d'Eric s'ajoutent à cette charge : s'il est aussi le plus sollicité, le déséquilibre est réel même si le total de points est correct.
3. **La charge de la base commune n'est pas comptée** dans les points des features. L'équité se mesure aussi sur le total des tâches du plan (issue de découpage) et pas seulement sur les 12 points.
4. **Les rôles Scrum Master et Product Owner** réduisent le temps de développement des deux personnes concernées. Si l'une d'elles est Eric ou Soha (3 points), échanger une feature de 2 points contre leur feature de 3 points ou lui retirer ENG-ADR.

## 5. Règles de gestion

- **Responsable** : suit l'avancement, démontre la feature en direct, **défend l'architecture** de la feature (l'une de ses décisions fait partie de sa défense individuelle).
- **Suppléant** : relit les PR de la feature, connaît ses critères d'acceptation, peut la démontrer en cas d'absence.
- **Alerte** : si une feature s'avère nettement plus difficile que prévu, le responsable prévient **le jour même** le Scrum Master, qui prévient le local manager tant que la sélection peut encore changer ; le point figure aussi dans le post-mortem.
- **Réaffectation** : décision prise en sprint planning, consignée dans l'analyse des changements du MVP ; le total de points par membre est recalculé.
- **Révision unique** : la sélection peut être modifiée **une fois au Milestone 2**, l'ownership suit.
- **Équité** : la charge en points par membre est vérifiée à chaque rétrospective. Un écart de plus de 1 point sur les features, ou un membre visiblement surchargé sur la base commune, déclenche une discussion.
