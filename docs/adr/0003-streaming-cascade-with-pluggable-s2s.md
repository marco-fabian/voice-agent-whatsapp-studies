# ADR-0003: Cascata em Streaming como Padrão com Interface Plugável para S2S Nativo

- **Status:** Aceito
- **Data:** 2026-12-23

## Contexto
Na Camada 2 e na Camada 6 comparamos as duas grandes arquiteturas de pipeline de voz:
- **Cascata em Streaming (`STT -> LLM -> TTS`):** custo previsível (`~$0,04 a $0,075/min`), tool calling confiável, transcrição auditável para o Event Log, `say()` determinístico para fillers e flexibilidade para trocar qualquer peça isoladamente.
- **Speech-to-Speech (S2S) nativo (`OpenAI Realtime` / `Gemini Live`):** máxima expressividade de prosódia e percepção de tom de voz, mas com risco maior de custo em sessões longas sem cache impecável (`$0,07` a `$0,30+/min` no flagship) e menor previsibilidade em falas exatas/determinísticas.

## Decisão
Adotar **Cascata em Streaming (`Deepgram Nova-3 -> LLM rápido com Prompt Caching -> Cartesia Sonic / ElevenLabs Flash`)** como implementação padrão do MVP (Fase 1), encapsulada atrás de uma interface interna `VoicePipelineAdapter` no `voice-worker`.

Na Fase 4, implementar um `S2SAdapter` (ex.: `gpt-realtime-mini` ou `Gemini Live`) atrás da mesma interface para rodar benchmarks A/B reais (latência, naturalidade, custo/min e precisão de tools) sem reescrever o `gateway-api`, a memória, o Event Log ou o `tool-gateway`.

## Alternativas Consideradas
- **S2S nativo desde o dia 1:** reduz o número de provedores iniciais, mas dificulta depuração fina de transcrição/truncamento no barge-in, trava o projeto em um único fornecedor de áudio+raciocínio e aumenta o risco de surpresa na fatura durante os primeiros testes.
- **Cascata fixa sem abstração:** mais rápida de prototipar, mas gera acoplamento direto aos eventos de um único provedor e dificulta testar a evolução rápida dos modelos S2S em 2026/2027.

## Consequências e Trade-offs
- **Prós:** custo baixo e controlável desde o primeiro dia, controle fino sobre `Prompt Caching` (prefixo estático sem timestamp no topo), `ctx.with_filler` determinístico e transcrição exata para a Thread Unificada.
- **Contras:** requer gerenciar 3 chaves/WebSockets (STT, LLM, TTS) e calibrar cuidadosamente o *Preemptive Generation* para manter o P50 abaixo de `650 ms`.
