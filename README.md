# Miner Ads

Aplicação mobile-first para garimpar anúncios públicos da Meta Ad Library.

## Como funciona

- Frontend responsivo para pesquisa por palavra-chave e país.
- Backend Node/Express que chama um Actor do Apify no servidor.
- Retorna anúncios Meta com criativo, texto, anunciante, datas e link da Biblioteca.
- Filtro local por tempo mínimo de veiculação.
- Bloqueio inicial de grandes anunciantes generalistas, mantendo anunciantes menores.
- Favoritos salvos no navegador.

## Provedor de dados

O backend usa o Actor `agenttoolworks/ad-library-scraper` no Apify. Ele pesquisa a Biblioteca pública da Meta, com paginação por datas, e informa limites/parciais no resumo da execução. O provedor informa preço por anúncio entregue e possui limitações próprias; não há garantia de cobertura integral de todos os anúncios.

## Deploy

Este projeto precisa de um host Node (Railway ou equivalente). GitHub Pages não serve porque o projeto precisa de backend e segredo.

1. Criar um serviço a partir deste repositório no Railway.
2. Configurar a variável de ambiente `APIFY_TOKEN` com o token da conta Apify.
3. Deploy usando `npm start`.
4. Abrir a URL pública do serviço.

O token fica no servidor e nunca deve ser colocado no frontend ou commitado no Git.

## Desenvolvimento local

```bash
npm install
APIFY_TOKEN=seu_token npm start
```

Abra `http://localhost:3000`.

## Segurança e limites

- A chave do Apify é lida somente de variável de ambiente.
- A API limita cada consulta a no máximo 1.000 anúncios retornados pelo provedor.
- Os resultados dependem da disponibilidade e das regras da Biblioteca da Meta e do Actor externo.
