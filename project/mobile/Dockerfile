# Contexte de build : project/mobile.
#   docker build -t area-mobile project/mobile
#   docker run --rm -v area-apk:/apk area-mobile
# Construit l'APK Android en local, sans service cloud (EAS) ni outil Android
# sur la machine hôte, puis le copie sous /apk/client.apk (volume partagé avec
# le client web, qui le sert en téléchargement).

FROM node:22.21.1-bookworm

# Java et l'outil en ligne de commande du SDK Android. Gradle télécharge
# ensuite lui-même les versions du SDK, des build-tools et du NDK demandées
# par le projet.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openjdk-17-jdk-headless unzip \
 && rm -rf /var/lib/apt/lists/*

ENV ANDROID_HOME=/opt/android-sdk
ENV PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin
RUN mkdir -p $ANDROID_HOME/cmdline-tools \
 && curl -fsSL -o /tmp/tools.zip https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip \
 && unzip -q /tmp/tools.zip -d $ANDROID_HOME/cmdline-tools \
 && mv $ANDROID_HOME/cmdline-tools/cmdline-tools $ANDROID_HOME/cmdline-tools/latest \
 && rm /tmp/tools.zip \
 && yes | sdkmanager --licenses > /dev/null

WORKDIR /app

# Dépendances d'abord : cette couche reste en cache tant que package.json et
# package-lock.json ne changent pas.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Génère le projet Android natif à partir de app.json, puis compile l'APK.
# Le modèle Expo signe la version release avec la clé de debug qu'il génère :
# aucune clé secrète n'est stockée dans le dépôt (SEC).
# Le build est volontairement allégé pour tourner sur une machine avec peu de
# mémoire vive :
# - Gradle limité à 2 Go de mémoire et 2 tâches en parallèle ;
# - Kotlin compilé dans le processus Gradle, sans second processus en mémoire ;
# - seule l'architecture des téléphones (arm64-v8a) est compilée.
RUN npx expo prebuild --platform android --no-install \
 && cd android \
 && ./gradlew assembleRelease --no-daemon --max-workers=2 \
      "-Dorg.gradle.jvmargs=-Xmx2g -XX:MaxMetaspaceSize=512m" \
      -Pkotlin.compiler.execution.strategy=in-process \
      -PreactNativeArchitectures=arm64-v8a

# Au lancement, dépose l'APK dans le volume partagé puis s'arrête.
CMD ["cp", "android/app/build/outputs/apk/release/app-release.apk", "/apk/client.apk"]
