# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Site do JayV:** o desenvolvedor que usa o app desktop JayV. Vem ao site para baixar o app (Windows, macOS e Linux), criar conta e entrar, instalar mods no ambiente dele, ver o uso no painel (Dashboard) e gerir plano e organização. O admin do sistema usa a Administração (feature flags, planos do Stripe) e vê o uso do sistema inteiro.
- **Integration AI Doctor (`/[locale]/doctor`):** o analista de integração de uma empresa, que opera integrações corporativas (SAP, Salesforce, Google Cloud) e responde a um Incidente: lê o Diagnóstico e as Evidências, revisa, promove à Base de conhecimento e abre o chamado no ITSM.

## Product Purpose

- **JayV:** orquestração local de agentes de IA para desenvolvimento. Cada pedido vai ao agente e ao modelo certos; o JayV roda os testes, o lint e o build do projeto na resposta e devolve as falhas para conserto. A pessoa vê o que foi verificado, quanto custou e o que o roteamento economizou, no app e no CI. O site é a porta do app: downloads, conta, mods, painel e Administração.
- **Doctor:** SaaS B2B (mercado brasileiro) que coleta, correlaciona e diagnostica falhas em integrações corporativas com regras determinísticas, RAG e LLM, e apresenta causas prováveis com Evidências verificáveis. Sucesso no piloto: menos tempo de investigação (MTTR ≥ 30% menor), 100% dos Diagnósticos com evidência rastreável, zero vazamento entre Organizações e nenhuma correção automática em produção. "Inconclusivo" é uma resposta válida.

## Positioning

- **JayV:** "AI agents that code, with proof it works." O app separa o que observou (portões de entrada e saída, comandos e arquivos conferidos) do que um modelo só disse, e marca como *não verificado* o que não foi verificado.
- **Doctor:** cada causa provável vem com Evidência rastreável e Confiança; quando a evidência não basta, o sistema diz que é inconclusivo em vez de inventar uma causa.

## Operating Context

- O site é a mesma conta do app: mesmo Supabase Auth, mesmo segundo fator, mesmo papel de admin; a sessão fica no NextAuth.
- Instalar um mod acontece na página dele (`/mods/[id]`) com a conta aberta; o link `jayv://` só acorda o sync do app.
- O Doctor fala com a API do `jayv-doctor` pelo servidor; telas de gestão exigem MFA (`aal2`). O analista trabalha com Incidentes, Execuções, Integrações, Conectores, Alertas, Webhooks, Chamados (Jira, ServiceNow), Base de conhecimento, Membros, Privacidade, Auditoria e SSO da Organização. O Relatório técnico pode ser compartilhado por link, sem conta (`/doctor/shared`).
- O PRD do Doctor pede PWA e mobile first.

## Capabilities and Constraints

- Next.js 16 (App Router) num servidor Node, NextAuth v5, Supabase; sem exportação estática.
- Todo texto lido pela pessoa passa pelo i18n, em dez idiomas (`public.locales`); chave nova nasce em inglês com prefixo `site.` (`site.doctor.*` no Doctor) e ganha migração em `JayV-Coder/supabase`.
- Cor só pelos tokens de `src/app/globals.css`, os mesmos do app desktop; nunca `#hex` em componente.
- Vocabulário do Doctor vem do `GLOSSARY.md` do `jayv-doctor`, com inicial maiúscula: Organização, Integração, Execução, Incidente, Diagnóstico, Evidência.
- Todo PR sobe a versão (SemVer) e o commit começa por `vX.Y.Z: resumo`.

## Brand Commitments

- O site segue o visual e o tom do app desktop JayV.
- Tom: curto, direto e genérico; sem citar jogos, sem comparar o JayV com outros produtos, sem o `@` de organização; marca só onde é preciso para usar a função.

## Evidence on Hand

- A página inicial mostra o app pelos prints reais das páginas dos mods (estúdio do app, dez idiomas), escolhidos em `src/modules/home` (`RELEASE_SHOTS`).
- Changelog e notas de versão reais em `/releases`; planos e preços vêm do Stripe.
- Não há depoimentos, clientes, números de benchmark nem resultados do piloto do Doctor: não inventar.

## Product Principles

1. Mostrar o que foi verificado e separar do que não foi; nunca vender uma resposta de modelo como prova.
2. Evidência antes de conclusão; "inconclusivo" é melhor que uma causa sem base.
3. Uma conta, um app: o site continua o app desktop em sessão, vocabulário e tom.
4. Toda tela serve os dez idiomas desde o primeiro dia.
5. Dados de uma Organização nunca aparecem para outra.
