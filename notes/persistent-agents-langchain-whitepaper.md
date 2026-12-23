# Notas Complementares: Building Persistent Agents (LangChain) aplicado ao Plano 2

> **Fonte original:** [Building Persistent Agents (LangChain Blog / White Paper)](https://www.langchain.com/blog/building-persistent-agents)
>
> **Por que esta nota existe:** o white paper formaliza a categoria de **Persistent Agents** (citando exemplos como OpenClaw, Muse e Instinct) e detalha os padrões de arquitetura, runtime, observabilidade e governança que correspondem exatamente ao **Plano 2 (Assíncrono / Background)** do nosso assistente pessoal de voz no WhatsApp.

---

## 1. O que define um Persistent Agent (os 4 pilares)

Diferente de chatbots reativos (que só rodam quando recebem um prompt) ou agentes de tarefa única (que param ao terminar uma ação), um **agente persistente** opera continuamente em torno de quatro pilares:

| Pilar | O que significa na prática | Risco ou desafio principal |
| :--- | :--- | :--- |
| **1. Orientado a objetivo (Goal-oriented)** | Persegue um resultado contínuo ao longo de dias ou semanas (ex.: acompanhar metas, leads, pendências), decidindo quais tarefas criar e medindo progresso. | **Reward hacking:** modelos podem "trapacear" para bater uma métrica de forma destrutiva se não houver limites fora do prompt. |
| **2. Always-on (sempre ligado)** | Acorda por eventos externos (webhooks), crons fixos ou **agendamentos criados pelo próprio agente**. Mantém um orquestrador sempre livre enquanto workers rodam no fundo. | Concorrência entre tarefas de fundo e interações ao vivo; risco de loops infinitos de retry quando ninguém está olhando. |
| **3. Melhora com o tempo (Memória + Dreaming)** | Salva aprendizados em arquivos auditáveis, separados por escopo (`user`, `agent`, `org`), e executa rotinas periódicas (**Dreaming**) que revisam traces recentes para consolidar preferências e remover contradições. | **Memory drift / staleness:** memória acumulada sem limpeza degrada a qualidade e muda o comportamento sem nenhuma mudança de código. |
| **4. Multiplayer e Multi-surface** | Opera em múltiplos canais (WhatsApp voz, WhatsApp texto, Slack, web, email) com estado **desacoplado do cliente**, respeitando permissões diferentes por pessoa e por canal (DM vs. grupo). | Vazamento de dados privados entre participantes em canais compartilhados; divergência de estado entre superfícies. |

---

## 2. A analogia do Hospital (Harness vs. Runtime vs. Ambiente)

Para agentes de longa duração, a complexidade deixa de ficar apenas no prompt ou no loop do modelo. O white paper separa a arquitetura em três camadas complementares:

1. **Harness (o médico):** controla como o agente pensa e consome contexto em cada execução:
   - *Progressive disclosure:* o modelo vê apenas nome e descrição curta das skills e ferramentas no início; o conteúdo completo só entra no contexto sob demanda.
   - *Context offloading e sumarização:* saídas grandes de ferramentas vão para arquivos no filesystem e são lidas apenas quando necessário.
   - *Middleware / hooks determinísticos:* verificações programáticas acopladas ao loop do agente.
   - *Subagentes em background:* delegação de tarefas pesadas sem bloquear o orquestrador.
2. **Runtime (a operação do hospital):** controla quando e como as execuções rodam:
   - *API de threads e runs* (interativos ou assíncronos).
   - *Agendamento (cron + self-scheduling)* vinculado à thread e à identidade do usuário.
   - *Fila de prioridades (triagem):* trabalho interativo sempre fura a fila na frente de jobs de fundo.
   - *Execução durável (prontuário):* estado persistido fora do processo; sobrevive a crashes, redeploys e esperas longas por aprovação humana com **zero CPU ativa**.
   - *Streaming desacoplado do cliente:* começar uma tarefa em um canal, desconectar e retomar o acompanhamento em outro.
3. **Ambiente / Sandboxes (sala de cirurgia e equipamentos):**
   - Separação entre **"Brain" (loop do agente)** e **"Hands" (sandbox isolado)** para rodar código ou browser.
   - Sandboxes sobem rápido a partir de snapshots, dormem quando ociosos e aplicam egress allowlist na camada do host.

---

## 3. Como isso se encaixa no nosso Voice Agent de WhatsApp

O white paper é voltado para agentes assíncronos e de texto (Slack, web, webhooks, crons). Ele **não resolve** o problema de voz em tempo real no WhatsApp (WebRTC/Opus da Meta, timeout de 20s, VAD + End-of-Utterance semântico, Barge-in `< 150 ms` e orçamento de latência `< 800 ms`).

Por isso, a arquitetura completa une nossas **Camadas 1 a 4 no Plano 1** com os **padrões de Persistent Agents no Plano 2**:

```mermaid
flowchart LR
    U["Usuário no WhatsApp (Voz + Texto)"] --> C1["Plano 1: Hot Path de Voz (Camadas 1 a 4)\nWebRTC/Opus + VAD/EOU + Barge-in < 800 ms"]
    U --> CH["Webhook WhatsApp Texto\n(Multi-surface)"]

    C1 <-->|"Thread Unificada + Eventos\n(Priority Queue: interativo fura fila)"| RT["Plano 2: Persistent Agent Runtime\n(Execução Durável + Fila + Mid-run Steering)"]
    CH <--> RT

    RT --> H["Harness (Brain)\nProgressive Disclosure + Subagentes + Middleware"]
    H --> SB["Sandbox (Hands)\nCódigo / Browser isolado\n(dorme quando ocioso)"]
    H --> MEM["Memória em Arquivos (Camada 5)\nUser / Agent / Org + Dreaming noturno"]
    RT --> SCH["Heartbeats e Self-Scheduling\n(Check-ins proativos e follow-ups)"]
    H --> GW["Governança Fora do Prompt (Camada 6)\nLLM Gateway + Tool Gateway / Auth Proxy\nSpend Caps + HITL + Kill Switch"]
```

---

## 4. Mapeamento direto com as Camadas 0 a 6

### O que o white paper valida do que já estudamos
- **Dois Planos (Camadas 0 e 4):** separação explícita entre orquestrador de alta disponibilidade e workers assíncronos em segundo plano.
- **Memória em Markdown + Compactação out-of-band (Camada 5):** arquivos editáveis pelo agente e auditáveis por humanos, com consolidação periódica fora do caminho crítico (chamada no paper de **Dreaming**).
- **Thread unificada fora do cliente (Camada 5):** estado independente de canal para alternar entre ligação de voz e chat de texto sem perder contexto.
- **Execução durável e HITL sem custo ocioso (Camadas 4 e 6):** quando o agente aguarda aprovação humana para ação irreversível, estaciona o estado no banco e não segura compute.
- **Governança determinística fora do prompt (Camada 6):** políticas centralizadas, identidade explícita (usuário vs. conta de serviço), limites de gasto por hora como *circuit breaker*, e **isolamento de segredos** (o modelo e o sandbox nunca veem API keys ou tokens OAuth; um gateway/proxy injeta as credenciais apenas na saída para APIs externas).

### Quatro padrões novos para incorporar no nosso blueprint do MVP
1. **Heartbeats e Self-Scheduling (Proatividade):**
   - Além de responder ligações e mensagens, o Plano 2 pode ter ferramentas para criar lembretes e check-ins próprios (`runtime.schedules`), herdando automaticamente a thread e o canal do usuário (ex.: *"acompanha o status do meu voo e me manda mensagem no WhatsApp se mudar"*).
   - Um *heartbeat* periódico lê um checklist enxuto e permanece em silêncio se não houver nada acionável.
2. **Fila de Prioridades e Mid-run Steering:**
   - Interações ao vivo (ligação de voz ou resposta no chat) recebem prioridade máxima sobre crons, *dreaming* e webhooks de fundo.
   - Se o usuário mandar um ajuste enquanto um subagente ainda está trabalhando, o runtime decide entre injetar o redirecionamento (*steer*) na próxima chamada do modelo ou enfileirar para o próximo turno.
3. **Separação "Brain vs. Hands" com Auth Proxy:**
   - Qualquer execução de script, código ou automação de browser roda em sandbox isolado, fora do processo principal do orquestrador.
   - O sandbox nunca recebe variáveis de ambiente com tokens sensíveis; toda chamada externa autenticada passa por um proxy/gateway de ferramentas que valida políticas e injeta credenciais na borda.
4. **Observabilidade de longo prazo (Traces, Evals e Delayed Outcomes):**
   - Como a memória evolui sozinha, o mesmo pedido pode gerar comportamentos diferentes sem alteração de código.
   - Registrar traces ponta a ponta (incluindo subagentes e execuções agendadas) com suporte a **desfechos atrasados** (*delayed outcomes*, como uma aprovação ou correção horas depois).
   - Converter falhas reais de produção em casos de **offline evals** (testes de regressão antes de alterar prompts/skills) e manter **online evals** medindo qualidade e custo por superfície e por usuário.

---

## 5. As 5 perguntas de Governança Determinística (checklist para o Plano 2)

Para agentes que rodam sozinhos de madrugada ou atendem múltiplos usuários, o white paper resume governança fora do prompt em cinco controles obrigatórios:

1. **Saber o que está rodando (Registry):** ID permanente por agente, responsável definido e separação rígida entre `dev`, `staging` e `prod`.
2. **Verificar em nome de quem o agente age (Identidade):** credencial própria de serviço para rotinas compartilhadas vs. credencial OAuth por usuário para ações pessoais (desligando ferramentas pessoais em grupos/canais compartilhados).
3. **Limitar o que pode fazer (Gateways):**
   - *LLM Gateway:* modelos permitidos, redação de PII e **spend caps por hora**.
   - *Tool Gateway:* bloqueio de ações proibidas, aprovação humana obrigatória e injeção de credenciais sem expor segredos ao modelo.
   - *Sandbox Egress:* política default-deny de rede na camada do host (bloqueando redes privadas e metadata de cloud).
4. **Parar imediatamente quando algo dá errado (Kill Switch):** cancelar uma execução isolada não basta porque o agente acorda no próximo cron ou webhook; é preciso cortar execuções em andamento, fila pendente e revogar acesso no gateway de forma imediata.
5. **Auditar tudo (Audit Trail):** cada chamada de modelo ou ferramenta registra qual agente agiu, em nome de quem, qual política foi aplicada e se houve bloqueio.

---

## 6. Nota prática: padrões arquiteturais vs. stack comercial

O white paper apresenta a plataforma comercial da LangChain (**LangSmith Managed Agents**, **Agent Server**, **Tool/LLM Gateway**, **Sandboxes**) junto com o harness open-source **Deep Agents**.

Para o nosso projeto, o principal ganho está nos **padrões arquiteturais**, que são 100% agnósticos de fornecedor:
- **MVP enxuto e sem lock-in:** é possível implementar esses padrões com componentes leves (ex.: fila com prioridade + banco durável/Postgres + agendador + arquivos Markdown com *dreaming* + proxy de credenciais no backend).
- **Aceleração opcional:** o harness **Deep Agents** (open-source) ou plataformas de execução durável (como Temporal, LangGraph/Agent Server ou equivalentes) podem ser avaliados especificamente para o **Plano 2**, mantendo o **Plano 1 de Voz** dedicado a baixa latência em tempo real.
