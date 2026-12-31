# 1. Site (node:24-alpine)
FROM node@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS site
WORKDIR /obra/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# 2. Servidor com o site dentro (eclipse-temurin:21-jdk)
FROM eclipse-temurin@sha256:a23dfdaf46f0fed2a5332565fe504fc02cfe0149ca68f6a58722ab96020cf68d AS servidor
# O mvnw baixa o Maven em .zip.
RUN apt-get update -q && apt-get install -y -q --no-install-recommends unzip
WORKDIR /obra/backend
COPY backend/.mvn/ .mvn/
COPY backend/mvnw backend/pom.xml ./
COPY backend/src/main/ src/main/
# O pom.xml põe ../frontend/dist em classes/site/.
COPY --from=site /obra/frontend/dist/ /obra/frontend/dist/
# Os testes rodam no CI, com MySQL real.
RUN --mount=type=cache,target=/root/.m2 sh mvnw -B -ntp -DskipTests package
RUN java -Djarmode=tools -jar target/horto-backend.jar extract --layers --destination extraido

# 3. Execução (eclipse-temurin:21-jre-alpine). JRE completo: a consulta de domínio usa o módulo jdk.naming.dns.
FROM eclipse-temurin@sha256:5d7689f47d670aca766b9503a70bccc2d73b4eb9221ae8f714ae958313c4ce70 AS execucao
# Correções do Alpine publicadas depois da imagem-base. Os workflows refazem este estágio sem cache.
RUN apk upgrade --no-cache \
  && java --list-modules | grep -q '^jdk.naming.dns@' \
  && addgroup -S -g 10001 horto && adduser -S -D -H -u 10001 -G horto horto \
  && install -d -o 10001 -g 10001 -m 750 /midia
WORKDIR /app
COPY --from=servidor /obra/backend/extraido/dependencies/ ./
COPY --from=servidor /obra/backend/extraido/spring-boot-loader/ ./
COPY --from=servidor /obra/backend/extraido/snapshot-dependencies/ ./
COPY --from=servidor /obra/backend/extraido/application/ ./
# COMMIT identifica a imagem; COMMIT_CURTO aparece em /api/versao.
ARG COMMIT=local
ARG COMMIT_CURTO=local
LABEL org.opencontainers.image.title="horto-catalogo" \
  org.opencontainers.image.revision="$COMMIT"
# 37%: abrir foto gasta fora do heap tanto quanto dentro. O limite medido está em compose.prod.yml.
ENV APP_COMMIT="$COMMIT_CURTO" \
  MIDIA_PASTA=/midia \
  JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=37 -XX:+UseSerialGC -XX:+ExitOnOutOfMemoryError -Djava.awt.headless=true -Duser.timezone=UTC -Dfile.encoding=UTF-8"
USER 10001:10001
# 8091: site e API. 9090: só saúde e a pergunta do proxy; nunca publicar.
EXPOSE 8091
HEALTHCHECK --interval=15s --timeout=5s --start-period=120s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1:9090/interno/health || exit 1
ENTRYPOINT ["java", "-jar", "horto-backend.jar"]
