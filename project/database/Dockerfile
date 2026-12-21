# Contexte de build : project/database.
#   docker build -t area-database project/database
#   docker run --rm -e POSTGRES_PASSWORD=… -e DB_SERVER_PASSWORD=… area-database
# Aucun secret n'est copié dans l'image : les mots de passe sont passés par
# variables d'environnement au premier lancement, quand le volume est vide.

# Image officielle. PostgreSQL 16 est la version mesurée par le PoC
# (PERSISTANCE_SELECTION.md) ; le tag suit ses versions correctives.
FROM postgres:16-alpine

# Base de l'application, créée en UTF-8 au premier lancement : sans UTF-8, le
# pilote renvoie des octets au lieu de texte (PERSISTANCE_SELECTION.md §12).
# La locale C.UTF-8 donne le même ordre de tri sous Alpine et sous Debian :
# changer d'image plus tard ne corrompt pas les index.
ENV POSTGRES_DB=area \
    POSTGRES_INITDB_ARGS="--encoding=UTF8 --locale=C.UTF-8"

# Scripts lancés une seule fois par l'image officielle, quand le volume est vide.
COPY --chmod=755 initdb/ /docker-entrypoint-initdb.d/

# SEC-2 : appliquer les réglages au démarrage, même sur un volume déjà initialisé.
# Les messages d'erreur restent actifs sans le détail des lignes ni le SQL fautif.
CMD ["postgres", "-c", "log_error_verbosity=terse", "-c", "log_parameter_max_length=0", "-c", "log_parameter_max_length_on_error=0", "-c", "log_statement=none", "-c", "log_min_error_statement=panic"]

# La base est « healthy » quand le serveur définitif écoute en TCP. Pendant
# l'initialisation, le serveur temporaire de l'image n'écoute que sur le socket
# local : un test par le socket déclarerait la base prête trop tôt.
HEALTHCHECK --interval=10s --timeout=3s --start-period=60s --start-interval=1s --retries=3 \
  CMD pg_isready --host=127.0.0.1 --username="${POSTGRES_USER:-postgres}" --dbname="$POSTGRES_DB" --quiet

# Arrêt : l'image officielle déclare STOPSIGNAL SIGINT, l'arrêt « fast » de
# PostgreSQL (sessions fermées, point de contrôle écrit, code de sortie 0).
# Le processus tourne sous l'utilisateur postgres : l'entrypoint quitte root
# après avoir préparé le volume.
