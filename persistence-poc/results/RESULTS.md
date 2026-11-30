# Résultats observés du PoC de persistance

- **postgres** : NON EXÉCUTÉ · exécuté le 2026-11-30 15:52:11 · NON EXÉCUTÉ (OperationalError: connection failed: connection to server at "127.0.0.1", port 54329 failed: server closed the connection unexpectedly
	This probably means the server terminated )
- **sqlite** : SQLite 3.45.1 · exécuté le 2026-11-30 15:51:14
- **mongo** : MongoDB 7.0.48 · exécuté le 2026-11-30 15:52:11

## Synthèse par scénario

| Scénario | postgres | sqlite | mongo |
|---|---|---|---|
| S1 · Intégrité relationnelle : comptes, identités OIDC, connexions | NON EXÉCUTÉ | OK | OK |
| S2 · Workflow à nombre variable de réactions + règles de validation | NON EXÉCUTÉ | OK | OK |
| S3 · Déduplication d'événements : 2 processus, mêmes 1000 événements | NON EXÉCUTÉ | OK | OK |
| S4 · Écritures concurrentes API + worker (2 processus, 2000 écritures chacun) | NON EXÉCUTÉ | OK | OK |
| S5 · Jetons chiffrés : le dump ne révèle rien, l'altération est détectée | NON EXÉCUTÉ | OK | OK |
| S6 · Moindre privilège et injection | NON EXÉCUTÉ | OK | OK |
| S7 · Agrégation de 10 000 runs (nombre, taux d'échec, durée moyenne) | NON EXÉCUTÉ | OK | OK |
| S8 · Sauvegarde puis restauration après destruction de données | NON EXÉCUTÉ | OK | N/A |
| S9 · Suppression d'un compte : plus aucune donnée liée (jetons compris) | NON EXÉCUTÉ | OK | OK |
| S10 · Persistance après redémarrage du moteur | NON EXÉCUTÉ | OK | OK |

## Détail brut

### sqlite · S1 · Intégrité relationnelle : comptes, identités OIDC, connexions (OK, 0.01 s)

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

### sqlite · S2 · Workflow à nombre variable de réactions + règles de validation (OK, 0.03 s)

```json
{
 "6_réactions": {
  "valide": true,
  "réactions_relues": 6,
  "identique": true,
  "octets_json": 1233,
  "ms_save": 1.1,
  "ms_get": 0.2
 },
 "50_réactions": {
  "valide": true,
  "réactions_relues": 50,
  "identique": true,
  "octets_json": 8542,
  "ms_save": 1.5,
  "ms_get": 0.3
 },
 "500_réactions": {
  "valide": true,
  "réactions_relues": 500,
  "identique": true,
  "octets_json": 84154,
  "ms_save": 2.3,
  "ms_get": 1.0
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

### sqlite · S3 · Déduplication d'événements : 2 processus, mêmes 1000 événements (OK, 2.89 s)

```json
{
 "nouveaux_par_processus": [
  0,
  1000
 ],
 "total_nouveaux": 1000,
 "lignes_en_base": 1000,
 "secondes": 2.89
}
```

### sqlite · S4 · Écritures concurrentes API + worker (2 processus, 2000 écritures chacun) (OK, 7.28 s)

```json
{
 "erreurs_api": 0,
 "erreurs_worker": 0,
 "premières_erreurs": [
  null,
  null
 ],
 "secondes_api": 2.33,
 "secondes_worker": 1.25,
 "runs_en_base": 2000,
 "événements_en_base": 2000,
 "sans_attente_de_verrou_(timeout=0)": {
  "erreurs_api": 1,
  "erreurs_worker": 1998,
  "exemple": "OperationalError('database is locked')"
 }
}
```

### sqlite · S5 · Jetons chiffrés : le dump ne révèle rien, l'altération est détectée (OK, 0.01 s)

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

### sqlite · S7 · Agrégation de 10 000 runs (nombre, taux d'échec, durée moyenne) (OK, 0.07 s)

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
 "ms_insertion_10000": 52.1,
 "ms_agrégation_(meilleur_de_5)": 1.5
}
```

### sqlite · S8 · Sauvegarde puis restauration après destruction de données (OK, 0.01 s)

```json
{
 "ms_sauvegarde": 4,
 "données_détruites": true,
 "ms_restauration": 1,
 "jeton_relu_après_restauration": true,
 "workflow_relu_après_restauration": true
}
```

### sqlite · S9 · Suppression d'un compte : plus aucune donnée liée (jetons compris) (OK, 0.01 s)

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

### sqlite · S10 · Persistance après redémarrage du moteur (OK, 0.01 s)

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
