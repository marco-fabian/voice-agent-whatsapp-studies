# Camada 5: Memoria, Contexto e Thread Unificada Voz + Texto

> **Resumo em uma frase:** o Hot Path carrega apenas um resumo enxuto (One-Pager + Tasks), a memoria viva mora em arquivos Markdown versionados no Git sem chunks velhos, e voz e chat leem a mesma thread canonica.

Nas camadas anteriores construimos um agente de voz rapido, educado no turno e capaz de chamar APIs sem silencio morto. Mas um assistente pessoal que voce usa por meses precisa **lembrar quem voce e, atualizar fatos que mudam no tempo e enxergar fotos e mensagens do chat no meio da ligacao**. Esta camada une **Context Engineering (Anthropic)**, **memoria em Markdown + Git + `grep` (Instinct)** vs. **RAG vetorial** e **Thread Unificada Voz + Texto**.

- **Versao visual interativa (HTML):** [lesson.html](./lesson.html)
- **Video animado narrado (teatro HTML):** [video.html](./video.html) | [video.mp4](./video.mp4)

---

## Mapa Geral da Memoria e Thread Unificada

```mermaid
flowchart LR
  V["Ligacao (Voz / Transcricao)"] --> TH["Thread Canonica Unificada (Event Log)"]
  C["Chat WhatsApp (Texto / Fotos)"] --> TH
  TH -->|"Ultimos turnos"| HP["Plano 1: Hot Path (< 800 ms)"]
  OP["Payload Quente: profile.md + one-pager.md + tasks.md"] -->|"Prefixo estatico (KV Cache)"| HP
  TH -->|"Fim da sessao / out-of-band"| COMP["Plano 2: Compactador + git commit"]
  COMP --> GIT["Repositorio de Memoria (Markdown + Git)"]
  GIT -->|"Gera resumo atualizado"| OP
  HP -.->|"Detalhe antigo (JIT)"| GREP["Subagente Plano 2: grep / read"]
  GREP -.-> GIT
```

---

## 1. O Cenario Real

Voce usa seu assistente pessoal no WhatsApp ha dois meses:
- Em agosto, voce ia ao dentista **Dr. Paulo**.
- Em outubro, avisou pelo chat que trocou de dentista para a **Dra. Carla**.
- Hoje, em dezembro, voce liga no carro e pede: *"Marca meu retorno no dentista e manda o endereco no chat."*
- Ainda na ligacao, voce envia uma **foto de uma receita medica** no chat de texto do WhatsApp e pergunta por voz: *"Qual e a dosagem que esta nessa foto?"*

---

## 2. O Que Quebra nas Tres Abordagens Ingenuas

| Abordagem ingenua | O que acontece apos 2 meses de uso | Falha concreta na ligacao |
| :--- | :--- | :--- |
| **1. Historico inteiro no prompt** | Acumula `80.000` tokens brutos de conversas e outputs de tools | **Context Rot:** mesmo cabendo na janela de 200k, o orcamento de atencao degrada e o TTFT estoura `2 s`. |
| **2. Vector RAG para memoria pessoal** | Chunks em banco vetorial sao *append-only* e atemporais | A busca por "dentista" traz **Dr. Paulo (agosto)** e **Dra. Carla (outubro)** com similaridade parecida; o agente confunde ou marca no medico antigo! |
| **3. Canais isolados (Voz vs. Chat)** | O servidor de voz le uma sessao e o webhook de texto escreve em outra | Voce manda a foto da receita no chat e a voz responde: *"Nao recebi nenhuma foto aqui."* |

---

## 3. Por Que Quebra: Tres Leis da Engenharia de Contexto

### 3.1. Janela de contexto e um orcamento de atencao finito (Anthropic)
Como documentado pela Anthropic em *Effective Context Engineering for AI Agents*, mesmo modelos com janelas de `200k` ou `1M` tokens sofrem de **Context Rot**: conforme o volume de logs crus e informacoes obsoletas cresce, a razao sinal/ruido cai e a capacidade do modelo de recuperar e raciocinar sobre fatos importantes piora.

### 3.2. Memoria pessoal e mutavel; vetores sao atemporais
Bancos vetoriais (RAG) funcionam bem para milhares de PDFs estaticos de leitura. Mas na memoria de um assistente pessoal, **fatos mudam o tempo todo** (dentista, endereco, preco, agenda, preferencias):
- **Chunks obsoletos (*stale chunks*):** adicionar um novo embedding nao apaga o antigo automaticamente.
- **Contradicoes:** dois fatos conflitantes sobre o mesmo tema compartilham a mesma vizinhanca semantica e voltam juntos no `top-k`.
- **Opacidade:** quando o RAG erra, voce debuga scores de cosseno opacos em vez de abrir um arquivo de texto legivel.

### 3.3. Voz e Chat sao duas portas para a mesma mente
Se a ligacao de voz grava num banco em memoria e o webhook de mensagens do WhatsApp grava em outro lugar (ou se escrevem sem ordenacao), voce cria defasagem e condicoes de corrida sempre que o usuario alterna entre falar e enviar texto/foto.

---

## 4. O Nome Tecnico: Markdown + Git + `grep` vs. Vector RAG

Popularizado por sistemas como **Instinct** / **Open Instinct** e pelas praticas de *Structured Note-Taking* e *Just-in-Time Retrieval* da Anthropic, o padrao vencedor para memoria pessoal separa **armazenamento canonico** (arquivos legiveis versionados no Git) de **indices descartaveis** (busca por `grep` ou FTS5 quando necessario):

| Dimensao | Vector RAG (Banco Vetorial) | Markdown + Git + `grep` (Padrao Instinct) |
| :--- | :--- | :--- |
| **Fatos que mudam (Dr. Paulo -> Dra. Carla)** | Acumula *stale chunks* e contradicoes no espaco vetorial | **Sobrescreve** `profile.md`: verdade unica atual, zero chunk velho |
| **Nocao de tempo** | Vetores sao atemporais (exige filtros bitemporais complexos) | **Nativa:** logs diarios cronologicos (`logs/2026-12-22.md`) + `git log` |
| **Auditoria e correcao humana** | Caixa-preta de embeddings e scores de cosseno | **100% transparente:** abre o `.md`, corrige na mao ou usa `git diff` / `git revert` |
| **Latencia no Hot Path** | Consulta de embedding + banco vetorial em todo turno | **Zero busca no Hot Path:** carrega `one-pager.md` em KV Cache; `grep` roda *Just-in-Time* no Plano 2 |
| **Onde cada um vence** | Corpora gigantescos e estaticos (milhares de PDFs/manuais) | **Memoria viva de assistente pessoal** (preferencias, tarefas, evolucao diaria) |

### Estrutura de Pastas da Memoria Canonica

```text
memory/
├── profile.md          # Verdade unica atual (preferencias, contatos, Dra. Carla)
├── one-pager.md        # Resumo curado (~2k-4k tokens) injetado no Hot Path
├── tasks.md            # Task Board vivo (pendencias, lembretes, tarefas em voo)
└── logs/
    ├── 2026-10-14.md   # Historico cronologico ("trocou Dr. Paulo -> Dra. Carla")
    └── 2026-12-22.md   # Transcricoes compactadas + eventos de chat do dia
```

---

## 5. Como Cada Peca Resolve a Ligacao da Dra. Carla e da Receita

```mermaid
sequenceDiagram
  participant U as Voce (Voz + Chat)
  participant TH as Thread Unificada (Event Log)
  participant HP as Hot Path (One-Pager em Cache)
  participant P2 as Plano 2 (grep + Compactador Git)

  U->>TH: Voz: "Marca retorno no dentista"
  TH->>HP: Payload quente (profile.md ja tem Dra. Carla)
  HP->>U: (620 ms) "Fechado! Vou checar horario com a Dra. Carla."
  U->>TH: Chat WhatsApp: [Foto da receita medica]
  Note over TH: Worker de visao extrai texto e grava na MESMA thread
  U->>TH: Voz: "Qual e a dosagem nessa foto?"
  TH->>HP: Evento da foto ja visivel na thread canonica!
  HP->>U: (650 ms) "Na receita ta 500 mg de 8 em 8 horas por 7 dias."
  Note over P2: Fim da ligacao (out-of-band): atualiza tasks.md + one-pager.md + git commit
```

| Peca arquitetural | Qual problema especifico ela remove |
| :--- | :--- |
| **1. `profile.md` + `one-pager.md` + `tasks.md` no Hot Path** | Remove *Context Rot* e mantem o prefixo pequeno e estavel (maximizando **Prompt Caching** da Camada 4). |
| **2. Sobrescrita em Markdown + Versionamento Git** | Remove *stale chunks* e contradicoes (Dra. Carla substitui Dr. Paulo; historico fica no `git log` sem poluir a busca). |
| **3. Busca *Just-in-Time* (`grep` / `read` no Plano 2)** | Remove a necessidade de pre-carregar meses de historico: detalhes antigos so entram no contexto quando pedidos. |
| **4. Compactacao *Out-of-Band*** | Equilibra *recall* (guardar restricoes criticas) e *precisao* (cortar ruido) apos a chamada, sem gastar 1 ms da voz. |
| **5. Thread Canonica Unificada (Event Log ordenado)** | Faz voz e chat compartilharem a mesma memoria em tempo real (fotos e mensagens do chat aparecem na ligacao sem condicao de corrida). |

---

## Glossario de Termos

- **Context Engineering:** disciplina de gerenciar a janela de contexto como um orcamento finito de atencao (compactacao, notas estruturadas e busca *just-in-time*), indo alem de escrever prompts estaticos.
- **Context Rot:** queda de precisao e velocidade quando o contexto acumula logs brutos, ruido e fatos velhos, mesmo abaixo do limite tecnico de tokens do modelo.
- **Memory One-Pager:** arquivo Markdown curado (~2k a 4k tokens) contendo perfil essencial, contexto ativo e preferencias recentes, carregado no Hot Path em vez do historico bruto.
- **Task Board (`tasks.md`):** nota estruturada persistente fora do chat que rastreia tarefas abertas, dependencias e pendencias entre sessoes.
- **Just-in-Time (JIT) Retrieval:** manter apenas ponteiros/caminhos leves e usar ferramentas (`grep`, `glob`, `read`) sob demanda no Plano 2 quando um detalhe historico for necessario.
- **Stale Chunks:** pedacos de texto desatualizados que permanecem em bancos vetoriais *append-only* e competem com fatos novos na busca por similaridade.
- **Thread Unificada:** log canonico e ordenado de eventos compartilhado entre canal de voz (transcricoes truncadas) e canal de texto/midia do WhatsApp.

---

## Check de Fixacao (Aplique o Conceito)

### Pergunta 1
Por que um banco vetorial (Vector RAG) costuma errar quando o usuario muda uma preferencia pessoal ("antes eu morava em Campinas, agora moro em Curitiba"), enquanto Markdown + Git resolve isso de forma limpa?

<details>
<summary>Ver resposta</summary>

Porque bancos vetoriais sao tipicamente *append-only* e atemporais: o chunk antigo ("Campinas") e o novo ("Curitiba") ficam proximos no espaco vetorial e podem voltar juntos na busca, gerando contradicao. Em Markdown + Git, o agente **sobrescreve** o fato em `profile.md` (verdade unica atual) e o passado fica isolado no `git log` sem poluir a recuperacao.

</details>

### Pergunta 2
Se voce adotar compactacao agressiva demais no *Memory One-Pager* para economizar tokens, qual problema aparece, e como a arquitetura em dois planos compensa isso?

<details>
<summary>Ver resposta</summary>

Compactacao agressiva demais perde *recall* (detalhes finos ou restricoes raras ficam fora do resumo). A arquitetura compensa mantendo os **logs diarios completos em Markdown no disco** para que um subagente do Plano 2 faça busca **Just-in-Time (`grep` / `read`)** sob demanda quando faltar algum detalhe no *One-Pager*.

</details>

### Pergunta 3
Durante uma ligacao, voce manda uma foto no chat do WhatsApp e imediatamente pergunta por voz sobre o conteudo dela. O que precisa existir no backend para o agente de voz responder sem dizer "nao recebi nada"?

<details>
<summary>Ver resposta</summary>

Uma **Thread Canonica Unificada (Event Log)** compartilhada pelo webhook de mensagens do WhatsApp e pela sessao ativa de voz, com escrita serializada/ordenada: assim que o worker de visao extrai o conteudo da foto e grava o evento na thread, o Hot Path enxerga a entrada imediatamente no turno seguinte.

</details>

---

## Fontes Primarias

1. **Anthropic Engineering - Effective Context Engineering for AI Agents (proxima leitura recomendada):** *Context Rot*, orcamento de atencao, compactacao, *structured note-taking* e recuperacao *Just-in-Time*. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
2. **Open Instinct / Teardown de Memoria File-First (Markdown + Git + `grep`):** padrao de *Memory One-Pager*, `profile.md`, *Task Board* e compactacao assincrona fora de banda. https://github.com/mariagorskikh/open-instinct
3. **Supermemory & Agent Memory Architecture Notes:** analise pratica de *stale chunks*, contradicoes temporais em Vector RAG vs. armazenamento canonico auditavel. https://supermemory.ai/blog
