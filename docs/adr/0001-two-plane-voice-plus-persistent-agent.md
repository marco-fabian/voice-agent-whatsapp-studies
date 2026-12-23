# ADR-0001: Separação em Dois Planos (Hot Path de Voz + Persistent Agent Assíncrono)

- **Status:** Aceito
- **Data:** 2026-12-23

## Contexto
Um assistente pessoal por voz no WhatsApp enfrenta dois requisitos opostos ao mesmo tempo:
1. **Conversa natural em tempo real:** exige resposta abaixo de `800 ms`, corte imediato em interrupções (*Barge-in* `< 150 ms`) e proteção contra o timeout de `20 s` sem mídia da Meta.
2. **Trabalho autônomo útil:** exige chamadas a APIs lentas (`2 a 20+ s`), pesquisa web, aprovações humanas que podem levar horas, compactação de memória e follow-ups agendados (*Persistent Agent*).

Colocar tudo no mesmo loop síncrono cria silêncios mortos de vários segundos, invalida o Prompt Cache com contexto inchado e trava a ligação sempre que uma ferramenta externa oscila.

## Decisão
Adotar uma **Arquitetura em Dois Planos** desacoplados por estado compartilhado no Postgres e eventos:
- **Plano 1 (Hot Path de Voz - `voice-worker`):** mantém apenas o prefixo estático + `ONE_PAGER.md` enxuto (`<= 1.200 tokens`) + janela curta da conversa ativa. Nunca aguarda APIs lentas de forma bloqueante; usa fillers determinísticos (`ctx.with_filler`) e despacha tarefas longas para o Plano 2 com `AbortSignal`.
- **Plano 2 (Persistent Agent - `agent-worker`):** executa subagentes assíncronos, fila com prioridades, execução durável (esperas HITL sem compute), *mid-run steering*, *heartbeats*, *self-scheduling* e *Dreaming* noturno.

## Alternativas Consideradas
- **Agente monolítico único síncrono:** mais simples na semana 1, mas inviável em produção para voz (latência acima de `2 a 6 s` durante tools e risco de queda de chamada).
- **Usar apenas plataforma gerenciada de Persistent Agents (ex.: LangSmith Managed Agents) para tudo:** resolve bem o Plano 2, mas não resolve o cano WebRTC/Opus da Meta, VAD/EOU semântico nem Barge-in sub-150 ms do Plano 1.

## Consequências e Trade-offs
- **Prós:** latência P50 previsível (`~625 ms`), linha sempre responsiva mesmo com tarefas pesadas em andamento, e capacidade de entregar resultados longos no chat do WhatsApp após a ligação terminar.
- **Contras:** exige disciplinar a sincronização de estado (Thread Unificada via Event Log no Postgres) e tratar cancelamentos (`AbortSignal`) quando o usuário desiste de uma tarefa no meio da ligação.
