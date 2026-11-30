# Back-end : résultats du code exploratoire

## 1. Code conservé

| Candidat | Code |
|---|---|
| Node.js + TypeScript + Fastify | [poc/backend/fastify](../../poc/backend/fastify) |
| Node.js + TypeScript + NestJS | [poc/backend/nestjs](../../poc/backend/nestjs) |
| Python + FastAPI | [poc/backend/fastapi](../../poc/backend/fastapi) |

Le même back-end simple est codé dans les trois candidats :

- `GET /items` : renvoie la liste des éléments ;
- `POST /items` : crée un élément ; le corps `{ "name": "…" }` est validé (nom obligatoire et non vide) ;
- stockage en mémoire, dans une classe séparée des routes ;
- 2 tests unitaires (logique de stockage seule) et 4 tests fonctionnels (requêtes HTTP).

## 2. Résultats observés

| | Fastify | NestJS | FastAPI |
|---|---|---|---|
| Versions testées | Fastify 5.12.8, TypeScript 7.0.2, Node.js 22.22.1 | NestJS 12.6.3, TypeScript 7.0.2, Node.js 22.22.1 | FastAPI 0.165.0, Pydantic 2.14.4, Starlette 1.10.0, Uvicorn 0.55.0, Python 3.14.4 |
| Tests (2 unitaires + 4 fonctionnels) | `npm test` : **6/6 réussis** | `npm test` : **6/6 réussis** | `pytest` : **6/6 réussis**, 1 avertissement (voir section 3) |
| Lancement du serveur | `npm run build` puis `npm start` : démarre | `npm run build` puis `npm start` : démarre | `uvicorn app.main:app` : démarre |
| `GET /items` au départ | `200`, `[]` | `200`, `[]` | `200`, `[]` |
| `POST /items` avec `{"name":"test"}` | `201`, `{"id":1,"name":"test"}` | `201`, `{"id":1,"name":"test"}` | `201`, `{"id":1,"name":"test"}` |
| `POST /items` avec `{"name":""}` | **`400`** : `{"statusCode":400,"code":"FST_ERR_VALIDATION","error":"Bad Request","message":"body/name must NOT have fewer than 1 characters"}` | **`400`** : `{"message":["name should not be empty"],"error":"Bad Request","statusCode":400}` | **`422`** : `{"detail":[{"type":"string_too_short","loc":["body","name"],"msg":"String should have at least 1 character","input":"","ctx":{"min_length":1}}]}` |
| `GET /items` après création | `200`, `[{"id":1,"name":"test"}]` | `200`, `[{"id":1,"name":"test"}]` | `200`, `[{"id":1,"name":"test"}]` |
| Validation du corps | Schéma JSON déclaré sur la route | Classe DTO avec décorateurs `class-validator` + `ValidationPipe` | Modèle Pydantic |
| Tests fonctionnels sans ouvrir de port | Oui, `app.inject()` | Oui, `supertest` sur le serveur HTTP de l'application | Oui, `TestClient` |
| `npm audit` après installation | 0 vulnérabilité | 0 vulnérabilité (18 modérées tant que Jest était installé) | Non applicable |

## 3. Problèmes rencontrés

| Candidat | Problème observé | Ce qui a été fait |
|---|---|---|
| NestJS | ts-jest 29 refuse TypeScript 7 : « The TypeScript compiler "typescript" (version 7.0.2) does not expose the JavaScript compiler API required by ts-jest » | Jest retiré (voir ligne suivante) |
| NestJS | NestJS 12 est publié **uniquement en ESM**. Jest ne peut pas le charger sur Node.js 22 : il exige Node.js 24.9 ou plus récent | Tests passés sur le lanceur intégré à Node.js (`node:test`), après compilation par `tsc`. L'application elle-même démarre sans problème sur Node.js 22 |
| NestJS | Avec TypeScript 6 (essayé pour ts-jest), `describe` et `it` n'étaient plus reconnus sans `"types"` explicite dans `tsconfig.json` | `"types": ["node"]` déclaré dans `tsconfig.json` |
| FastAPI | Avertissement de Starlette : « Using `httpx` with `starlette.testclient` is deprecated; install `httpx2` instead » | Aucun : l'avertissement n'empêche pas les tests de passer |
| FastAPI | pip absent de la machine : `python3 -m venv` ne pouvait pas créer d'environnement | Paquet système `python3.14-venv` installé |
