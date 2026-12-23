# Blueprint de Arquitetura: Assistente Pessoal por Voz no WhatsApp (MVP v1)

> **Resumo executivo:** arquitetura em **Dois Planos** rodando em **Python unificado (LiveKit Agents + FastAPI)** em uma **VPS única com Docker Compose, Postgres e memória em Markdown + Git**. O **Plano 1 (Hot Path de Voz)** garante conversas naturais abaixo de `800 ms` com cascata em streaming plugável para Speech-to-Speech nativo; o **Plano 2 (Persistent Agent)** executa tools assíncronas, proatividade (*heartbeats* e *self-scheduling*), compactação noturna (*Dreaming*) e governança determinística fora do prompt com Human-in-the-Loop no chat do WhatsApp.

<p align="center">
  <img src="./docs/architecture/v1.png" alt="Low-Level Architecture Diagram (LLD) do Assistente Pessoal por Voz no WhatsApp" width="960">
</p>

---

## 1. Escopo do MVP (Fase 1) e Princípios de Design

### Escopo fechado para a v1
- **Público:** uso pessoal (allowlist estrita por número de telefone validado após assinatura criptográfica da Meta), já modelado com `user_id` e escopos (`user`, `agent`) para evoluir a multi-usuário sem refatorar o banco.
- **Superfícies (Multi-surface):** ligação de voz via **WhatsApp Business Calling API** e chat de texto via **WhatsApp Cloud API**, compartilhando exatamente a mesma **Thread Unificada** (estado fora do cliente).
- **Memória:** arquivos Markdown versionados com Git (`memory-vault/`), com *One-Pager* enxuto injetado no boot do Hot Path e *Dreaming* noturno fora de banda.
- **Tools iniciais do MVP (3 capacidades reais):**
  1. **Agenda (Google Calendar):** leitura autônoma (Faixa Verde) e criação/cancelamento/convites com confirmação (Faixa Vermelha / HITL conforme risco).
  2. **Tarefas e Notas (`TASKS.md` + `daily/*.md`):** leitura e registro reversível no próprio cofre Markdown com commit Git.
  3. **Pesquisa Web / Resumo de E-mails (Somente Leitura):** worker isolado sem credenciais de escrita externa (quebra a Trinca Letal).
- **Governança:** todas as ações irreversíveis pausam no código (`WAITING_APPROVAL`, zero CPU ativa) e exigem clique humano em cartão interativo no chat do WhatsApp.

### Decisões Arquiteturais (ADRs)
Cada escolha estrutural está registrada em detalhes em [`docs/adr/`](./docs/adr/):
- [ADR-0001](./docs/adr/0001-two-plane-voice-plus-persistent-agent.md): Separação em Dois Planos (Hot Path de Voz + Persistent Agent Assíncrono).
- [ADR-0002](./docs/adr/0002-python-monorepo-livekit-fastapi.md): Monorepo Python unificado com LiveKit Agents e FastAPI.
- [ADR-0003](./docs/adr/0003-streaming-cascade-with-pluggable-s2s.md): Cascata em Streaming como padrão com interface plugável para Speech-to-Speech nativo.
- [ADR-0004](./docs/adr/0004-single-vps-postgres-durable-queue-and-markdown-git-memory.md): VPS única (Docker Compose) + fila durável em Postgres + memória em Markdown e Git.
- [ADR-0005](./docs/adr/0005-deterministic-tool-gateway-and-whatsapp-hitl.md): Tool Gateway determinístico fora do prompt, Regra dos Dois e HITL fora de banda no WhatsApp.

---

## 2. Inventário de Componentes

| Camada / Zona | Componente | Tecnologia | Papel no sistema |
| :--- | :--- | :--- | :--- |
| **Externo** | **WhatsApp (Voz + Chat)** | Meta Cloud API + Calling API | Origina ligações (WebRTC/Opus via relay da Meta, tarifa `$0/min` em chamadas *user-initiated*) e mensagens/botões de texto. |
| **Deployable (VPS)** | **`gateway-api`** | FastAPI + Uvicorn (Python) | Porta de entrada HTTPS. Valida `X-Hub-Signature-256` sobre `rawBody` (`hmac.compare_digest`), checa allowlist, faz sinalização SDP/ICE da chamada para o LiveKit, recebe mensagens de texto/cliques HITL, aplica *mid-run steering* e expõe o endpoint de **Kill Switch**. |
| **Deployable (VPS)** | **`voice-worker`** (Plano 1) | LiveKit Agents SDK (Python) | **Hot Path `< 800 ms`**. Roda Silero VAD, EOU semântico (`0,5s a 3,0s`), filtro de *backchannel*, Barge-in (`< 150 ms` flush + truncamento na *playout position*), geração preemptiva, fillers (`ctx.with_filler`) e áudio de fundo (`BackgroundAudioPlayer`). Carrega `VoicePipelineAdapter` (Cascata padrão, S2S plugável). |
| **Deployable (VPS)** | **`agent-worker`** (Plano 2) | Worker Async Python | **Persistent Agent Runtime**. Consome a fila com prioridades no Postgres (`SKIP LOCKED`), roda subagentes de tools lentas, executa o **Harness** (*Progressive Disclosure* de `skills/*.md` + *context offloading*), processa *heartbeats*, *self-scheduling* e o job de **Dreaming** noturno (`03:00`). |
| **Deployable (VPS)** | **`tool-gateway`** | Módulo/Serviço de Borda | Fronteira determinística fora do LLM. Classifica tools (`GREEN_READ`, `YELLOW_REVERSIBLE`, `RED_HITL`), aplica a **Regra dos Dois** (isola leitores de dados não confiáveis de escritores externos), injeta credenciais OAuth/API na saída (o LLM nunca vê segredos), controla **spend caps por hora** e respeita o **Kill Switch**. |
| **Serviços na VPS** | **`livekit-server` + `coturn`** | Containers Docker | Media server WebRTC (Opus) e relay STUN/TURN para atravessar NATs. *Nota operacional: pode ser trocado por LiveKit Cloud apenas mudando `LIVEKIT_URL` e chaves, sem alterar uma linha do worker.* |
| **Serviços na VPS** | **`postgres`** | PostgreSQL 16 | Banco único de estado durável: `threads`, `events` (Event Log unificado Voz + Texto), `jobs` (fila com prioridade), `schedules` (crons + self-scheduling), `hitl_approvals`, `budget_usage` e `audit_log`. |
| **Serviços na VPS** | **`memory-vault`** | Volume local + Git | Fonte da verdade de memória legível por humanos e pelo modelo: `ONE_PAGER.md`, `USER.md`, `TASKS.md`, `skills/*.md`, `daily/YYYY-MM-DD.md` com histórico versionado em commits Git. |
| **APIs Externas** | **STT / LLM / TTS** | Deepgram Nova-3, LLM Rápido + Raciocínio, Cartesia Sonic / ElevenLabs Flash | Provedores de IA consumidos em streaming (WebSocket) com Prompt Caching ativo no prefixo estático. |
| **APIs Externas** | **Tools do MVP** | Google Calendar API, Busca Web, Gmail (read-only) | Serviços externos acessados exclusivamente através do `tool-gateway`. |

---

## 3. Fluxos Críticos

Os cinco fluxos abaixo cobrem toda a operação do assistente em produção. Cada diagrama mostra apenas os componentes tocados pelo fluxo, com setas numeradas na ordem exata de execução.

### Fluxo 1: Ligação de Voz no Hot Path (WebRTC, Turn-taking e Barge-in)

Mantém a conversa abaixo de `800 ms` (P50 `~625 ms`), evita o timeout de 20 segundos sem mídia da Meta e corta o áudio em `< 150 ms` quando o usuário interrompe.

<p align="center">
  <img src="./docs/architecture/flows/1-voice-hot-path.png" alt="Fluxo 1: Ligação de Voz no Hot Path" width="760">
</p>

1. Usuário liga pelo WhatsApp; Meta envia webhook `call.connect` com **SDP Offer** para o `gateway-api`.
2. `gateway-api` valida `X-Hub-Signature-256` sobre o `rawBody`, confirma o telefone na allowlist, responde `200 OK` rápido e sobe a sala no `livekit-server` gerando o **SDP Answer** (e aceitando a chamada na Meta em `< 5 s`).
3. O áudio Opus flui em WebRTC (`SRTP/DTLS` via `livekit-server` + `coturn`); o `voice-worker` entra na sala já com o prefixo estático + `ONE_PAGER.md` em **Prompt Cache** e saúda imediatamente para evitar a queda de 20 s sem mídia.
4. Durante a conversa: **Silero VAD** detecta fala -> **STT streaming** transcreve em paralelo -> **EOU semântico** estima fim de turno (`0,5s a 3,0s`) enquanto a **geração preemptiva** aquece o LLM -> **TTS streaming** entrega áudio por cláusula.
5. **Barge-in:** se o usuário falar durante o TTS (e não for *backchannel* curto como "uhum"), o `voice-worker` faz **flush imediato do buffer** (`< 150 ms`), trunca a última resposta do assistente na **playout position** real e grava apenas o trecho efetivamente ouvido no `events` do Postgres.

---

### Fluxo 2: Delegação Assíncrona e Tool Calling sem Silêncio Morto

Nenhuma API externa de `2 a 20 s` bloqueia o microfone. O Plano 1 mantém a linha viva enquanto o Plano 2 trabalha no fundo com `AbortSignal`.

<p align="center">
  <img src="./docs/architecture/flows/2-async-tool-delegation.png" alt="Fluxo 2: Delegação Assíncrona e Tool Calling" width="760">
</p>

1. Na ligação, o usuário pede uma tarefa demorada (ex.: *"checa minha agenda de amanhã e pesquisa os horários de voo"*).
2. O `voice-worker` dispara um **filler determinístico** (`ctx.with_filler`, pulando o LLM) em `~625 ms` e grava um job de prioridade alta (`priority = 100`) na tabela `jobs` do Postgres com `call_id` e `thread_id`.
3. O `agent-worker` captura o job via `SELECT ... FOR UPDATE SKIP LOCKED`, carrega apenas a skill relevante via *progressive disclosure* e executa as consultas em paralelo através do `tool-gateway`.
4. Se o usuário cancelar na voz (*"deixa quieto"*) ou desligar quando a tarefa não deve continuar, o `voice-worker` marca `cancel_requested = true` (propagando `AbortSignal`).
5. Ao terminar, o resultado é gravado no Event Log (`events`) da Thread Unificada:
   - **Se a ligação ainda estiver ativa:** o `agent-worker` publica um evento de retorno (Postgres `LISTEN/NOTIFY`) e o `voice-worker` anuncia o resultado via `ctx.update()`.
   - **Se a ligação já encerrou (ou contém links/tabelas):** o `gateway-api` envia a entrega formatada no **chat de texto do WhatsApp**.

---

### Fluxo 3: Human-in-the-Loop (HITL) e Governança Fora de Banda

Ações irreversíveis nunca dependem de "promessas no prompt" nem de confirmação vulnerável apenas por voz. O código pausa, estaciona com zero CPU e exige clique humano no WhatsApp.

<p align="center">
  <img src="./docs/architecture/flows/3-hitl-governance.png" alt="Fluxo 3: Human-in-the-Loop e Governança" width="760">
</p>

1. O `agent-worker` tenta invocar uma tool classificada como `RED_HITL` (ex.: cancelar reunião com terceiros, enviar e-mail externo).
2. O `tool-gateway` intercepta a chamada antes de injetar qualquer credencial, valida que não houve violação da **Regra dos Dois** e cria um registro em `hitl_approvals` com payload exato, hash dos parâmetros e TTL (ex.: 15 minutos).
3. O job transita para `WAITING_APPROVAL` no Postgres e o worker libera a coroutine imediatamente (**zero compute ocioso**).
4. O `gateway-api` envia uma mensagem interativa no WhatsApp do dono exibindo os parâmetros reais (`Ação`, `Destinatário`, `Conteúdo`) com botões **[Confirmar]** e **[Cancelar]**.
5. Quando o dono toca em **[Confirmar]**, o webhook assinado (`X-Hub-Signature-256`) entra no `gateway-api`, valida o `approval_id` e o `from` da allowlist, marca a aprovação e re-enfileira o job com prioridade máxima.
6. O `agent-worker` retoma o passo exato, o `tool-gateway` injeta o token OAuth apenas na saída da requisição HTTP, executa a ação e registra a trilha completa no `audit_log`.

---

### Fluxo 4: Memória, Compactação Out-of-Band e Dreaming Noturno

Mantém o contexto do Hot Path permanentemente abaixo de `2.000 tokens`, evitando *context rot* e contradições acumuladas sem usar banco vetorial no MVP.

<p align="center">
  <img src="./docs/architecture/flows/4-memory-dreaming.png" alt="Fluxo 4: Memória e Dreaming Noturno" width="760">
</p>

1. Ao encerrar uma ligação (gatilho pós-chamada) e diariamente às `03:00` (job agendado de **Dreaming**), um job de baixa prioridade (`priority = 10`) é enfileirado no Postgres.
2. O `agent-worker` lê os eventos ainda não consolidados (`events` desde o último watermark) no Postgres e os arquivos atuais do `memory-vault` (`ONE_PAGER.md`, `USER.md`, `TASKS.md`).
3. Um modelo de raciocínio consolida fatos duráveis, resolve contradições (ex.: preferência nova substitui a antiga em vez de empilhar), arquiva detalhes brutos em `daily/YYYY-MM-DD.md` e reescreve um `ONE_PAGER.md` enxuto (teto rígido de `<= 1.200 tokens`).
4. O worker grava os arquivos no `memory-vault` e executa um `git commit` estruturado (permitindo auditoria via `git diff` e rollback instantâneo em caso de alucinação de memória).
5. Na próxima ligação ou mensagem, o `voice-worker` lê o `ONE_PAGER.md` atualizado no boot e mantém o prefixo estático 100% cacheável durante toda a chamada.

---

### Fluxo 5: Proatividade (Heartbeats, Self-Scheduling e Mid-run Steering)

Transforma o assistente de reativo em **Persistent Agent**, mantendo a voz ao vivo sempre com prioridade máxima sobre tarefas agendadas.

<p align="center">
  <img src="./docs/architecture/flows/5-proactive-scheduling.png" alt="Fluxo 5: Proatividade, Self-Scheduling e Steering" width="760">
</p>

1. Durante uma ligação ou chat, o usuário pede um acompanhamento futuro (ex.: *"verifica amanhã às 8h se o voo atrasou e me avisa no WhatsApp"*). O agente usa a tool `schedule_followup` para gravar em `schedules` herdando `thread_id` e `user_id`.
2. Além de agendamentos sob demanda, um **Heartbeat** leve roda em janela permitida (ex.: a cada 30 min entre `08:00` e `21:00`, respeitando *quiet hours*), lendo um checklist curto (`HEARTBEAT.md`) e ficando em silêncio se nada exigir atenção.
3. O loop de agendamento do `agent-worker` converte `schedules` vencidos em `jobs` de prioridade baixa (`priority = 20`), respeitando *spend caps* horários do `tool-gateway`.
4. Se o agente encontrar algo relevante, envia um resumo proativo no **chat de texto do WhatsApp** (nunca inicia ligação paga sem necessidade; o usuário pode ligar de volta com tarifa `$0` na Meta).
5. **Mid-run Steering:** se o usuário enviar uma mensagem no chat enquanto um job daquela thread está em `RUNNING`, o `gateway-api` grava o complemento na coluna `steering_messages` do job ativo; na próxima iteração do loop do `agent-worker`, o modelo incorpora a correção sem reiniciar o trabalho do zero.

---

## 4. Schema Postgres (Estado Durável e Fila de Prioridades)

Um único PostgreSQL 16 substitui Redis, Celery, Temporal e bancos separados na Fase 1, garantindo transações ACID entre eventos de conversa, fila de jobs e aprovações HITL.

```sql
-- 1. Thread Unificada (Voz + Texto + Proatividade compartilham o mesmo estado)
CREATE TABLE threads (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_phone      TEXT NOT NULL UNIQUE,
    status          TEXT NOT NULL DEFAULT 'active', -- active | paused | killed
    last_dream_seq  BIGINT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Event Log Unificado (verdade cronológica de voz truncada, texto, tools e HITL)
CREATE TABLE events (
    seq             BIGSERIAL PRIMARY KEY,
    thread_id       UUID NOT NULL REFERENCES threads(id),
    channel         TEXT NOT NULL, -- 'whatsapp_voice' | 'whatsapp_text' | 'system'
    role            TEXT NOT NULL, -- 'user' | 'assistant' | 'tool' | 'hitl'
    content         TEXT NOT NULL,
    was_interrupted BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE se cortado por barge-in
    playout_ms      INTEGER,                        -- ponto real ouvido pelo usuário
    meta            JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_events_thread_seq ON events(thread_id, seq);

-- 3. Fila Durável com Prioridades, Cancelamento e Mid-run Steering
CREATE TABLE jobs (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thread_id         UUID NOT NULL REFERENCES threads(id),
    kind              TEXT NOT NULL, -- 'voice_tool' | 'chat_turn' | 'schedule' | 'heartbeat' | 'dreaming'
    priority          SMALLINT NOT NULL DEFAULT 50, -- 100=voz ativa, 80=chat, 40=hitl_resume, 20=schedule, 10=dreaming
    status            TEXT NOT NULL DEFAULT 'queued', -- queued | running | waiting_approval | done | failed | cancelled
    payload           JSONB NOT NULL,
    checkpoint        JSONB NOT NULL DEFAULT '{}'::jsonb, -- estado durável entre etapas/retries
    steering_messages JSONB NOT NULL DEFAULT '[]'::jsonb, -- mensagens recebidas mid-run
    cancel_requested  BOOLEAN NOT NULL DEFAULT FALSE,
    attempts          SMALLINT NOT NULL DEFAULT 0,
    max_attempts      SMALLINT NOT NULL DEFAULT 3,
    run_after         TIMESTAMPTZ NOT NULL DEFAULT now(),
    locked_by         TEXT,
    locked_at         TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_jobs_dequeue ON jobs(status, priority DESC, run_after ASC)
    WHERE status = 'queued';

-- 4. Aprovações Human-in-the-Loop (estaciona o job com 0% de CPU ativa)
CREATE TABLE hitl_approvals (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id          UUID NOT NULL REFERENCES jobs(id),
    thread_id       UUID NOT NULL REFERENCES threads(id),
    tool_name       TEXT NOT NULL,
    arguments_json  JSONB NOT NULL,
    arguments_hash  TEXT NOT NULL, -- impede alteração dos parâmetros após aprovação
    wa_message_id   TEXT,
    status          TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected | expired
    expires_at      TIMESTAMPTZ NOT NULL,
    decided_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Agendamentos (Crons fixos + Self-Scheduling criado pelo próprio agente)
CREATE TABLE schedules (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thread_id       UUID NOT NULL REFERENCES threads(id),
    source          TEXT NOT NULL, -- 'system_cron' | 'agent_self' | 'heartbeat'
    cron_expr       TEXT,          -- NULL para one-shot
    next_run_at     TIMESTAMPTZ NOT NULL,
    instruction     TEXT NOT NULL,
    enabled         BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_schedules_due ON schedules(next_run_at) WHERE enabled = TRUE;

-- 6. Trilha de Auditoria e Spend Caps por Hora
CREATE TABLE audit_log (
    id              BIGSERIAL PRIMARY KEY,
    thread_id       UUID REFERENCES threads(id),
    job_id          UUID REFERENCES jobs(id),
    actor           TEXT NOT NULL, -- 'voice_worker' | 'agent_worker' | 'user_hitl' | 'kill_switch'
    action          TEXT NOT NULL,
    policy_result   TEXT NOT NULL, -- 'allowed' | 'blocked_rule_of_two' | 'blocked_budget' | 'paused_hitl'
    cost_usd        NUMERIC(10, 6) NOT NULL DEFAULT 0,
    details         JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_hour_cost ON audit_log(created_at DESC);
```

---

## 5. Estrutura do Monorepo Python e Topologia Docker Compose

```text
whatsapp-voice-assistant/
├── pyproject.toml                  # Gerenciado com uv (Python 3.12+)
├── docker-compose.yml              # Stack completa em uma única VPS
├── .env.example                    # Chaves nunca commitadas; injetadas no tool-gateway
├── migrations/                     # SQL versionado (001_init.sql, ...)
├── memory-vault/                   # Volume persistente com repositório Git próprio
│   ├── ONE_PAGER.md                # Resumo <= 1.200 tokens carregado no boot do Plano 1
│   ├── USER.md                     # Preferências estáveis, fuso, quiet hours
│   ├── TASKS.md                    # Quadro de tarefas vivas
│   ├── HEARTBEAT.md                # Checklist curto para check-ins proativos
│   ├── skills/                     # Progressive disclosure (lidas sob demanda pelo Plano 2)
│   │   ├── calendar.md
│   │   ├── research.md
│   │   └── tasks.md
│   └── daily/                      # Logs compactados por dia (YYYY-MM-DD.md)
├── packages/
│   └── shared/                     # Contratos compartilhados (Pydantic, Postgres repo, eventos)
│       ├── db.py
│       ├── events.py
│       ├── memory_fs.py            # Leitura segura + git commit + grep JIT
│       └── telemetry.py            # OpenTelemetry / traces estruturados
└── services/
    ├── gateway_api/                # FastAPI: webhooks Meta, HMAC rawBody, SDP bridge, HITL, Kill Switch
    │   ├── main.py
    │   ├── meta_security.py        # X-Hub-Signature-256 + timingSafeEqual + allowlist
    │   ├── whatsapp_voice.py       # SDP Offer/Answer + LiveKit room/SIP/WebRTC bridge
    │   └── whatsapp_chat.py        # Mensagens de texto + cartões interativos HITL
    ├── voice_worker/               # Plano 1: LiveKit Agents SDK
    │   ├── worker.py               # Entry point LiveKit
    │   ├── pipeline_adapter.py     # Interface plugável: CascadeAdapter (padrão) vs S2SAdapter
    │   ├── turn_control.py         # Silero VAD + EOU semântico + filtro backchannel + barge-in
    │   ├── fillers.py              # ctx.with_filler + BackgroundAudioPlayer
    │   └── tools_bridge.py         # Despacha jobs no Postgres sem bloquear o microfone
    ├── agent_worker/               # Plano 2: Persistent Agent Runtime
    │   ├── loop.py                 # Consumer SKIP LOCKED com priority queue + mid-run steering
    │   ├── harness.py              # Progressive disclosure + offloading + subagentes
    │   ├── scheduler.py            # Crons fixos + self-scheduling + heartbeats
    │   └── dreaming.py             # Compactação pós-chamada e noturna (03:00) + git commit
    └── tool_gateway/               # Governança determinística fora do prompt
        ├── policy.py               # GREEN / YELLOW / RED_HITL + Regra dos Dois
        ├── secrets_proxy.py        # Injeta OAuth/API keys na saída; nunca expõe ao LLM
        ├── budget_guard.py         # Spend caps por hora + circuit breaker + Kill Switch
        └── connectors/             # calendar.py, web_search.py, gmail_readonly.py, tasks.py
```

### Containers no `docker-compose.yml` (VPS única recomendada: 4 vCPU, 8 GB RAM, SSD NVMe)
1. **`caddy`** (reverse proxy automático com TLS/HTTPS na porta `443`, obrigatório para webhooks da Meta).
2. **`gateway-api`** (FastAPI, porta interna `8000`).
3. **`voice-worker`** (LiveKit Agent Worker conectado ao `livekit-server` e ao `postgres`).
4. **`agent-worker`** (Persistent Runtime + Scheduler + Dreaming conectado ao `postgres` e montando `memory-vault/`).
5. **`livekit-server`** + **`coturn`** (mídia WebRTC/Opus + STUN/TURN nas portas UDP configuradas; alternativa drop-in: apontar `LIVEKIT_URL` para LiveKit Cloud e desligar estes dois containers se quiser zero operação de rede UDP/NAT).
6. **`postgres`** (PostgreSQL 16 com backup diário automatizado).

---

## 6. Orçamento de Latência (Plano 1) e Unit Economics (MVP)

### Orçamento de Latência no Hot Path (Meta: `< 800 ms`, P50 alvo `~625 ms`)

| Fatia | Alvo P50 | Regra de implementação no blueprint |
| :--- | :---: | :--- |
| 1. Rede + WebRTC/Opus | `50 ms` | VPS na região mais próxima do usuário (ex.: São Paulo / `sa-east-1` ou US-East se provedores de IA estiverem lá; medir RTT real antes de fixar região). |
| 2. Silero VAD + EOU semântico | `180 ms` | `min_endpointing_delay` dinâmico (`0,5s a 3,0s`), evitando cortes prematuros e pausas eternas. |
| 3. Finalização do STT (Deepgram Nova-3) | `40 ms` | Streaming WebSocket contínuo durante a fala. |
| 4. Contexto + Prompt Caching | `25 ms` | Prefixo estático (`system prompt` + schemas + `ONE_PAGER.md`) **sem relógio/timestamp no topo** para nunca invalidar o KV Cache. |
| 5. LLM TTFT (com Preemptive Gen) | `190 ms` | Modelo rápido em streaming com geração preemptiva; **nunca** executar tools com efeito colateral de forma especulativa. |
| 6. TTS Streaming TTFB (Cartesia / ElevenLabs) | `85 ms` | Síntese incremental por cláusula via WebSocket. |
| 7. Jitter Buffer + Playout | `55 ms` | Entrega direta no stream Opus do WhatsApp. |
| **Total no Hot Path** | **`~625 ms`** | **Margem de `~175 ms` para picos de P95 abaixo de `800 ms`.** |

### Estimativa de Custo Mensal (Uso Pessoal: ~20 min de voz/dia = `600 min/mês`)

| Item | Estimativa mensal (USD) | Observação |
| :--- | :---: | :--- |
| **WhatsApp Calling API (User-Initiated)** | `$0` | Você liga para o assistente; janela gratuita na Meta. |
| **Pipeline Cascata em Streaming** (Deepgram + LLM rápido com cache + Cartesia/ElevenLabs) | `$24 a $45` | `~$0,04 a $0,075 / min` com Prompt Caching ativo e `max_call_duration = 15 min`. |
| **Plano 2 (Subagentes + Dreaming noturno + Heartbeats)** | `$5 a $12` | Uso moderado em texto/resumos com modelo de raciocínio sob demanda. |
| **VPS única (4 vCPU / 8 GB RAM)** | `$12 a $24` | Hetzner / DigitalOcean / equivalente com Docker Compose + Postgres. |
| **Total estimado no MVP** | **`~$41 a $81 / mês`** | Protegido por **spend cap por hora** (`budget_guard.py`) e **max_call_duration**. |

---

## 7. Segurança, Governança e Observabilidade

### Camadas de Defesa (todas aplicadas em código fora do LLM)
1. **Perímetro de entrada:** `X-Hub-Signature-256` validado sobre `rawBody` com `hmac.compare_digest` antes do JSON parse + allowlist estrita do número do dono.
2. **Quebra da Trinca Letal (Regra dos Dois):** o worker que lê conteúdo externo não confiável (páginas web, e-mails recebidos) **não possui** credenciais de escrita externa nem acesso irrestrito a dados sensíveis privados.
3. **Isolamento de segredos:** tokens OAuth (Google) e chaves de API residem apenas no `tool-gateway` (`secrets_proxy.py`); prompts, contexto e qualquer código auxiliar nunca recebem credenciais cruas.
4. **HITL fora de banda:** toda ação `RED_HITL` pausa em `WAITING_APPROVAL` com `arguments_hash` travado e só executa após clique assinado no WhatsApp.
5. **Kill Switch global + Spend Caps:** um endpoint administrativo (ou comando `/kill` vindo do WhatsApp do dono) muda `threads.status = 'killed'`, cancela todos os jobs `queued`/`running`, desabilita `schedules` e bloqueia imediatamente o `tool-gateway`.

### Observabilidade e Evals (evitando regressão silenciosa da memória)
- **Traces ponta a ponta:** cada turno de voz, subagente, agendamento e aprovação HITL compartilha `trace_id` e `thread_id`, permitindo visualizar a trajetória completa (*Trajectory View*) e métricas de latência por fatia (`vad_ms`, `stt_ms`, `llm_ttft_ms`, `tts_ttfb_ms`, `barge_in_flush_ms`).
- **Offline evals:** qualquer falha real (ex.: corte prematuro de turno, ferramenta chamada de forma errada, contradição no `Dreaming`) vira caso fixo em um conjunto de testes de regressão antes de alterar prompts ou skills.
- **Online evals e alertas:** monitoramento diário de P50/P95 de latência, taxa de falsos barge-ins, taxa de acerto do Prompt Cache (`> 80%`) e gasto por hora.

---

## 8. Roadmap de Construção em 4 Fases

Cada fase entrega um sistema utilizável e só avança quando o critério de "Pronto" é medido na prática.

| Fase | Foco | O que construir | Critério objetivo de "Pronto" (DoD) |
| :--- | :--- | :--- | :--- |
| **Fase 1: Núcleo de Voz no WhatsApp** | Plano 1 ponta a ponta | `gateway-api` (HMAC `rawBody` + allowlist + SDP bridge), `livekit-server` + `coturn`, `voice-worker` com `CascadeAdapter`, Silero VAD + EOU + Barge-in, `postgres` (`threads`, `events`). | Você liga no WhatsApp, conversa naturalmente com P50 `< 800 ms`, interrompe no meio da fala (`flush < 150 ms`), o histórico salva apenas o trecho ouvido e a ligação sobrevive sem cair nos 20 s iniciais. |
| **Fase 2: Thread Unificada + Memória + Async Tools** | Plano 2 + Memória | `agent-worker` (fila `SKIP LOCKED` com prioridade), `memory-vault` (`ONE_PAGER.md`, `TASKS.md` + Git), fillers (`ctx.with_filler`), 2 tools de leitura (Agenda + Pesquisa Web isolada), webhook de WhatsApp texto na mesma thread e compactação pós-chamada. | Você pede pesquisa/agenda na voz sem silêncio morto; recebe links/resumo no chat do WhatsApp; na ligação seguinte o assistente lembra o contexto via `ONE_PAGER.md` com cache hit `> 80%`. |
| **Fase 3: Governança, HITL e Escrita Segura** | Segurança real | `tool-gateway` completo (`GREEN/YELLOW/RED_HITL`, Regra dos Dois, `secrets_proxy`, `budget_guard` por hora, `Kill Switch`), `hitl_approvals` + cartões interativos `[Confirmar]/[Cancelar]` no WhatsApp, `audit_log` e teste de Prompt Injection indireto. | Ação irreversível pausa com 0% CPU, só executa após clique no WhatsApp com `arguments_hash` íntegro; teste de e-mail malicioso não consegue acionar escrita externa; `/kill` interrompe tudo na hora. |
| **Fase 4: Persistent Agent Completo + Plug-in S2S** | Proatividade e evolução | `scheduler` (`self-scheduling` + `HEARTBEAT.md` com *quiet hours*), **Dreaming** noturno (`03:00`) com commit Git, **Mid-run Steering** no chat, suíte de offline evals e implementação do `S2SAdapter` (OpenAI Realtime Mini / Gemini Live) para benchmark A/B contra a Cascata. | Você pede na voz *"me avisa amanhã às 8h se X mudar"* e recebe o follow-up no WhatsApp; consegue trocar Cascata <-> S2S por variável de ambiente mantendo exatamente os mesmos testes e tools. |
