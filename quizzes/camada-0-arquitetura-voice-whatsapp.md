# Quiz Socratico - Camada 0: Arquitetura em Dois Planos

Perguntas de verificacao profunda (decisoes, limites, falhas e trade-offs) baseadas na [Camada 0](../lessons/camada-0-arquitetura-voice-whatsapp/README.md).

---

### 1. Dois Planos, limiares de latencia e quando NAO usar
Por que separar o sistema em **Plano 1 (Hot Path, `< 800 ms`)** e **Plano 2 (Plano Assincrono, `2 a 30+ s`)** e obrigatorio em um agente de voz com ferramentas? Qual e a alternativa mais simples, qual o custo de manter dois planos e em qual cenario voce nao precisaria dessa separacao?

<details>
<summary>Ver resposta modelo</summary>

Separar em Hot Path (`< 800 ms`) e Plano Assincrono evita cruzar o limiar de `2 s` em que a ligacao parece quebrada (`< 500 ms` soa humano, `< 1 s` ainda e natural), enquanto ferramentas e buscas externas levam de `2 a 30+ s`. A alternativa mais simples e o **loop unico sincrono**, suficiente para chatbots em texto ou agentes de voz triviais sem tools lentas nem historico extenso. O custo de dois planos e a complexidade extra de orquestracao por eventos, sincronia de estado e tratamento de retornos fora de ordem.

</details>

---

### 2. WhatsApp Business Calling API: pernas, protocolos e falha de midia
Na WhatsApp Business Calling API, como a chamada e dividida entre a infraestrutura da Meta e o seu servidor? Quais protocolos/codec existem na perna do backend, o que acontece se o servidor ficar bloqueado sem trafegar midia, e qual a vantagem de WebRTC/Opus sobre telefonia legada?

<details>
<summary>Ver resposta modelo</summary>

A chamada divide-se em **WhatsApp Leg** (celular do usuario ate a infraestrutura RTC da Meta) e **Business Leg** (Meta ate o seu servidor), usando **WebRTC com codec Opus** (sinalizacao SDP via Webhooks/Graph API) ou **SIP sobre TLS**. Se o backend ficar bloqueado sem trafegar audio por cerca de **20 segundos**, a Meta derruba a ligacao por timeout. Comparado a telefonia legada (`8 kHz`), WebRTC/Opus entrega audio limpo e stream bidirecional pronto para interrupcoes, ao custo de gerenciar negociacao de rede e midia.

</details>

---

### 3. Os dois gargalos do loop unico e o risco de antecipar a resposta
No cronometro do loop unico (`0,00 s` a `9,40 s`), mesmo que STT e TTS fossem instantaneos (`~0 ms`), a ligacao ainda quebraria. Quais sao os **dois gargalos distintos** que sobram, qual peca arquitetural remove cada um deles, e qual risco novo surge quando o Hot Path responde em `620 ms` antes de a tool terminar?

<details>
<summary>Ver resposta modelo</summary>

Mesmo zerando STT e TTS, restam dois gargalos independentes: o peso do historico acumulado no LLM (`35k tokens` gerando `+1,8 s`) e as chamadas bloqueantes de APIs externas (Calendar `+2,1 s` e Gmail `+3,4 s`). **Contexto enxuto com compactacao out-of-band** remove o primeiro gargalo, enquanto a **delegacao assincrona para subagentes em paralelo** remove o segundo. O custo dessa antecipacao e gerenciar o ciclo de vida de tarefas em voo: falhas tardias, timeouts, cancelamento se o usuario mudar de assunto e evitar que o Hot Path invente ou prometa um resultado antes do retorno.

</details>

---

### 4. Contexto Enxuto, Context Rot e Memoria Out-of-Band
O que entra no payload enxuto do Hot Path, o que e **Context Rot**, por que a compactacao roda *out-of-band*, qual seria a alternativa mais simples e qual risco/custo voce aceita ao depender de um resumo compactado?

<details>
<summary>Ver resposta modelo</summary>

O Hot Path recebe apenas um payload enxuto (**perfil + memory one-pager + tarefas ativas**), enquanto a compactacao e os commits de memoria (Markdown + Git) rodam *out-of-band* no Plano 2 para evitar **Context Rot** (degradacao de latencia/TTFT e coerencia pelo acumulo de tokens brutos, ruido e contradicoes). A alternativa mais simples e enviar o historico inteiro no prompt, que funciona nos primeiros dias mas estoura o orcamento de `< 800 ms` com o uso continuo. O custo de usar contexto compactado e o risco de omitir detalhes finos, exigindo busca assincrona na memoria completa sob demanda quando o resumo nao bastar.

</details>

---

### 5. Thread Unificada (Voz + Texto no WhatsApp)
Qual problema concreto de UX a **Thread Unificada** remove durante uma ligacao, qual seria a alternativa mais simples e qual desafio de consistencia/sincronia ela introduz?

<details>
<summary>Ver resposta modelo</summary>

A Thread Unificada remove a pessima experiencia de ditar ou soletrar links, enderecos longos e codigos Pix por voz, combinando confirmacao rapida na chamada com entrega copiavel no chat do WhatsApp. A alternativa mais simples e operar apenas por voz, que elimina sincronia entre canais mas falha em tarefas praticas que pedem texto clicavel ou copiavel. O custo de unificar os canais e manter estado de sessao e memoria compartilhados sem defasagem nem condicoes de corrida quando o usuario alterna entre falar na ligacao e interagir pelo chat.

</details>

---

### 6. Barge-in, historico parcial e trade-off de calibragem
Alem de descartar o buffer de audio em voo (*flush*) em vez de pausar, o que precisa acontecer com o historico da conversa quando o usuario interrompe a IA na palavra 4 de uma resposta de 15 palavras? E qual e o trade-off entre um detector de *barge-in* sensivel demais versus conservador demais?

<details>
<summary>Ver resposta modelo</summary>

Se o sistema salvar as 15 palavras geradas no historico apos uma interrupcao na palavra 4, o LLM assume que o usuario ouviu informacoes que nunca chegaram ao ouvido dele, quebrando a coerencia nos turnos seguintes. Por isso, alem do *flush* do buffer de audio, e preciso truncar o turno salvo para o trecho efetivamente reproduzido. O trade-off de calibragem e entre sensibilidade alta demais (ruido ou "aham" dispara falsos cortes e reprocessamento desnecessario) e conservadorismo demais (a IA ignora a interrupcao e continua falando por cima do usuario).

</details>
