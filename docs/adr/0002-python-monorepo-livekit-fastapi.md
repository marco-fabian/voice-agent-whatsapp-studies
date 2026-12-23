# ADR-0002: Monorepo Python Unificado (LiveKit Agents + FastAPI)

- **Status:** Aceito
- **Data:** 2026-12-23

## Contexto
Precisamos construir e manter, como um projeto enxuto de uso pessoal, quatro blocos: API de webhooks/sinalização da Meta, worker de voz em tempo real (VAD, EOU, Barge-in, fillers), runtime persistente de subagentes/schedulers e gateway determinístico de ferramentas. Dividir a stack entre duas linguagens logo no MVP dobraria o boilerplate de modelos, migrações, contratos de evento e deploy.

## Decisão
Padronizar o backend inteiro em um **monorepo Python 3.12+** (gerenciado com `uv`), usando:
- **LiveKit Agents SDK (Python)** no `voice-worker` (Plano 1).
- **FastAPI + Uvicorn** no `gateway-api` (webhooks Meta, HMAC sobre `rawBody`, sinalização SDP/LiveKit e callbacks HITL).
- **Python `asyncio` + `psycopg` (Postgres)** compartilhados via pacote interno `packages/shared/` entre `gateway-api`, `voice-worker`, `agent-worker` e `tool-gateway`.

## Alternativas Consideradas
- **TypeScript / Node.js unificado:** ótimo para webhooks e integrações web, porém o ecossistema de voz em tempo real (Silero VAD, Turn Detector semântico, plugins de STT/TTS e exemplos de produção do LiveKit Agents) nasce e amadurece primeiro em Python.
- **Híbrido (Python no Plano 1 + Node/TS no Plano 2):** válido em times maiores, mas adiciona duplicação de schemas Pydantic/Zod e dois runtimes na VPS do MVP sem ganho proporcional agora.

## Consequências e Trade-offs
- **Prós:** um único conjunto de schemas Pydantic, bibliotecas de IA e voz de primeira classe, depuração unificada e menor consumo de memória em uma VPS única.
- **Contras:** exige disciplina com `asyncio` (nunca rodar I/O bloqueante ou chamadas síncronas no event loop do `voice-worker` ou do `gateway-api`).
