# Build context: repository root (needs specs/ for the RDS pages and files).
FROM node:22-slim AS build
WORKDIR /app/web
ARG NEXT_PUBLIC_API_URL=https://api.dataschema.co
ARG NEXT_PUBLIC_ROOT_DOMAIN=dataschema.co
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL NEXT_PUBLIC_ROOT_DOMAIN=$NEXT_PUBLIC_ROOT_DOMAIN NEXT_TELEMETRY_DISABLED=1
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ .
COPY specs/ /app/specs/
ENV SPECS_DIR=/app/specs
RUN npm run build

FROM node:22-slim
WORKDIR /app/web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 SPECS_DIR=/app/specs HOSTNAME=0.0.0.0
COPY --from=build /app/web/.next/standalone ./
COPY --from=build /app/web/.next/static ./.next/static
COPY --from=build /app/web/public ./public
COPY specs/ /app/specs/
EXPOSE 3000
CMD ["node", "server.js"]
