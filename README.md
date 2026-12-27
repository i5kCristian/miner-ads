# Miner Ads

MVP mobile-first para pesquisar e organizar anúncios da Biblioteca de Anúncios da Meta.

## O que já funciona

- Pesquisa por palavra-chave, com seleção de país.
- Atalho para abrir a pesquisa diretamente na Biblioteca oficial da Meta.
- Controle de referência para tempo mínimo ativo (a Meta não aplica esse filtro pela URL).
- Salvamento local de anúncios com nome, link e dias ativos.
- Interface responsiva para celular.

## Limite importante desta versão

Este MVP ainda não faz coleta automática, paginação em massa nem captura criativos. Ele não simula resultados. A próxima etapa é integrar uma fonte autorizada que realmente ofereça anúncios comerciais do Brasil, validar cobertura e só então implementar a coleta. A API oficial da Meta pode ter restrições de disponibilidade por tipo de anúncio, país e permissões; não se deve prometer cobertura integral sem teste.

## Como testar

Abra `index.html` em um navegador ou publique o repositório com GitHub Pages. A pesquisa abre a Biblioteca oficial da Meta em uma nova aba. Os anúncios salvos ficam no armazenamento local do navegador/dispositivo.

## Arquivos

- `index.html`: estrutura da interface.
- `styles.css`: layout mobile-first.
- `app.js`: pesquisa, filtro de referência e favoritos locais.
