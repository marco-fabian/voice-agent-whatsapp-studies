# Camada 0: Arquitetura em Dois Planos para Voice Agents no WhatsApp

> **Resumo em uma frase:** voz responde em milissegundos, e o trabalho pesado roda fora do caminho.

Esta camada estabelece o modelo mental base de todo o projeto: por que você não pode acoplar um agente autônomo diretamente dentro do loop de áudio de uma ligação no WhatsApp, e como separar o sistema em **Plano de Tempo Real (Hot Path)** e **Plano Assíncrono (Execução e Memória)** resolve o conflito.

- **Versão visual interativa (HTML):** [lesson.html](./lesson.html)
- **Vídeo animado narrado (teatro HTML):** [video.html](./video.html) | [video.mp4](./video.mp4)

---

## Mapa Geral da Arquitetura

```mermaid
flowchart LR
  U["Usuário (WhatsApp)"] <-->|"Áudio VoIP"| M["Meta RTC (Business Leg: WebRTC/Opus ou SIP)"]
  M <-->|"Stream bidirecional"| P1["Plano 1: Voz / Hot Path (< 800 ms)"]
  C["Contexto Enxuto (Perfil + One-Pager + Tasks)"] -->|"Payload leve"| P1
  P1 -->|"Despacho async"| P2["Plano 2: Subagentes e Tools (2 a 30 s)"]
  P2 -->|"Evento pronto"| P1
  P2 -->|"Atualiza estado"| G["Memória (Markdown + Git)"]
  G -->|"Compactação out-of-band"| C
```

---

## 1. O Cenário Real

Imagine que você está saindo do trabalho e liga pelo WhatsApp para o seu assistente pessoal. Em quatro segundos de fala, você faz um pedido simples:

> "Vê se tenho quinta à tarde livre pro dentista e me lembra o endereço da clínica que recebi no e-mail mês passado."

No chat por texto, esperar 8 ou 10 segundos é normal: você bloqueia o celular e olha depois. Numa **ligação de voz**, você está com o telefone encostado no ouvido esperando reação imediata.

---

## 2. O Que Quebra na Arquitetura Ingênua (Loop Único)

A primeira versão que quase todo engenheiro monta ao sair de chatbots de texto para voz é um **único loop síncrono**: recebe o áudio, transcreve, envia todo o histórico acumulado para o LLM, executa todas as tools de forma bloqueante, gera o texto completo e só então sintetiza a voz (TTS).

Veja no cronômetro o que acontece com o pedido do dentista:

| Relógio | Evento no servidor (loop único) | Duração |
| :--- | :--- | :---: |
| `0.00 s` | Você termina de falar; VAD + Endpointing confirmam fim de turno | `+350 ms` |
| `0.35 s` | STT fecha a transcrição completa da frase | `+250 ms` |
| `0.60 s` | LLM processa histórico acumulado de 35k tokens e decide chamar 2 tools | `+1.800 ms` |
| `2.40 s` | **Você no telefone: "Alô? Caiu?"** (2,4 s de silêncio absoluto) | `silêncio` |
| `2.40 s` | Tool 1 consulta o Google Calendar (`list_events`) | `+2.100 ms` |
| `4.50 s` | Tool 2 pesquisa o Gmail (`search_messages("dentista")`) e lê 3 e-mails | `+3.400 ms` |
| `7.90 s` | LLM redige resposta final + TTS sintetiza o áudio completo | `+1.500 ms` |
| `9.40 s` | **Áudio finalmente chega**, atropelando seu segundo "Alô?!" | **`9.400 ms`** |

Mesmo que a resposta sobre a quinta-feira e o endereço esteja **100% correta**, a ligação fracassou.

---

## 3. Por Que Quebra: Dois Relógios Incompatíveis

O gargalo não é apenas "o LLM está lento". O problema é estrutural: você misturou dois mundos com leis físicas opostas no mesmo fio de execução.

### Relógio 1: Conversa humana em tempo real (benchmarks LiveKit)
- **Abaixo de `500 ms`:** parece conversar com outro humano.
- **Abaixo de `1.000 ms` (1 s):** ainda soa natural e fluido.
- **Acima de `2.000 ms` (2 s):** parece quebrado, mesmo quando o conteúdo está correto.

### Relógio 2: Agente autônomo com ferramentas e memória
- Consultar APIs externas (Calendar, Gmail, bancos, browser), ler histórico longo e fazer raciocínio em várias etapas leva naturalmente de **`2 s` a `30+ s`**.

### O detalhe crítico do WhatsApp (Meta Business Calling API)
Na **WhatsApp Business Calling API**, a chamada é dividida em duas pernas:
1. **WhatsApp Leg:** do aplicativo do usuário até a infraestrutura RTC da Meta.
2. **Business Leg:** da Meta até o seu servidor, usando **WebRTC (codec Opus)** com sinalização via Webhooks/Graph API (`SDP Offer` / `SDP Answer`) ou **SIP sobre TLS**.

Assim que seu backend aceita a chamada (`action: "accept"`), a infraestrutura da Meta espera fluxo contínuo de mídia (se o canal ficar sem tráfego de áudio, a chamada cai por timeout em cerca de 20 segundos). O transporte foi feito para streaming contínuo, não para ficar bloqueado esperando APIs lentas.

---

## 4. O Nome Técnico: Arquitetura em Dois Planos

Em sistemas de voz de produção (LiveKit Agents) e assistentes pessoais autônomos (como revelado na engenharia reversa do Instinct), o padrão central é a **Arquitetura em Dois Planos (*Two-Plane Voice Agent Architecture*)**:

- **Plano 1 (Hot Path / Plano de Tempo Real):** orçamento rígido abaixo de `800 ms`. Faz apenas duas coisas: **conversa em streaming** e **despacha trabalho**.
- **Plano 2 (Plano Assíncrono / Execução e Memória):** roda fora do caminho crítico da fala. Executa tools demoradas em subagentes paralelos, atualiza arquivos de memória e compacta históricos antigos.

---

## 5. Como Cada Peça Remove Uma Parte do Problema

Repetindo exatamente o mesmo pedido do dentista com os dois planos separados:

```mermaid
sequenceDiagram
  participant U as Usuário (WhatsApp)
  participant H as Plano 1: Hot Path (< 800 ms)
  participant S as Plano 2: Subagente (Async)
  participant T as Calendar + Gmail

  U->>H: "Vê quinta à tarde e o endereço no e-mail"
  H--)S: Despacha busca (Calendar + Gmail em paralelo)
  H->>U: (620 ms) "Tô checando quinta e seu e-mail..."
  par Execução paralela sem travar a voz
    S->>T: list_events(quinta)
    S->>T: search_messages("dentista")
  end
  T-->>S: Quinta 15h livre + Rua X, 123 (~3,4 s)
  S-->>H: Evento: tarefa concluída
  H->>U: Voz: "Quinta às 15h tá livre, mandei o endereço no chat."
  S->>U: Mensagem de texto no WhatsApp com endereço copiável
```

| Peça arquitetural | Qual problema específico ela remove |
| :--- | :--- |
| **1. Ponte de Mídia WhatsApp (WebRTC/Opus ou SIP)** | Remove a limitação de áudio estreito (8 kHz) da telefonia legada e mantém stream bidirecional pronto para interrupções. |
| **2. Pipeline em Streaming no Hot Path (Cascata ou S2S)** | Remove a espera pela frase inteira: tokens fluem direto do LLM para o TTS (ou via Speech-to-Speech nativo), mantendo o primeiro som em `500-800 ms`. |
| **3. Delegação Assíncrona para Subagentes** | Remove o silêncio morto durante tools lentas: o Hot Path responde em `620 ms` e o worker consulta Calendar e Gmail em paralelo. |
| **4. Contexto Enxuto + Memória Out-of-Band (Markdown + Git)** | Remove a explosão de tokens e o *context rot*: o Hot Path recebe só perfil + *memory one-pager* + tarefas ativas, enquanto a compactação roda fora de banda. |
| **5. Thread Unificada (Voz + Texto no WhatsApp)** | Remove a péssima UX de ditar links, endereços longos ou códigos Pix por voz: a IA confirma rápido falando e entrega o dado copiável no mesmo chat. |
| **6. Barge-in (Interrupção)** | Remove o "atropelo": ao detectar fala do usuário por cima da IA, limpa imediatamente o buffer de áudio em voo e volta a ouvir. |

---

## Glossário de Termos

- **Hot Path (Plano de Tempo Real):** caminho crítico de execução com orçamento rígido (`< 800 ms`) responsável pela fluidez da conversa. *Evite chamar apenas de "backend principal", pois isso esconde a restrição de latência.*
- **Business Leg:** na WhatsApp Business Calling API, é a perna de sinalização e mídia entre a infraestrutura da Meta e o seu servidor (WebRTC ou SIP). *Evite pensar como ligação direta ponto a ponto com o celular do usuário.*
- **Barge-in (Interrupção):** detectar fala do usuário enquanto a IA fala, descartar o buffer de áudio imediatamente (flush) e ceder o turno. *Evite confundir com "pausar áudio", que mantém áudio velho na fila.*
- **Delegação Assíncrona:** despachar chamadas lentas para workers/subagentes fora do loop de voz e receber a conclusão por evento. *Diferente de tool calling síncrono, que bloqueia o turno.*
- **Context Rot:** degradação de qualidade, coerência e latência quando o contexto acumula fatos antigos, ruído e contradições sem compactação.
- **Out-of-Band (Fora de Banda):** processamento que roda em paralelo fora do caminho síncrono da resposta (como compactação de histórico e commits na memória).

---

## Check de Fixação (Aplique o Conceito)

### Pergunta 1
Um colega sugere: *"Vamos trocar o LLM por um modelo 2x mais rápido para acabar com os 6 segundos de silêncio quando o agente pesquisa passagens aéreas na ligação."* Por que isso **não** resolve o problema?

<details>
<summary>Ver resposta</summary>

Porque o gargalo estrutural está na chamada síncrona à API de voos travando o **Hot Path**, não apenas no tempo de inferência do LLM. Mesmo que o LLM ficasse instantâneo (0 ms), esperar 4 ou 5 segundos pela API externa continua acima do limiar de 2 segundos em que a ligação parece quebrada. A correção é arquitetural: **delegação assíncrona**.

</details>

### Pergunta 2
Durante uma ligação no WhatsApp, o assistente encontra um endereço longo e um código Pix de 80 caracteres. Qual a melhor forma de entregar essa informação?

<details>
<summary>Ver resposta</summary>

Confirmar rapidamente por voz em 2 segundos (*"Achei, já mandei o endereço e o Pix aqui no chat"*) e disparar a mensagem de texto copiável na mesma conversa do WhatsApp. Voz e texto compartilham a mesma thread e memória, evitando ditar strings longas por telefone.

</details>

### Pergunta 3
Após 3 semanas usando o assistente, até turnos simples sem nenhuma chamada de tool passaram a levar 2,3 segundos de silêncio antes da resposta. Qual peça da arquitetura está faltando?

<details>
<summary>Ver resposta</summary>

**Compactação out-of-band e montagem enxuta de contexto** (perfil + *memory one-pager* + tarefas ativas). Sem compactação fora de banda, o histórico cresce indefinidamente, causando *context rot* e aumentando o Time to First Token (TTFT) do LLM a ponto de estourar o orçamento de voz.

</details>

---

## Fontes Primárias

1. **LiveKit Agents Documentation** (próxima leitura recomendada): arquitetura de pipelines de voz (Cascata vs. Speech-to-Speech), detecção de turno, VAD, *barge-in* e limiares de latência (`< 500 ms` / `< 1 s` / `> 2 s`). https://docs.livekit.io/agents/
2. **Meta for Developers (WhatsApp Business Calling API)**: *WhatsApp Leg* vs. *Business Leg*, webhooks `calls`, negociação SDP (WebRTC/Opus) e opção SIP sobre TLS. https://developers.facebook.com/docs/whatsapp/cloud-api/calling
3. **Supermemory (Teardown da memória do Instinct)**: memória em Markdown versionada com Git, busca via `grep`, *Memory One-Pager* e compactação assíncrona. https://supermemory.ai/blog
4. **Open Instinct (Maritime Blueprint)**: arquitetura de referência open-source separando canal, orquestrador e ambiente de execução persistente. https://github.com/mariagorskikh/open-instinct
