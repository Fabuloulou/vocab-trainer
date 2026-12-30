---
name: vocab-trainer-maj
description: Procédure de mise à jour de vocab-trainer sur le Pi4 (192.168.1.108) : obtenir les sources, modifier, tester, transférer, déployer, rollback.
---

# Mise à jour de vocab-trainer (Pi4)

Branche de travail active sur le Pi : `vibe/ui-v2` (variable `BRANCHE` ci-dessous — toujours la même branche pour le clone, le checkout, le bundle et le déploiement, afin de ne jamais repartir d'une ancienne branche).
Alias SSH : `pi4` (= `rpi4@192.168.1.108`). App servie par Docker en **HTTPS uniquement** sur https://192.168.1.108:8443 (certificats dans `~/certs`, service worker actif = hors ligne).

## 1. Obtenir les sources

```bash
BRANCHE=vibe/ui-v2
git clone pi4:/home/rpi4/dev/vocab-trainer ~/Documents/Projects/vocab-trainer
cd ~/Documents/Projects/vocab-trainer
git checkout "$BRANCHE"
```

## 2. Modifier et tester

Si Node est installé localement :

```bash
npm ci && npm run typecheck && npm test
```

Sinon, tester sur le Pi dans un conteneur jetable (crée `node_modules` sur le Pi, ne touche pas au conteneur de l'app) :

```bash
ssh pi4 "docker run --rm -v /home/rpi4/dev/vocab-trainer:/app -w /app node:22-alpine \
  sh -c 'npm ci --no-audit --no-fund && npm run typecheck && npm test && npm run build'"
```

Tests e2e Playwright (optionnel, plus lourd) : `npm run test:e2e`.

## 3. Transférer les changements vers le Pi

Le push direct est refusé (branche checkée sur le Pi) → bundle git :

```bash
# sur le Mac, après le commit :
git bundle create /tmp/maj.bundle "$BRANCHE"
scp /tmp/maj.bundle pi4:/tmp/maj.bundle

# sur le Pi :
ssh pi4 "cd /home/rpi4/dev/vocab-trainer && \
  git fetch /tmp/maj.bundle $BRANCHE:refs/heads/maj && \
  git merge --ff-only maj && git branch -D maj && git log --oneline -1"
```

## 4. Déployer

```bash
ssh pi4 "cd /home/rpi4/dev/vocab-trainer && GIT_COMMIT=\$(git rev-parse --short HEAD) docker compose up -d --build"
```

Vérifier que le nouveau build est servi (le hash du fichier JS change, HTTPS only) :

```bash
ssh pi4 "sleep 2; docker ps --filter name=vocab-trainer --format '{{.Status}}'; \
  curl -sk https://localhost:8443/ | grep -o 'index-[^\"]*\.js'; \
  curl -sk https://localhost:8443/sw.js | head -c 60"
```

## 5. Rollback en cas de problème

```bash
ssh pi4 "cd /home/rpi4/dev/vocab-trainer && git reset --hard <ancien-sha> && \
  docker compose up -d --build"
```

## Notes

- Le redéploiement recrée le conteneur : ~1 min d'indisponibilité sur le port 8443.
- L'app n'est plus servie qu'en HTTPS (8443) : le port 8080 n'est plus publié.
- Les données utilisateur sont en `localStorage` côté navigateur : une mise à jour ne touche ni aux listes ni à la progression.
- Ne pas oublier de purger le bundle temporaire : `rm /tmp/maj.bundle` (local et Pi).
