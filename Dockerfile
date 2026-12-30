# syntax=docker/dockerfile:1
# Images épinglées par digest (pin 2026-12-24).
FROM node:22-alpine@sha256:f07ae5cb45e7dbdbeca2aaf75785dc05ca94df420a3ad73d62801574e673e962 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Commit git de la source buildée, passé par docker compose (build arg) :
# affiché dans l'onglet « À propos » de l'app. .git est exclu du contexte Docker.
ARG GIT_COMMIT=inconnu
ENV GIT_COMMIT=${GIT_COMMIT}
RUN npm run build

FROM nginx:1.27-alpine@sha256:63ffc0d1f14e4082b832c6a42e606e9a0384a526f16ddd720af7c1f018f2f7c4
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 443
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget --no-check-certificate -qO- https://127.0.0.1/ >/dev/null 2>&1 || exit 1
