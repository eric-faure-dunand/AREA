# ADR-001 : Drizzle pour la persistance du serveur

- Statut : Acceptée pour U3
- Date / Sprint : 15/12/2026, milestone MVP
- Auteur(s) : Ana

## Besoin

Le serveur NestJS utilise TypeScript et la base retenue pour AREA est PostgreSQL.
U3 doit versionner le schéma des comptes et des identités externes pour que les
mêmes contraintes soient appliquées dans chaque environnement.

## Alternatives considérées

- **Drizzle ORM + drizzle-kit** : déclarer le schéma PostgreSQL en TypeScript et
  générer les migrations SQL à relire et à versionner.
- **Prisma** : utiliser un schéma Prisma, un client généré et Prisma Migrate.
  Cette alternative figure dans la proposition d'architecture d'Eric.

## Preuves

Le [PoC de persistance](../../../persistence-poc/results/RESULTS.md) compare les
moteurs de base de données. Le choix de l'ORM repose sur la
[proposition d'Eric](../proposals/PropositionArchi_Eric.md) et sur la validation
d'Ana pour l'[issue #121](https://github.com/eric-faure-dunand/AREA/issues/121).
Aucun benchmark comparatif des ORM n'a été réalisé pour cette décision.

## Décision

Utiliser **Drizzle ORM** pour le schéma PostgreSQL et l'accès aux données du
serveur, et **drizzle-kit** pour générer et appliquer les migrations versionnées.
Le schéma et les migrations seront regroupés sous `project/backend/db/` selon
l'organisation proposée par Eric.

La première migration U3 couvrira `users` et `external_identities`. Elle
imposera en base l'unicité de l'email, du nom d'utilisateur et du couple
fournisseur/`sub`, ainsi que le rattachement de chaque identité à un compte.
Le hash du mot de passe pourra être nul pour un compte OIDC.

## Compromis et conséquences

Chaque changement du schéma implique la relecture et le versionnement de la
migration SQL. Les contrôleurs restent chargés du contrat HTTP. L'accès à la
base appartient à la couche de persistance.

## Résultat observé

Les 11 tests d'intégration U3 ont réussi sur PostgreSQL 16.16, dans une
instance temporaire accessible par socket Unix privé. La migration a créé les
deux tables sur une base vide. PostgreSQL a accepté un compte local avec son
hash, un compte OIDC sans hash et plusieurs identités pour un même compte.
Un compte créé sans confirmation explicite est resté non confirmé.

La base a refusé les doublons d'email, de nom d'utilisateur et de couple
fournisseur/`sub`, ainsi que les identités rattachées à un compte inexistant.
La suppression d'un compte a supprimé ses identités en cascade tout en
conservant celles d'un autre compte. Une seconde exécution de
`drizzle-kit migrate` a conservé les données et l'unique entrée du journal.

La procédure est décrite dans le
[README du serveur](../../../project/backend/README.md#tests-dintégration-postgresql).
