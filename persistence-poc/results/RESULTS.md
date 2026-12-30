# Résultats observés du PoC de persistance

- **postgres** : PostgreSQL 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1) on x86_64-pc-linux-gnu · exécuté le 2026-12-30 11:30:50
- **sqlite** : SQLite 3.53.1 · exécuté le 2026-12-30 11:31:02
- **mongo** : MongoDB 7.0.48 · exécuté le 2026-11-30 15:52:11

## Synthèse par scénario

| Scénario | postgres | sqlite | mongo |
|---|---|---|---|
| S1 · Intégrité relationnelle : comptes, identités OIDC, connexions | OK | OK | OK |
| S2 · Workflow à nombre variable de réactions + règles de validation | OK | OK | OK |
| S3 · Déduplication d'événements : 2 processus, mêmes 1000 événements | OK | OK | OK |
| S4 · Écritures concurrentes API + worker (2 processus, 2000 écritures chacun) | OK | OK | OK |
| S5 · Jetons chiffrés : le dump ne révèle rien, l'altération est détectée | OK | OK | OK |
| S6 · Moindre privilège et injection | OK | OK | OK |
| S7 · Agrégation de 10 000 runs (nombre, taux d'échec, durée moyenne) | OK | OK | OK |
| S8 · Sauvegarde puis restauration après destruction de données | OK | OK | N/A |
| S9 · Suppression d'un compte : plus aucune donnée liée (jetons compris) | OK | OK | OK |
| S10 · Persistance après redémarrage du moteur | OK | OK | OK |

## Détail brut

### postgres · S1 · Intégrité relationnelle : comptes, identités OIDC, connexions (OK, 0.01 s)

```json
{
 "email_dupliqué_refusé": true,
 "username_dupliqué_refusé": true,
 "même_(provider,sub)_refusé": true,
 "(provider,sub)_pris_à_un_autre_compte_refusé": true,
 "même_sub_autre_fournisseur_accepté": true,
 "identité_retrouve_le_bon_compte": true,
 "connexion_unique_par_(user,service)": true
}
```

### postgres · S2 · Workflow à nombre variable de réactions + règles de validation (OK, 0.01 s)

```json
{
 "6_réactions": {
  "valide": true,
  "réactions_relues": 6,
  "identique": true,
  "octets_json": 1233,
  "ms_save": 1.5,
  "ms_get": 0.6
 },
 "50_réactions": {
  "valide": true,
  "réactions_relues": 50,
  "identique": true,
  "octets_json": 8542,
  "ms_save": 1.4,
  "ms_get": 0.5
 },
 "500_réactions": {
  "valide": true,
  "réactions_relues": 500,
  "identique": true,
  "octets_json": 84154,
  "ms_save": 2.9,
  "ms_get": 1.3
 },
 "sans_condition_1": true,
 "sans_condition_2": true,
 "rejets": {
  "clé_non_déclarée": true,
  "référence_vers_un_nœud_postérieur": true,
  "deux_conditions": true,
  "fusion_de_branches": true
 },
 "branche_vide_acceptée_(décision_à_confirmer)": false
}
```

### postgres · S3 · Déduplication d'événements : 2 processus, mêmes 1000 événements (OK, 2.15 s)

```json
{
 "nouveaux_par_processus": [
  500,
  500
 ],
 "total_nouveaux": 1000,
 "lignes_en_base": 1000,
 "secondes": 2.15
}
```

### postgres · S4 · Écritures concurrentes API + worker (2 processus, 2000 écritures chacun) (OK, 2.39 s)

```json
{
 "erreurs_api": 0,
 "erreurs_worker": 0,
 "premières_erreurs": [
  null,
  null
 ],
 "secondes_api": 0.38,
 "secondes_worker": 0.37,
 "runs_en_base": 2000,
 "événements_en_base": 2000
}
```

### postgres · S5 · Jetons chiffrés : le dump ne révèle rien, l'altération est détectée (OK, 0.1 s)

```json
{
 "relecture_déchiffrée_identique": true,
 "clair_absent_du_blob": true,
 "occurrences_du_jeton_dans_le_dump": 1,
 "lecture_dump_'témoin'_en_clair_visible": true,
 "clair_visible_uniquement_pour_le_témoin": true,
 "altération_d'un_octet": {
  "octet_de_version": "détecté",
  "nonce": "détecté",
  "chiffré": "détecté",
  "tag": "détecté"
 }
}
```

### postgres · S6 · Moindre privilège et injection (OK, 0.01 s)

```json
{
 "valeur_malveillante_stockée_et_relue_telle_quelle": true,
 "autre_valeur_(' OR '1'='1)_ne_renvoie_rien": true,
 "table_users_intacte": true,
 "worker_ne_peut_pas_lire_users": true,
 "worker_ne_peut_pas_modifier_workflows": true,
 "api_ne_peut_pas_supprimer_une_table": true,
 "api_ne_peut_pas_créer_une_table": true
}
```

### postgres · S7 · Agrégation de 10 000 runs (nombre, taux d'échec, durée moyenne) (OK, 0.13 s)

```json
{
 "attendu": [
  10000,
  1429,
  54.46
 ],
 "obtenu": [
  10000,
  1429,
  54.46
 ],
 "ms_insertion_10000": 116.8,
 "ms_agrégation_(meilleur_de_5)": 0.89
}
```

### postgres · S8 · Sauvegarde puis restauration après destruction de données (OK, 0.24 s)

```json
{
 "ms_sauvegarde": 92,
 "données_détruites": true,
 "ms_restauration": 88,
 "pg_restore_code_retour": 0,
 "jeton_relu_après_restauration": true,
 "workflow_relu_après_restauration": true
}
```

### postgres · S9 · Suppression d'un compte : plus aucune donnée liée (jetons compris) (OK, 0.01 s)

```json
{
 "avant": {
  "external_identities": 1,
  "service_connections": 1,
  "workflows": 1
 },
 "après": {
  "external_identities": 0,
  "service_connections": 0,
  "workflows": 0
 },
 "mécanisme": "ON DELETE CASCADE (clés étrangères)"
}
```

### postgres · S10 · Persistance après redémarrage du moteur (OK, 0.23 s)

```json
{
 "secondes_redémarrage": 0.2,
 "code_retour": 0,
 "données_relues_après_redémarrage": true
}
```

### sqlite · S1 · Intégrité relationnelle : comptes, identités OIDC, connexions (OK, 0.0 s)

```json
{
 "email_dupliqué_refusé": true,
 "username_dupliqué_refusé": true,
 "même_(provider,sub)_refusé": true,
 "(provider,sub)_pris_à_un_autre_compte_refusé": true,
 "même_sub_autre_fournisseur_accepté": true,
 "identité_retrouve_le_bon_compte": true,
 "connexion_unique_par_(user,service)": true
}
```

### sqlite · S2 · Workflow à nombre variable de réactions + règles de validation (OK, 0.01 s)

```json
{
 "6_réactions": {
  "valide": true,
  "réactions_relues": 6,
  "identique": true,
  "octets_json": 1233,
  "ms_save": 0.3,
  "ms_get": 0.0
 },
 "50_réactions": {
  "valide": true,
  "réactions_relues": 50,
  "identique": true,
  "octets_json": 8542,
  "ms_save": 0.3,
  "ms_get": 0.1
 },
 "500_réactions": {
  "valide": true,
  "réactions_relues": 500,
  "identique": true,
  "octets_json": 84154,
  "ms_save": 1.0,
  "ms_get": 0.4
 },
 "sans_condition_1": true,
 "sans_condition_2": true,
 "rejets": {
  "clé_non_déclarée": true,
  "référence_vers_un_nœud_postérieur": true,
  "deux_conditions": true,
  "fusion_de_branches": true
 },
 "branche_vide_acceptée_(décision_à_confirmer)": false
}
```

### sqlite · S3 · Déduplication d'événements : 2 processus, mêmes 1000 événements (OK, 2.16 s)

```json
{
 "nouveaux_par_processus": [
  0,
  1000
 ],
 "total_nouveaux": 1000,
 "lignes_en_base": 1000,
 "secondes": 2.15
}
```

### sqlite · S4 · Écritures concurrentes API + worker (2 processus, 2000 écritures chacun) (OK, 4.57 s)

```json
{
 "erreurs_api": 0,
 "erreurs_worker": 0,
 "premières_erreurs": [
  null,
  null
 ],
 "secondes_api": 0.21,
 "secondes_worker": 0.39,
 "runs_en_base": 2000,
 "événements_en_base": 2000,
 "sans_attente_de_verrou_(timeout=0)": {
  "erreurs_api": 37,
  "erreurs_worker": 1870,
  "exemple": "OperationalError('database is locked')"
 }
}
```

### sqlite · S5 · Jetons chiffrés : le dump ne révèle rien, l'altération est détectée (OK, 0.0 s)

```json
{
 "relecture_déchiffrée_identique": true,
 "clair_absent_du_blob": true,
 "occurrences_du_jeton_dans_le_dump": 1,
 "lecture_dump_'témoin'_en_clair_visible": true,
 "clair_visible_uniquement_pour_le_témoin": true,
 "altération_d'un_octet": {
  "octet_de_version": "détecté",
  "nonce": "détecté",
  "chiffré": "détecté",
  "tag": "détecté"
 }
}
```

### sqlite · S6 · Moindre privilège et injection (OK, 0.0 s)

```json
{
 "valeur_malveillante_stockée_et_relue_telle_quelle": true,
 "autre_valeur_(' OR '1'='1)_ne_renvoie_rien": true,
 "table_users_intacte": true,
 "rôles_distincts_dans_le_moteur": "NON APPLICABLE (SQLite : droits du fichier uniquement)"
}
```

### sqlite · S7 · Agrégation de 10 000 runs (nombre, taux d'échec, durée moyenne) (OK, 0.02 s)

```json
{
 "attendu": [
  10000,
  1429,
  54.46
 ],
 "obtenu": [
  10000,
  1429,
  54.46
 ],
 "ms_insertion_10000": 12.2,
 "ms_agrégation_(meilleur_de_5)": 0.56
}
```

### sqlite · S8 · Sauvegarde puis restauration après destruction de données (OK, 0.0 s)

```json
{
 "ms_sauvegarde": 1,
 "données_détruites": true,
 "ms_restauration": 1,
 "jeton_relu_après_restauration": true,
 "workflow_relu_après_restauration": true
}
```

### sqlite · S9 · Suppression d'un compte : plus aucune donnée liée (jetons compris) (OK, 0.0 s)

```json
{
 "avant": {
  "external_identities": 1,
  "service_connections": 1,
  "workflows": 1
 },
 "après": {
  "external_identities": 0,
  "service_connections": 0,
  "workflows": 0
 },
 "mécanisme": "ON DELETE CASCADE (clés étrangères)"
}
```

### sqlite · S10 · Persistance après redémarrage du moteur (OK, 0.0 s)

```json
{
 "données_relues_après_redémarrage": true
}
```

### mongo · S1 · Intégrité relationnelle : comptes, identités OIDC, connexions (OK, 0.02 s)

```json
{
 "email_dupliqué_refusé": true,
 "username_dupliqué_refusé": true,
 "même_(provider,sub)_refusé": true,
 "(provider,sub)_pris_à_un_autre_compte_refusé": true,
 "même_sub_autre_fournisseur_accepté": true,
 "identité_retrouve_le_bon_compte": true,
 "connexion_unique_par_(user,service)": true
}
```

### mongo · S2 · Workflow à nombre variable de réactions + règles de validation (OK, 0.04 s)

```json
{
 "6_réactions": {
  "valide": true,
  "réactions_relues": 6,
  "identique": true,
  "octets_json": 1233,
  "ms_save": 9.1,
  "ms_get": 1.2
 },
 "50_réactions": {
  "valide": true,
  "réactions_relues": 50,
  "identique": true,
  "octets_json": 8542,
  "ms_save": 1.2,
  "ms_get": 1.2
 },
 "500_réactions": {
  "valide": true,
  "réactions_relues": 500,
  "identique": true,
  "octets_json": 84154,
  "ms_save": 2.5,
  "ms_get": 2.2
 },
 "sans_condition_1": true,
 "sans_condition_2": true,
 "rejets": {
  "clé_non_déclarée": true,
  "référence_vers_un_nœud_postérieur": true,
  "deux_conditions": true,
  "fusion_de_branches": true
 },
 "branche_vide_acceptée_(décision_à_confirmer)": false
}
```

### mongo · S3 · Déduplication d'événements : 2 processus, mêmes 1000 événements (OK, 3.0 s)

```json
{
 "nouveaux_par_processus": [
  502,
  498
 ],
 "total_nouveaux": 1000,
 "lignes_en_base": 1000,
 "secondes": 2.99
}
```

### mongo · S4 · Écritures concurrentes API + worker (2 processus, 2000 écritures chacun) (OK, 3.48 s)

```json
{
 "erreurs_api": 0,
 "erreurs_worker": 0,
 "premières_erreurs": [
  null,
  null
 ],
 "secondes_api": 1.44,
 "secondes_worker": 1.44,
 "runs_en_base": 2000,
 "événements_en_base": 2000
}
```

### mongo · S5 · Jetons chiffrés : le dump ne révèle rien, l'altération est détectée (OK, 0.01 s)

```json
{
 "relecture_déchiffrée_identique": true,
 "clair_absent_du_blob": true,
 "altération_d'un_octet": {
  "octet_de_version": "détecté",
  "nonce": "détecté",
  "chiffré": "détecté",
  "tag": "détecté"
 }
}
```

### mongo · S6 · Moindre privilège et injection (OK, 0.01 s)

```json
{
 "valeur_malveillante_stockée_et_relue_telle_quelle": true,
 "autre_valeur_(' OR '1'='1)_ne_renvoie_rien": true,
 "table_users_intacte": true,
 "rôles_distincts_dans_le_moteur": "à tester"
}
```

### mongo · S7 · Agrégation de 10 000 runs (nombre, taux d'échec, durée moyenne) (OK, 0.18 s)

```json
{
 "attendu": [
  10000,
  1429,
  54.46
 ],
 "obtenu": [
  10000,
  1429,
  54.46
 ],
 "ms_insertion_10000": 99.5,
 "ms_agrégation_(meilleur_de_5)": 11.93
}
```

### mongo · S8 · Sauvegarde puis restauration après destruction de données (N/A, 0.02 s)

```json
{
 "note": "mongodump / mongorestore : non testé ici"
}
```

### mongo · S9 · Suppression d'un compte : plus aucune donnée liée (jetons compris) (OK, 0.03 s)

```json
{
 "avant": {
  "external_identities": 1,
  "service_connections": 1,
  "workflows": 1
 },
 "après": {
  "external_identities": 0,
  "service_connections": 0,
  "workflows": 0
 },
 "mécanisme": "suppression applicative collection par collection"
}
```

### mongo · S10 · Persistance après redémarrage du moteur (OK, 0.02 s)

```json
{
 "données_relues_après_redémarrage": true
}
```
