# Camada 4: Latencia e Tool Calling sem Silencio Morto

> **Resumo em uma frase:** para manter a voz abaixo de 800 ms, voce espreme cada fatia com prompt caching e geracao preemptiva, e nunca deixa uma tool lenta prender o microfone.

Nas camadas anteriores montamos o cano do WhatsApp (Camada 1), aceleramos o pipeline em streaming (Camada 2) e dominamos o controle de turno e barge-in (Camada 3). Agora chegamos ao desafio mais fino da engenharia de tempo real: **como caber no orcamento de `< 800 ms` milissegundo por milissegundo e executar tools externas de 4 a 20 segundos sem criar silencio morto?**

- **Versao visual interativa (HTML):** [lesson.html](./lesson.html)
- **Video animado narrado (teatro HTML):** [video.html](./video.html) | [video.mp4](./video.mp4)

---

## Mapa do Orcamento de `< 800 ms` e Execucao Assincrona

```mermaid
flowchart LR
  U["Fim da fala (0 ms)"] --> N["Rede + VAD/EOU + STT (~270 ms)"]
  N -->|"Overlapping: Preemptive Gen"| L["Prompt Cache + LLM TTFT (~215 ms)"]
  L --> T["TTS TTFB + Jitter Buffer (~140 ms)"]
  T -->|"~625 ms (1o som!)"| F["Filler / Confirmacao via say()"]
  L -.->|"Despacho nao-bloqueante + AbortSignal"| W["Subagente / API Banco (4,2 s)"]
  W -.->|"ctx.update() / Evento pronto"| L
```

---

## 1. O Cenario Real

Voce liga para o seu assistente pessoal no WhatsApp e faz um pedido real que depende de uma API externa lenta:

> "Confirma se o boleto da internet de 149 reais ja foi pago e ve se caiu o Pix do Joao!"

Mesmo com cascata em streaming e Turn Detector configurados, duas armadilhas fazem a chamada voltar a parecer travada: o **acumulo de pequenas latencias no Hot Path** e o **bloqueio sincrono durante o *tool calling***.

---

## 2. O Que Quebra Sem Engenharia de Orcamento e Async Tools

Veja o que acontece na pratica quando voce roda o *function calling* padrao sem otimizacoes de latencia:

| Etapa (Sem Otimizacao) | O que trava o relogio | Tempo gasto |
| :--- | :--- | :---: |
| **1. Sem sobreposicao (EOU -> LLM)** | Espera o detector de turno confirmar 100% antes de sequer abrir chamada ao LLM | `+350 ms` |
| **2. Sem Prompt Caching** | Reprocessa `4.000` tokens de instrucoes e historico do zero a cada turno (ou invalida o cache com timestamp no topo) | `+550 ms` |
| **3. Rede + STT + TTS + Jitter** | Saltos entre provedores em regioes diferentes + buffer de reproducao | `+300 ms` |
| **4. Tool Call bloqueante (Banco)** | Loop de voz congela aguardando a API bancaria retornar (`4.200 ms`) + 2o round-trip do LLM (`+500 ms`) | `+4.700 ms` |
| **Resultado no ouvido** | **1,2 s** ate num turno simples, e **`5,9 segundos` de silencio morto** na consulta do boleto e Pix | **`5.900 ms`** |

---

## 3. Por Que Quebra: Latencia Real vs. Latencia Percebida

### 3.1. A lei das 7 fatias (orcamento `< 800 ms` P50)
Para entregar o primeiro som consistentemente abaixo de `800 ms` (deixando folga para picos de P95), cada fatia do caminho critico precisa ter teto rigido:

| Fatia do Hot Path | Alocacao alvo (P50) | Como atingir na pratica |
| :--- | :---: | :--- |
| **1. Rede e Transporte (Edge)** | `50 ms` | WebRTC/Opus proximo ao usuario e servidores co-localizados |
| **2. VAD + Turn Detection (EOU)** | `180 ms` | Silero VAD + endpointing em streaming |
| **3. Finalizacao do STT** | `40 ms` | Transcricao incremental (ja processada enquanto voce fala) |
| **4. Contexto + Prompt Caching** | `25 ms` | Prefixo estatico no KV Cache (zero reprocessamento de 4k tokens) |
| **5. LLM TTFT (com Preemptive)** | `190 ms` | Modelo rapido + **Geracao Preemptiva** sobreposta ao fim de turno |
| **6. TTS Streaming (TTFB)** | `85 ms` | WebSocket por clausula (Cartesia Sonic / ElevenLabs Flash) |
| **7. Jitter Buffer e Playout** | `55 ms` | Entrega final e inicio de reproducao no celular |
| **Total no Hot Path** | **`~625 ms`** | **Dentro dos `< 800 ms` com margem de seguranca para P95** |

### 3.2. Voce nao controla o relogio da API do banco
Mesmo que seu LLM chegue a `100 ms`, a API externa do banco ou do Gmail ainda vai levar `2 a 15 segundos`. Por isso, em Voice AI existem **dois trabalhos distintos**:
- **Reduzir a latencia real** do Hot Path (`Prompt Caching` + `Preemptive Generation`).
- **Eliminar a latencia percebida (silencio morto)** durante tools lentas (`Fillers` + `Background Audio` + `Async Tool Calling` com subagentes).

---

## 4. As Quatro Tecnicas de Producao

### 4.1. Prompt Caching (e a armadilha do cache invalidado)
Provedores modernos mantem o **KV Cache** do prefixo do prompt (system prompt, definicoes de tools, perfil do usuario). Em vez de recalcular atencao sobre `4.000` tokens a cada turno, o TTFT cai drasticamente e o custo cai junto.
- **Armadilha classica:** colocar `Hora atual: 17:43:12` ou um UUID dinamico na **primeira linha** do system prompt muda o prefixo a cada turno e **destroi 100% do Prompt Caching**. Sempre mantenha tudo que e estatico no topo e dados variaveis apenas no final!

### 4.2. Geracao Preemptiva (*Preemptive Generation*)
Em vez de ficar parado esperando o EOU bater `100%` de certeza, o framework (`TurnHandlingOptions.preemptive_generation` no LiveKit Agents) ja dispara o LLM sobre a transcricao parcial assim que o usuario pausa.
- **Se voce terminou a frase:** os primeiros tokens ja estao prontos quando o turno fecha, economizando **`150 a 250 ms`** de latencia percebida!
- **Se voce continuou falando:** o rascunho especulativo e descartado instantaneamente.
- **Custo/trade-off:** pequeno aumento no consumo de tokens de entrada em falsas pausas e cuidado para nunca disparar uma **tool com efeito colateral** (como fazer um Pix!) de forma especulativa antes da confirmacao final do turno.

### 4.3. Fillers Contextuais e Audio de Fundo (`ctx.with_filler` e `BackgroundAudioPlayer`)
Quando uma tool leva `1 a 4 segundos`, o silêncio absoluto faz o usuario achar que a ligacao caiu.
- **`ctx.with_filler("...")` (Python) / `ctx.filler("...")` (Node):** fala uma confirmacao natural imediata via `session.say()` **pulando o LLM** (*"Deixa eu checar seu extrato aqui..."*) enquanto a consulta roda em paralelo.
- **`BackgroundAudioPlayer`:** publica uma faixa discreta de som ambiente ou de "pensamento" (ex.: teclado suave) enquanto o agente processa, mantendo a linha viva.
- **`ctx.update("...")`:** injeta atualizacoes de progresso no contexto sem travar a conversa.

### 4.4. Delegacao Assincrona para Subagentes + *Abort Signals*
Para tarefas longas (`4 a 30+ s`) ou multiplas consultas (boleto de 149 reais + Pix do Joao em paralelo):
1. O Hot Path responde em `~625 ms` e despacha o subagente de forma nao-bloqueante.
2. O usuario pode continuar conversando normalmente ou fazer outra pergunta enquanto a busca roda.
3. Todo worker recebe um **sinal de cancelamento (`AbortSignal` / `asyncio.CancelledError`)**: se o usuario disser *"deixa quieto"* ou desligar a chamada, o trabalho em andamento e cancelado limpo, sem desperdiçar API nem falar resultado orfao depois.

---

## 5. Repetindo o Pedido do Boleto e Pix do Jeito Certo

```mermaid
sequenceDiagram
  participant U as Voce (WhatsApp)
  participant H as Hot Path (~625 ms)
  participant B as Subagente Async (Banco)

  U->>H: "Ve o boleto de 149 e o Pix do Joao"
  Note over H: Prompt Cache + Preemptive Gen ja aquecidos
  H--)B: Dispara consulta_extrato(boleto=149, pix="Joao") + AbortSignal
  H->>U: (625 ms) Filler via say(): "To olhando seu extrato aqui..."
  Note over U,H: Linha viva (BackgroundAudio suave / pode conversar)
  B-->>H: ctx.update() + resultado pronto (4,2 s)
  H->>U: Voz: "Boleto de 149 pago! O Pix do Joao ainda nao caiu."
```

```python
# Exemplo real em LiveKit Agents: async tool com filler e atualizacao progressiva
from livekit.agents import Agent, RunContext, function_tool
import asyncio

class PersonalAssistant(Agent):
    @function_tool()
    async def consultar_extrato(self, ctx: RunContext, valor_boleto: float, remetente_pix: str) -> str:
        """Consulta status de boleto e Pix sem criar silencio morto."""
        async with ctx.with_filler("Deixa eu abrir seu extrato aqui, um segundo."):
            boleto_ok, pix_ok = await asyncio.gather(
                buscar_boleto(valor_boleto),
                buscar_pix(remetente_pix),
            )
        await ctx.update("Consulta bancaria concluida com sucesso.")
        return f"Boleto R$ {valor_boleto}: {boleto_ok}. Pix de {remetente_pix}: {pix_ok}."
```

| Tecnica | Qual fatia de latencia ou falha ela remove |
| :--- | :--- |
| **1. Prompt Caching (prefixo estatico)** | Remove `+300 a 550 ms` de reprocessamento de instrucoes/tools a cada turno e reduz custo de input. |
| **2. Geracao Preemptiva (especulativa)** | Remove `+150 a 250 ms` sobrepondo o TTFT do LLM com a espera final do End-of-Utterance. |
| **3. Fillers (`ctx.with_filler`) + `BackgroundAudioPlayer`** | Remove o silencio morto psicologico durante APIs de `1 a 4 s` sem precisar de outro round-trip do LLM. |
| **4. Async Tools + Subagentes + `AbortSignal`** | Remove bloqueio do loop de voz em tarefas de `4 a 30+ s` e evita tarefas zumbis se o usuario cancelar ou desligar. |

---

## Glossario de Termos

- **Orcamento de Latencia (`< 800 ms`):** distribuicao explicita de milissegundos por fatia (Rede, VAD/EOU, STT, Cache, LLM TTFT, TTS TTFB, Jitter Buffer) para manter a conversa natural no P50 e P95.
- **Prompt Caching (KV Cache):** reaproveitamento dos estados computados do prefixo estatico do prompt entre turnos. *Evite colocar relogio/timestamp dinamico no inicio do system prompt.*
- **Geracao Preemptiva (*Preemptive Generation*):** iniciar a geracao do LLM antes de o EOU confirmar 100% o fim do turno, descartando o rascunho se o usuario continuar falando. *Nunca execute tools com efeito colateral especulativamente.*
- **Filler Contextual (`ctx.with_filler`):** frase curta falada direto pelo TTS (`say()`) enquanto uma tool executa, mascarando latencia percebida sem travar a linha.
- **`BackgroundAudioPlayer`:** faixa paralela de audio ambiente ou som de "pensamento" (ex.: teclado discreto) durante chamadas lentas.
- **`AbortSignal` / Cancelamento:** propagacao de cancelamento para workers assincronos quando o usuario muda de ideia, interrompe ou encerra a chamada.

---

## Check de Fixacao (Aplique o Conceito)

### Pergunta 1
Um engenheiro colocou `Agora sao 17:43:18 de 22/12/2026` na primeira linha do system prompt de 4.000 tokens. Mesmo ativando Prompt Caching no provedor, o TTFT continuou em `650 ms` em todo turno. Por que?

<details>
<summary>Ver resposta</summary>

Porque o **Prompt Caching exige prefixo identico** byte a byte. Um relogio que muda a cada segundo na primeira linha **invalida o KV Cache em 100% dos turnos**. A correcao e mover qualquer dado dinamico (hora atual, estado da chamada) para o final do prompt, mantendo o prefixo estatico no topo.

</details>

### Pergunta 2
Por que voce pode rodar **geracao preemptiva** para responder perguntas em texto/voz, mas **nunca** deve permitir que uma geracao especulativa execute `transferir_pix(450)` antes do fim de turno confirmado?

<details>
<summary>Ver resposta</summary>

Porque a geracao preemptiva e **especulativa** e pode ser descartada se o usuario continuar falando (ex.: *"Transfere 450 pro Pedro... quer dizer, nao, cancela!"*). Rascunhos de texto podem ser jogados fora sem dano, mas **tools com efeito colateral** nao podem ser desfeitas se dispararem antes da confirmacao real do turno.

</details>

### Pergunta 3
A API de consulta de pedidos leva `5 segundos` fixos. O time adicionou `ctx.with_filler("Estou verificando seu pedido...")`, mas esqueceu de passar `AbortSignal` para a tarefa assincrona. Qual bug aparece em producao?

<details>
<summary>Ver resposta</summary>

Se o usuario interromper dizendo *"Esquece, ja achei aqui"* ou desligar a ligacao, a tarefa continua rodando em background consumindo cota da API e, pior, quando terminar 5 segundos depois pode injetar um **resultado orfao/atrasado** numa conversa que ja mudou de assunto.

</details>

---

## Fontes Primarias

1. **LiveKit Agents Documentation - Tools, Fillers (`ctx.with_filler`), Preemptive Generation e `BackgroundAudioPlayer` (proxima leitura recomendada):** padroes oficiais para eliminar silencio morto e medir `EOU + TTFT + TTFB`. https://docs.livekit.io/agents/
2. **Anthropic & OpenAI Prompt Caching Docs:** como estruturar prefixos estaticos para maximizar acertos de KV Cache em sessoes multi-turno de voz. https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching
3. **OpenTelemetry Voice AI Latency Spans (LiveKit Metrics):** observabilidade por fatia do orcamento de 800 ms (P50 vs. P95). https://docs.livekit.io/agents/ops/metrics/
