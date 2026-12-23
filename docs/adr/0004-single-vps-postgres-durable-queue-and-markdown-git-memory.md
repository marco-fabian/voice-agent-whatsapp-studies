# ADR-0004: VPS Única (Docker Compose) + Fila Durável em Postgres + Memória em Markdown e Git

- **Status:** Aceito
- **Data:** 2026-12-23

## Contexto
Agentes persistentes precisam de fila com prioridades, execução durável que sobrevive a crashes/esperas longas, agendamentos (*crons* e *self-scheduling*), trilha de auditoria e memória evolutiva. Em sistemas corporativos isso costuma virar meia dúzia de serviços gerenciados (Redis + Temporal + banco vetorial + SaaS de memória), o que encarece a conta mensal e aumenta a complexidade operacional de um assistente pessoal.

## Decisão
Rodar toda a stack do MVP em uma **VPS única com Docker Compose**, consolidando persistência em apenas dois pilares:
1. **PostgreSQL 16 como motor único de estado e fila durável:**
   - `threads` e `events` formam a Thread Unificada (Voz + Texto).
   - `jobs` funciona como **fila de prioridades durável** via `SELECT ... FOR UPDATE SKIP LOCKED`, com colunas nativas para `checkpoint`, `cancel_requested` e `steering_messages` (*mid-run steering*).
   - `hitl_approvals` estaciona execuções com **zero CPU ativa**.
   - `schedules` alimenta crons fixos, *heartbeats* e *self-scheduling*.
2. **`memory-vault/` em Markdown + Git como fonte da verdade da memória:**
   - Arquivos simples (`ONE_PAGER.md`, `USER.md`, `TASKS.md`, `HEARTBEAT.md`, `skills/*.md`, `daily/*.md`) buscados com `grep` JIT no Plano 2 e carregados de forma enxuta (`ONE_PAGER.md <= 1.200 tokens`) no Plano 1.
   - Todo ciclo de **Dreaming** gera um `git commit` auditável e reversível.

**Escape hatch operacional (Mídia WebRTC/TURN):** o `docker-compose.yml` inclui `livekit-server` + `coturn` para manter tudo self-hosted; caso a VPS apresente dificuldades de rede UDP/NAT com o relay da Meta, basta trocar `LIVEKIT_URL` e as credenciais para apontar para o **LiveKit Cloud** sem alterar código de aplicação.

## Alternativas Consideradas
- **Temporal + Redis + Pinecone/pgvector desde o dia 1:** excesso de engenharia (*overengineering*) para um único usuário; além disso, RAG vetorial puro sofre com *stale chunks* e contradições quando preferências pessoais mudam (Camada 5).
- **Tudo 100% gerenciado (LiveKit Cloud + LangSmith Managed Agents + Supabase):** acelera o dia 1, mas cria dependência de fornecedor e custos recorrentes maiores para um assistente pessoal de uso contínuo.

## Consequências e Trade-offs
- **Prós:** custo fixo previsível (`$12 a $24/mês` de VPS), transações ACID entre evento/fila/aprovação, memória 100% inspecionável com `git diff` e zero vendor lock-in.
- **Contras:** a VPS é ponto único de falha (mitigado por backup diário automatizado do Postgres + push criptografado/privado do `memory-vault` e restart policies do Docker); se o sistema escalar para centenas de usuários simultâneos no futuro, a fila `SKIP LOCKED` e o `livekit-server` precisarão ser separados em nós dedicados.
