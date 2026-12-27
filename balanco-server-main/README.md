# Inventory App - Rede de Farmácias

## Como subir

### Banco e API

```bash
npm install
npm run prisma:generate
npm run prisma:migrate
npm run start:dev
```

Ou com Docker Compose:

```bash
docker compose up --build
```

### .env teste

```bash
DATABASE_URL="postgresql://user_teste:teste@localhost:5432/balancodb?schema=public"
PORT=3000
JWT_SECRET="A$@AS$-D2ASDOI902-ASDJO2743"
```
