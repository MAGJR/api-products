# API Products

API de pedidos desenvolvida em Node.js, TypeScript, Express e PostgreSQL.

O projeto foi construído como um exercício de backend orientado a domínio, com foco em separação de responsabilidades, transações e concorrência na baixa de estoque.

## A última unidade: o que acontece com duas compras?

Com **1 unidade** em estoque, duas requisições tentam comprar **1 unidade cada**. Uma cria o pedido (`201 Created`), a outra recebe `409 Conflict`, e o estoque termina em `0`.

A checagem e a baixa acontecem na mesma instrução, sem depender de um `SELECT` anterior para decidir se ainda há estoque:

```sql
UPDATE products
SET stock = stock - $1
WHERE id = $2 AND stock >= $1;
```

Se nenhuma linha é alterada, o repositório sinaliza estoque insuficiente. O pedido, os itens e as baixas fazem parte da mesma transação. Se qualquer item falha, o `ROLLBACK` desfaz as alterações daquele pedido, inclusive baixas de itens anteriores.

Veja os [testes de integração com PostgreSQL](tests/integration/repositories/postgreOrderRepository.spec.ts), que cobrem persistência, falta de estoque e a disputa pela última unidade.



## Tecnologias

- Node.js 24
- TypeScript
- Express 5
- PostgreSQL 17
- Docker Compose
- Jest, SWC e Supertest

## Arquitetura

```text
src/
├── application/       casos de uso, contratos e erros
├── domain/            entidades e value objects
├── infra/             PostgreSQL e implementações de repositórios
├── presentation/      rotas HTTP
├── app.ts             composição do Express
├── main.ts            composição das dependências
└── server.ts          inicialização do servidor
```

As regras de negócio ficam nos casos de uso. As rotas cuidam do protocolo HTTP, enquanto os repositórios isolam o acesso ao PostgreSQL.

## Executando localmente

Pré-requisitos:

- Node.js 24+
- Docker Desktop

Instale as dependências:

```bash
npm install
```

Suba o PostgreSQL:

```bash
docker compose up -d db
```

O banco usa, por padrão:

```text
host: localhost
port: 5432
database: api_products
user: marco
password: senha_local_de_estudo
```

Esses valores podem ser substituídos pelas variáveis `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER` e `POSTGRES_PASSWORD`.

Inicialize as tabelas e os produtos de exemplo:

```bash
docker compose exec -T db psql -U marco -d api_products < sql/schema.sql
```

Inicie a API:

```bash
npm run dev
```

A API ficará disponível em `http://localhost:3000`.

## Endpoints principais

### Criar pedido

```http
POST /orders
Content-Type: application/json
```

```json
{
  "items": [
    {
      "productId": "1",
      "quantity": 2
    }
  ]
}
```

Respostas relevantes:

- `201 Created`: pedido criado;
- `404 Not Found`: produto ou pedido não encontrado;
- `409 Conflict`: estoque insuficiente.

### Buscar pedido

```http
GET /orders/:id
```

- `200 OK`: pedido encontrado;
- `404 Not Found`: pedido inexistente.

## Testes

Execute todos os testes:

```bash
npm test
```

Execute apenas os testes unitários:

```bash
npm run test:unit
```

Execute os testes de integração:

```bash
npm run test:integration
```

Verifique os tipos:

```bash
npm run typecheck
```

Os testes de integração validam persistência, rollback e concorrência: quando duas compras disputam a última unidade, somente uma consegue concluir.

## Decisões importantes

- A baixa de estoque usa uma atualização condicional (`stock >= quantity`), evitando estoque negativo sob concorrência.
- Criação do pedido, itens e baixa de estoque acontecem na mesma transação.
- Falhas executam `ROLLBACK`, preservando a consistência do banco.
- O domínio usa `Money` para representar valores monetários.
