#!/usr/bin/env bash
# Exécuté sur le serveur (envoyé via SSH par les workflows).
# Usage : bash -s -- <image:tag>
set -euo pipefail

IMAGE="$1"
NAME="ohrapif"
ENV_FILE="$HOME/$NAME.env"

# Image actuellement en cours d'exécution (pour le retour arrière automatique)
PREVIOUS=$(docker inspect -f '{{.Config.Image}}' "$NAME" 2>/dev/null || true)

run_container() {
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  docker run -d \
    --name "$NAME" \
    --restart unless-stopped \
    -p 80:8000 \
    -e NODE_ENV=production \
    --env-file "$ENV_FILE" \
    "$1" >/dev/null
}

is_healthy() {
  for _ in $(seq 1 20); do
    if curl -fs http://localhost:80/health >/dev/null; then
      return 0
    fi
    sleep 2
  done
  return 1
}

echo "Déploiement de $IMAGE"
docker pull "$IMAGE"
run_container "$IMAGE"

if is_healthy; then
  echo "Déploiement réussi : $IMAGE"
  exit 0
fi

echo "Échec du déploiement, logs du conteneur :"
docker logs --tail 50 "$NAME" || true

if [ -n "$PREVIOUS" ]; then
  echo "Retour arrière automatique vers $PREVIOUS"
  run_container "$PREVIOUS"
fi
exit 1