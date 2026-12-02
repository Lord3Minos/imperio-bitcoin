FROM node:22-alpine AS site
WORKDIR /build
COPY imperio-frontend/package*.json ./
RUN npm ci
COPY imperio-frontend/ ./
RUN npm run build

FROM maven:3.9-eclipse-temurin-17 AS java-build
ARG PROJECT
WORKDIR /build
COPY ${PROJECT}/pom.xml ./
COPY ${PROJECT}/src ./src
RUN mvn -B -Dmaven.test.skip=true package

FROM eclipse-temurin:17-jre AS service
WORKDIR /srv
COPY --from=site /build/src/content /srv/seed
COPY --from=java-build /build/target/*.jar /srv/service.jar
ENV IMPERIO_CATALOG=/srv/seed/posts.compiled.json
ENTRYPOINT ["java","-jar","/srv/service.jar"]

FROM nginx:stable-alpine AS portal
COPY deploy/portal.conf /etc/nginx/conf.d/default.conf
COPY --from=site /build/dist /usr/share/nginx/html
