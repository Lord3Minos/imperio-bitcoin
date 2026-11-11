# Imperivm Bitcoin + SCAR (monólito leve)

Este repositório junta:

- `scar-backend/` → Spring Boot (SCAR engine) expondo API em `/api/*`
- `imperio-frontend/` → Vite (site estático do Império)

## Arranjo (o que você escolheu)

- **DEV (DEV B):** Vite em `:5173` com hot reload + **proxy** `/api` → Spring `:8080`
- **PROD (Jeito 1 / monólito leve):** **1 app Spring Boot** servindo **site + API**

---

## Como rodar em DEV (recomendado)

### 1) Backend (SCAR)

```bash
cd scar-backend
./mvnw spring-boot:run
```

- Backend em: `http://localhost:8080`
- API em: `http://localhost:8080/api/...`

### 2) Frontend (Imperio)

```bash
cd imperio-frontend
npm install
npm run dev
```

- Site em: `http://localhost:5173`
- No JS, use sempre: `fetch('/api/...')` (o proxy do Vite encaminha pra `:8080`)

---

## Como gerar a build de produção (1 app)

```bash
cd scar-backend
./mvnw package
```

O `pom.xml` já:

1. builda o frontend (Vite)
2. copia `imperio-frontend/dist` para `target/classes/static`
3. empacota tudo no jar do Spring Boot

Depois rode o jar:

```bash
java -jar target/*.jar
```

- Site: `http://localhost:8080/index.html`
- API: `http://localhost:8080/api/...`
