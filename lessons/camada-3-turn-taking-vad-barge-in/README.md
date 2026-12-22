# Camada 3: Turn-taking, VAD, End-of-Utterance e Barge-in

> **Resumo em uma frase:** VAD ouve som, o detector de turno entende se o pensamento acabou, e o barge-in so funciona de verdade quando limpa o buffer e trunca o historico no ponto exato que o usuario ouviu.

Na Camada 2 deixamos o pipeline rapido (`~300 a 650 ms`). Mas velocidade sem coordenacao de turno cria um agente mal-educado: ele te corta no meio do raciocinio, trava toda vez que voce diz "aham", ou alucina contexto sobre frases que voce interrompeu antes de ouvir. Esta camada disseca **VAD (Silero)**, **End-of-Utterance semantico**, **AEC (cancelamento de eco)**, **backchanneling**, **recuperacao de falsa interrupcao** e **truncamento de historico pela posicao real de reproducao**.

- **Versao visual interativa (HTML):** [lesson.html](./lesson.html)
- **Video animado narrado (teatro HTML):** [video.html](./video.html) | [video.mp4](./video.mp4)

---

## Mapa Geral do Controle de Turno

```mermaid
flowchart LR
  MIC["Microfone (WhatsApp)"] --> AEC["1. AEC (Remove eco da IA)"]
  AEC --> VAD["2. VAD (Silero: voz vs. silencio)"]
  VAD --> EOU["3. End-of-Utterance Semantico (min 0,5 s / max 3,0 s)"]
  EOU -->|"Turno fechado"| PIP["Pipeline Hot Path (LLM + TTS)"]
  VAD -->|"Fala durante audio da IA"| INT["4. Filtro Barge-in vs. Backchannel"]
  INT -->|"Aham / eco"| KEEP["Continua ou retoma (resume_false_interruption)"]
  INT -->|"Interrupcao real"| FLUSH["5. Flush do buffer + Truncate no playout position"]
```

---

## 1. O Cenario Real

Voce liga para o seu assistente no WhatsApp para remarcar um voo. Enquanto fala, voce faz uma pausa natural de `700 ms` no meio da frase para pensar na data:

> "Quero mudar o voo de sexta... `[pausa de 700 ms]` ...pra terca de manha."

Depois, enquanto o assistente lista as opcoes (*"Tem voo as 8h, as 11h com bagagem inclusa e as 14h..."*), duas coisas acontecem:
1. Voce solta um **"Aham"** rapido so para mostrar que esta ouvindo.
2. Logo apos ele falar **"as 8h"**, voce interrompe de verdade: **"Espera, pega a das oito!"**

---

## 2. O Que Quebra na Abordagem Ingenua (VAD de Silencio Fixo + Corte Simples)

Quando um agente usa apenas um detector acustico simples (ex.: `500 ms` de silencio = fim de turno, qualquer som = corta o audio), tres falhas destroem a conversa:

| Momento na ligacao | O que o sistema ingenuo faz | O que quebra para voce |
| :--- | :--- | :--- |
| **Pausa de `700 ms` apos "voo de sexta..."** | O VAD fixo (`500 ms`) dispara fim de turno imediatamente | A IA **atropela seu raciocinio** perguntando "qual voo?" enquanto voce ja esta dizendo "pra terca de manha". |
| **Voce diz "Aham" (ou vaza eco no viva-voz)** | O VAD detecta pico de energia e mata o audio da IA na hora | A IA **para no meio da frase por causa de um "Aham"** ou se auto-interrompe ouvindo a propria voz (sem AEC). |
| **Voce interrompe em "as 8h"** | O buffer ja tinha 3 s extras gerados; o servidor salva a frase inteira no historico | No turno seguinte, o LLM assume que voce ouviu sobre a **bagagem inclusa das 11h**, gerando **alucinacao de contexto**. |

---

## 3. Por Que Quebra: Tres Confusoes de Engenharia

### 3.1. Silencio acustico nao e fim de pensamento
Um **VAD** (*Voice Activity Detection*, como o **Silero VAD**) analisa apenas ondas sonoras e responde a uma pergunta binaria: *"existe fala humana neste trecho de 30 ms ou silencio?"*. Ele nao sabe se a frase *"Quero mudar o voo de sexta..."* esta gramaticalmente completa ou pendurada no meio.

### 3.2. Pico no microfone nao e interrupcao real
Enquanto a IA fala, tres eventos completamente diferentes chegam no microfone:
1. **Eco acustico:** a voz da propria IA sai no alto-falante do celular e volta pelo microfone. Sem **AEC** (*Acoustic Echo Cancellation*), o agente ouve a si mesmo e se cala.
2. **Backchanneling (*continuers*):** vocalizacoes curtas como *"aham"*, *"uhum"*, *"ta"*, *"entendi"*. Na conversa humana, elas significam *"continue falando"*, nao *"pare"*.
3. **Barge-in real:** voce toma o turno de volta (*"Espera, pega a das oito!"*).

### 3.3. Velocidade de geracao nao e velocidade de reproducao
O LLM e o TTS geram texto e audio **muito mais rapido que o tempo real**. Quando o alto-falante acabou de tocar a palavra *"8h"*, o servidor ja gerou e colocou na fila de rede mais `2 a 4 segundos` de audio (*"11h com bagagem inclusa e 14h"*). Se o historico gravar o que o LLM **gerou** em vez do que o alto-falante **reproduziu**, a memoria da conversa sai de sincronia com a realidade do usuario.

---

## 4. O Nome Tecnico: Turn-taking Semantico e Barge-in Sincronizado

Em frameworks de producao como **LiveKit Agents** e **OpenAI Realtime**, a coordenacao de turno combina tres camadas:

1. **VAD + End-of-Utterance Semantico (Turn Detector):** o VAD acustico (Silero) trabalha junto de um pequeno modelo de linguagem treinado para prever probabilidade de fim de turno sobre a transcricao parcial, operando entre duas balizas:
   - **`min_endpointing_delay` (padrao `0,5 s`):** tempo minimo apos a ultima fala para fechar o turno quando a frase ja parece completa.
   - **`max_endpointing_delay` (padrao `3,0 s`):** teto maximo de espera quando o modelo percebe que a frase ficou incompleta (impede a chamada de travar para sempre em ruido ou hesitacao longa).
2. **AEC + Filtro Adaptativo de Interrupcao:**
   - **AEC (ex.: WebRTC AEC3):** usa o audio enviado como sinal de referencia e subtrai o eco do microfone antes do VAD, congelando a adaptacao durante *double-talk* (quando ambos falam juntos) para nao apagar a voz do usuario.
   - **Filtro de Backchannel e Falsa Interrupcao:** combina `min_interruption_words` (exige pelo menos 1 ou 2 palavras reais no STT), `mode: "adaptive"` (ML distinguindo *"aham"* de interrupcao real), `false_interruption_timeout` (`2,0 s`) e `resume_false_interruption: True` (se foi ruido ou falso alarme e o usuario ficou em silencio, a IA retoma de onde parou!).
3. **Barge-in Atomico com Truncamento por *Playout Position*:** quando a interrupcao e real, o sistema executa tres passos sincronizados:
   - **Flush:** descarta imediatamente todo audio pendente nos buffers e cancela geracao em voo de LLM/TTS.
   - **Playout Position:** le o timestamp exato (em ms) que de fato chegou ao alto-falante do usuario.
   - **Transcript Truncation:** corta a mensagem da IA no historico exatamente naquele ponto (ex.: `conversation.item.truncate` na OpenAI Realtime ou transcricao sincronizada do LiveKit).

---

## 5. Como Cada Peca Resolve a Cena do Voo

```mermaid
sequenceDiagram
  participant U as Voce (WhatsApp)
  participant V as VAD + Turn Detector
  participant A as Agente (Hot Path)
  participant H as Historico / Contexto

  U->>V: "Quero mudar o voo de sexta..." [700 ms silencio]
  Note over V: Frase incompleta -> segura ate max_delay (3,0 s)
  U->>V: "...pra terca de manha."
  Note over V: Frase completa -> fecha turno em min_delay (0,5 s)
  V->>A: Envia frase inteira de uma vez
  A->>U: "Tem voo as 8h, 11h com bagagem..." (buffer +3 s)
  U->>V: "Aham"
  Note over V: Backchannel detectado -> NAO interrompe
  U->>V: "Espera, pega a das oito!"
  V->>A: Barge-in real! FLUSH buffer + cancela TTS/LLM
  A->>H: Truncate no playout position ("Tem voo as 8h")
  Note over H: "11h com bagagem" descartado da memoria
```

```python
# Exemplo real em LiveKit Agents (TurnHandlingOptions)
session = AgentSession(
    vad=silero.VAD.load(),
    turn_handling=TurnHandlingOptions(
        turn_detection=inference.TurnDetector(),
        endpointing={
            "mode": "dynamic",   # adapta entre min e max pelo ritmo do usuario
            "min_delay": 0.5,    # resposta rapida quando frase completa
            "max_delay": 3.0,    # espera quando a frase fica incompleta
        },
        interruption={
            "enabled": True,
            "mode": "adaptive",              # separa backchannel de barge-in
            "min_interruption_words": 1,     # exige palavra real no STT
            "false_interruption_timeout": 2.0,
            "resume_false_interruption": True,
        },
    ),
)
```

| Peca arquitetural | Qual problema especifico ela remove |
| :--- | :--- |
| **1. End-of-Utterance Semantico (`min` / `max_delay`)** | Remove o atropelo em pausas de pensamento (`700 ms`) sem tornar o agente lento quando a frase realmente terminou. |
| **2. AEC (WebRTC AEC3) com protecao de *double-talk*** | Remove a auto-interrupcao (agente ouvindo a propria voz no viva-voz) sem cortar a voz suave do usuario. |
| **3. Filtro de Backchannel + `resume_false_interruption`** | Remove paradas irritantes por *"aham"*, tosse ou ruido ambiente, retomando a fala se foi alarme falso. |
| **4. Flush de Buffer + Cancelamento de Stream** | Remove o atraso de 1 a 3 segundos de audio velho tocando depois que voce ja falou "espera!". |
| **5. Truncamento por *Playout Position*** | Remove memoria fantasma: o LLM sabe exatamente ate qual palavra voce ouviu antes do corte. |

---

## Glossario de Termos

- **VAD (*Voice Activity Detection*):** modelo leve (ex.: Silero VAD) que classifica trechos curtos de audio como fala ou silencio. *Evite usar VAD sozinho como detector de fim de turno.*
- **End-of-Utterance (EOU / Turn Detection):** decisao semantica e acustica de que o usuario realmente terminou o pensamento, ajustando a espera entre `min_endpointing_delay` e `max_endpointing_delay`.
- **AEC (*Acoustic Echo Cancellation*):** subtracao do audio de saida da IA captado de volta pelo microfone, preservando a voz do usuario durante *double-talk*.
- **Backchanneling (*Continuers*):** expressoes curtas (*"aham"*, *"ta"*, *"entendi"*) que sinalizam escuta ativa e nao devem interromper o agente.
- **Playout Position:** posicao temporal exata (em ms) do audio que efetivamente saiu no alto-falante do usuario, diferente do que o servidor ja gerou e enfileirou.
- **Transcript Truncation:** corte da mensagem da IA no historico do LLM no ponto exato do *playout position* apos um *barge-in* (ex.: `conversation.item.truncate`).

---

## Check de Fixacao (Aplique o Conceito)

### Pergunta 1
Para evitar que o agente corte usuarios que pausam pensando, um engenheiro sobe o silencio fixo do VAD para `2,5 segundos` em todas as falas. Qual problema imediato isso cria e qual e a solucao correta?

<details>
<summary>Ver resposta</summary>

Subir o silencio fixo para `2,5 s` adiciona 2,5 segundos de latencia morta em **todo turno**, mesmo quando o usuario fez uma pergunta curta e completa ("Que horas sao?"), estourando o limiar de `2 s`. A solucao e usar **End-of-Utterance semantico** (Turn Detector) com `min_delay: 0.5 s` para frases completas e `max_delay: 3.0 s` apenas quando a frase parecer incompleta.

</details>

### Pergunta 2
Durante testes no viva-voz do celular, o agente comeca a falar, se interrompe sozinho apos 1 segundo e entra em loop de silencio. Qual peca de audio esta faltando ou mal configurada?

<details>
<summary>Ver resposta</summary>

**AEC (Acoustic Echo Cancellation).** O audio de saida da propria IA esta vazando do alto-falante para o microfone, disparando o VAD e acionando um falso *barge-in* contra si mesmo.

</details>

### Pergunta 3
Apos o usuario interromper a IA dizendo "Pode parar!", o audio cala na hora, mas na resposta seguinte a IA pergunta *"Quer que eu confirme tambem o segundo item que mencionei?"*, sendo que o usuario nunca ouviu o segundo item. O que faltou implementar no barge-in?

<details>
<summary>Ver resposta</summary>

**Truncamento de historico baseado na *playout position*** (ex.: `conversation.item.truncate`). O sistema deu *flush* no buffer de audio, mas deixou o texto completo gerado pelo LLM/TTS salvo no contexto da conversa.

</details>

---

## Fontes Primarias

1. **LiveKit Agents Documentation - Turns and Interruptions (proxima leitura recomendada):** Silero VAD, Turn Detector semantico, `min_delay`/`max_delay`, modo dinamico, `min_interruption_words`, `false_interruption_timeout` e `resume_false_interruption`. https://docs.livekit.io/agents/build/turns/
2. **OpenAI Realtime API Documentation - `conversation.item.truncate` e Semantic VAD:** sincronizacao do historico de conversa com o audio realmente reproduzido apos interrupcoes. https://platform.openai.com/docs/guides/realtime
3. **WebRTC AEC3 & Silero VAD:** fundamentos de cancelamento de eco acustico em *double-talk* e deteccao de atividade de voz de baixa latencia. https://github.com/snakers4/silero-vad
