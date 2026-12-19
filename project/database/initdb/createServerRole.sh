#!/bin/sh
# Lancé une seule fois par l'image officielle, quand le volume de données est
# vide, après la création de la base $POSTGRES_DB.
#
# Crée area_server, le rôle du serveur, à moindre privilège : il lit et écrit
# les lignes des tables, mais ne crée, ne modifie ni ne supprime aucune table.
# Le schéma ne change que par les migrations (CODING_STANDARDS.md NOM-14),
# lancées avec le superutilisateur : les droits par défaut ci-dessous donnent
# au serveur l'accès aux tables qu'elles créeront.
set -eu

: "${DB_SERVER_PASSWORD:?DB_SERVER_PASSWORD est requis pour créer le rôle area_server}"

# Les valeurs passent par des variables psql (:'…' et :"…"), jamais par
# concaténation dans le SQL : un mot de passe avec une apostrophe reste valide.
psql --set=ON_ERROR_STOP=1 --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" \
  --set=database="$POSTGRES_DB" --set=server_password="$DB_SERVER_PASSWORD" <<'SQL'
CREATE ROLE area_server LOGIN PASSWORD :'server_password';

REVOKE ALL ON DATABASE :"database" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"database" TO area_server;
GRANT USAGE ON SCHEMA public TO area_server;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO area_server;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO area_server;
SQL
