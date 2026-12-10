# ==============================================================================
# Dockerfile - Escritorio Institucional (Sistema Operativo Ojo)
# Infraestructura: serverdoker (10.100.35.202)
# - Proxy institucional solo durante build (se limpia al finalizar las capas)
# - Confianza TLS estricta con CA interna (ca-proxy.crt + NODE_EXTRA_CA_CERTS)
# - Ejecución con usuario no privilegiado (node) y logs a stdout/stderr
# ==============================================================================

FROM node:22-bookworm-slim AS builder

ARG HTTP_PROXY=http://10.100.254.240:3128
ARG HTTPS_PROXY=http://10.100.254.240:3128

WORKDIR /app

# 1. Instalación de certificados CA del sistema y registro de la CA interna (DG Ojo Internal CA)
# Colocar ca-proxy.crt en ./deploy/ca-proxy.crt antes de ejecutar `docker build`
RUN echo "Acquire::http::Proxy \"${HTTP_PROXY}\";" > /etc/apt/apt.conf.d/99proxy && \
    echo "Acquire::https::Proxy \"${HTTPS_PROXY}\";" >> /etc/apt/apt.conf.d/99proxy && \
    apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates && \
    rm -rf /var/lib/apt/lists/* /etc/apt/apt.conf.d/99proxy

COPY deploy/ca-proxy.crt /usr/local/share/ca-certificates/ca-proxy.crt
RUN update-ca-certificates

ENV NODE_EXTRA_CA_CERTS=/usr/local/share/ca-certificates/ca-proxy.crt

# 2. Instalación de dependencias vía proxy institucional y limpieza de configuración de proxy npm
COPY package.json package-lock.json* ./
RUN npm config set proxy "${HTTP_PROXY}" && \
    npm config set https-proxy "${HTTPS_PROXY}" && \
    npm install --legacy-peer-deps && \
    npm config delete proxy && \
    npm config delete https-proxy

# 3. Compilación del frontend React/Vite
COPY . .
RUN npm run build

# ==============================================================================
# Etapa final de ejecución (imagen liviana y endurecida)
# ==============================================================================
FROM node:22-bookworm-slim AS runner

ARG HTTP_PROXY=http://10.100.254.240:3128
ARG HTTPS_PROXY=http://10.100.254.240:3128

WORKDIR /app

RUN echo "Acquire::http::Proxy \"${HTTP_PROXY}\";" > /etc/apt/apt.conf.d/99proxy && \
    echo "Acquire::https::Proxy \"${HTTPS_PROXY}\";" >> /etc/apt/apt.conf.d/99proxy && \
    apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates && \
    rm -rf /var/lib/apt/lists/* /etc/apt/apt.conf.d/99proxy

# Registro de CA interna para que Node fetch() valide https://acceso.dg.ojo/cas sin desactivar TLS
COPY deploy/ca-proxy.crt /usr/local/share/ca-certificates/ca-proxy.crt
RUN update-ca-certificates

ENV NODE_ENV=production
ENV PORT=3000
ENV NODE_EXTRA_CA_CERTS=/usr/local/share/ca-certificates/ca-proxy.crt

# Copiamos artefactos compilados, servidor BFF y dependencias con --chown directo
# (evita el copy-up masivo de OverlayFS que produce `RUN chown -R` sobre node_modules)
COPY --chown=node:node --from=builder /app/package.json ./
COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/dist ./dist
COPY --chown=node:node --from=builder /app/server.ts ./server.ts
COPY --chown=node:node --from=builder /app/server ./server
COPY --chown=node:node --from=builder /app/src/apps/FileDesk/server ./src/apps/FileDesk/server
COPY --chown=node:node --from=builder /app/deploy ./deploy

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "run", "start"]
