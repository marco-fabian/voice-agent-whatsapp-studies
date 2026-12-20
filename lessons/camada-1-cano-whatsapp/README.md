# Camada 1: O "Cano" do WhatsApp (Calling API, WebRTC/Opus, SIP e Regras da Meta)

> **Resumo em uma frase:** sinalizacao negocia o contrato por texto (`SDP`), mas a voz so flui quando o tunel `ICE + DTLS-SRTP + Opus 48 kHz` fecha antes do `accept`.

Esta camada disseca como o audio sai do seu celular no WhatsApp e chega ao servidor do seu assistente em tempo real: as duas pernas da **WhatsApp Business Calling API**, a separacao entre sinalizacao e midia, o fluxo `connect -> pre_accept -> accept`, como `SDP`, `ICE`, `STUN` e `TURN` vencem NATs e firewalls, quando escolher **WebRTC/Opus** ou **SIP sobre TLS**, e as regras de cobranca e permissao da Meta.

- **Versao visual interativa (HTML):** [lesson.html](./lesson.html)
- **Video animado narrado (teatro HTML):** [video.html](./video.html) | [video.mp4](./video.mp4)

---

## Mapa Geral do "Cano" do WhatsApp

```mermaid
flowchart LR
  U["Celular (WhatsApp 4G/5G)"] <-->|"WhatsApp Leg (VoIP Meta)"| M["Meta RTC (ICE-lite)"]
  M -->|"1. Webhook: event=connect + SDP Offer"| S["Seu Servidor (ICE-controlling)"]
  S -->|"2. Graph API: pre_accept + accept (SDP Answer)"| M
  M <==>|"3. Business Leg: WebRTC (DTLS-SRTP + Opus 48 kHz) ou SIP/TLS"| S
  N["STUN / TURN (NAT e Firewall)"] -.->|"Descoberta de IP / Relay"| S
```

---

## 1. O Cenario Real

Voce esta na rua no 4G e toca no botao de ligar no WhatsApp para o seu assistente pessoal. A Meta gera a chamada `wacid.9841`.

Do outro lado, o servidor do seu assistente roda em um container na nuvem atras de um roteador/firewall corporativo (NAT), sem IP direto exposto para pacotes de voz aleatorios.

Se voce ja construiu chatbots de texto no WhatsApp, o instinto inicial e achar que uma ligacao funciona como um webhook de mensagem: a Meta faz um `POST` com o audio e voce responde o HTTP com a voz da IA.

---

## 2. O Que Quebra na Abordagem Ingenua

Tres falhas acontecem em sequencia quando voce trata uma chamada como um fluxo HTTP comum ou pula etapas do handshake:

| Momento | O que o servidor ingenuo faz | O que quebra na chamada `wacid.9841` |
| :--- | :--- | :--- |
| `0,0 s` | Espera receber audio dentro do JSON do Webhook `calls` | O Webhook **nao traz audio**; traz apenas um bloco de texto (`SDP Offer`) descrevendo como conectar. |
| `0,5 s` | Chama `action: "accept"` direto sem `pre_accept` e sem `addTrack()` antes de gerar a resposta | O celular mostra "Conectado", voce diz "Alo?", mas o tunel de audio ainda esta abrindo: **os primeiros 1 a 2 segundos somem cortados**. |
| `20,0 s` | O servidor atras de NAT nao fecha rota UDP (sem STUN/TURN) ou nao inicia o fluxo de pacotes Opus | Sem trafego de midia por **~20 segundos**, a infraestrutura da Meta encerra a chamada automaticamente com `status: FAILED`. |

---

## 3. Por Que Quebra: Tres Leis Fisicas do Transporte de Voz

### 3.1. A chamada tem duas pernas (nunca e ponto a ponto com o celular)
Na **WhatsApp Business Calling API**, o seu servidor nunca se conecta diretamente ao celular do usuario:
1. **WhatsApp Leg:** do aplicativo do usuario ate os servidores RTC da Meta.
2. **Business Leg:** da infraestrutura RTC da Meta ate o seu servidor (ou gateway de voz).

### 3.2. Sinalizacao e Midia viajam em canos separados
- **Plano de Sinalizacao (controle):** mensagens leves de texto que dizem *"tem ligacao chegando"*, *"aceitei"*, *"desliguei"* e trocam o **SDP** (*Session Description Protocol*, RFC 8866). No modo WebRTC da Cloud API, isso usa **Webhooks (`field: "calls"`)** e **Graph API (`POST /<PHONE_NUMBER_ID>/calls`)**.
- **Plano de Midia (audio real):** fluxo continuo de pacotes UDP criptografados carregando frames de voz (**Opus 48 kHz**) a cada ~20 ms. HTTP/TCP nao serve aqui porque retransmissoes de pacotes perdidos congelam a conversa (*head-of-line blocking*).

### 3.3. NAT e Firewall bloqueiam conexoes de entrada (por isso existem ICE, STUN e TURN)
Seu container atras de NAT conhece apenas seu IP privado (ex.: `10.0.1.14`), que nao e alcancavel pela internet. Para abrir o tunel UDP entre a Meta e o seu servidor:
- **SDP (Session Description Protocol):** o "cartao de visita tecnico" trocado no inicio. Lista codecs aceitos (`Opus/48000`), chaves de criptografia (`DTLS fingerprint`) e candidatos de rede.
- **ICE (Interactive Connectivity Establishment):** o protocolo orquestrador que testa caminhos de rede ate achar um par de IP:porta que converse nos dois sentidos. Na WhatsApp Calling API, a Meta atua como **ICE-lite** (ja tem IP publico fixo) e o seu servidor atua como **ICE-controlling** (quem conduz os testes).
- **STUN:** um servidor leve que responde *"seu IP e porta publicos vistos de fora sao X:Y"*. Resolve a maioria dos NATs comuns sem trafegar audio por ele.
- **TURN:** quando um firewall restritivo ou NAT simetrico bloqueia UDP direto, o **TURN** entra como ponte (*relay*), encaminhando os pacotes de audio entre seu servidor e a Meta. Custa largura de banda, mas evita quedas silenciosas.

---

## 4. O Nome Tecnico e as Duas Opcoes da Business Leg

A camada de transporte oficial e a **WhatsApp Business Calling API**, que permite conectar a **Business Leg** de duas formas:

| Criterio | WebRTC via Cloud API (Webhooks + Graph API) | SIP sobre TLS (`wa.meta.vc`) |
| :--- | :--- | :--- |
| **Sinalizacao** | Webhook `calls` (`connect`) + `POST /<PHONE_NUMBER_ID>/calls` (`pre_accept`, `accept`, `reject`, `terminate`) | Protocolo SIP (`INVITE`, `200 OK`, `ACK`, `BYE`) obrigatoriamente sobre **TLS** |
| **Criptografia de midia** | **DTLS-SRTP** nativo do WebRTC | **SDES-SRTP** (ou DTLS-SRTP via gateway) |
| **Codec de audio** | **Opus 48 kHz** obrigatorio (wideband/fullband, FEC nativo) | **Opus 48 kHz** negociado (PBXs legados em G.711 8 kHz exigem transcodificacao, ex.: `rtpengine`) |
| **Autenticacao TLS** | HTTPS padrao na Graph API + assinatura do Webhook | Certificado TLS valido obrigatorio; **mTLS** suportado apenas quando a Meta conecta ao seu servidor (nao em chamadas de saida) |
| **Quando escolher** | Projetos novos de Voice AI, stacks WebRTC/Python/Node/LiveKit sem PBX legado | Empresas com central telefonica existente (Asterisk, FreeSWITCH, Twilio/LiveKit SIP Trunk) |

---

## 5. Como Cada Peca Resolve a Chamada `wacid.9841`

Repetindo exatamente a ligacao `wacid.9841` com o fluxo oficial da Meta:

```mermaid
sequenceDiagram
  participant U as Celular (WhatsApp)
  participant M as Meta RTC (ICE-lite)
  participant S as Seu Servidor (ICE-controlling)
  participant T as STUN / TURN

  U->>M: Toca em Ligar (WhatsApp Leg)
  M->>S: Webhook POST calls (event="connect", SDP Offer)
  S->>T: Descobre candidatos ICE (STUN / fallback TURN)
  Note over S: 1. setRemoteDescription(Offer)<br/>2. addTrack(audio_local)<br/>3. createAnswer() + setLocalDescription()
  S->>M: Graph API POST /calls (action="pre_accept", SDP Answer)
  M<-->S: Handshake ICE + DTLS-SRTP fecha o tunel de midia
  S->>M: Graph API POST /calls (action="accept", SDP Answer)
  M<==>S: Fluxo continuo bidirecional Opus 48 kHz (zero corte no "Alo?")
```

| Peca do "Cano" | Qual problema especifico ela remove |
| :--- | :--- |
| **1. `addTrack()` antes de `createAnswer()`** | Remove o bug de negociar um SDP sem faixa de audio vinculada, evitando silencio travado e queda por timeout em 20 s. |
| **2. Fluxo em dois passos (`pre_accept` -> `accept`)** | Remove o corte das primeiras silabas ("Alo?"): aquece e fecha ICE + DTLS-SRTP **antes** de sinalizar que a chamada foi atendida. |
| **3. ICE-controlling + STUN + TURN** | Remove falhas de conectividade atras de NATs e firewalls corporativos, garantindo entrega dos pacotes UDP (ou relay via TURN). |
| **4. Codec Opus 48 kHz sobre SRTP** | Remove o audio abafado de 8 kHz da telefonia tradicional e tolera perda leve de pacotes no 4G/5G com FEC nativo e criptografia ponta a ponta na perna. |
| **5. Acao `terminate` explicita** | Garante encerramento limpo da sessao na Meta para evitar chamadas zumbis e erros de medicao/cobranca. |

---

## 6. Regras de Negocio e Cobranca da Meta

Antes de desenhar a experiencia do seu assistente pessoal, as regras da Meta definem o que e gratis e o que exige permissao:

| Direcao da chamada | Quem inicia | Cobranca da Meta | Regra de permissao |
| :--- | :--- | :--- | :--- |
| **User-Initiated** | Voce liga para o assistente | **Gratis ($0)** | Sem permissao previa por chamada. Voce controla horarios (*Call Hours*) e visibilidade do icone de ligacao. |
| **Business-Initiated** | O assistente liga para voce | **Cobrada por duracao** | Exige **permissao explicita** do usuario antes de chamar; tentar ligar sem permissao (ou apos revogacao) retorna o erro **`138006`**. Em paises elegiveis (ex.: Colombia, Mexico), ha tiers baseados em qualidade (`CALLING_TIER_1K` ate `UNLIMITED`). |

**Impacto direto no nosso projeto:** como voce e quem liga para o seu assistente pessoal na maior parte do tempo (*User-Initiated*), o transporte da Meta sai **de graca** (voce paga apenas seu servidor, STUN/TURN e o pipeline de IA). Se quiser que o assistente ligue proativamente para voce (ex.: um lembrete urgente), precisa implementar o fluxo de pedido de permissao da Meta ou mandar primeiro uma mensagem de texto no chat convidando voce a ligar.

---

## Glossario de Termos

- **WhatsApp Leg:** perna de audio entre o aplicativo do usuario e a infraestrutura RTC da Meta. *Evite achar que o celular envia audio direto ao seu backend.*
- **Business Leg:** perna de sinalizacao e midia entre a Meta e o seu servidor (via WebRTC/Opus ou SIP sobre TLS). *Evite confundir com uma API REST comum.*
- **SDP (Session Description Protocol):** formato de texto (RFC 8866) trocado em *Offer* e *Answer* para combinar codec (`Opus/48000`), criptografia e enderecos de rede. *Evite confundir com o fluxo de audio em si.*
- **`pre_accept`:** acao da Graph API enviada antes do `accept` para abrir o tunel WebRTC (ICE + DTLS-SRTP) previamente e eliminar o corte inicial de voz. *Evite pular direto para `accept` em producao.*
- **ICE (Interactive Connectivity Establishment):** mecanismo que testa pares de candidatos de rede para estabelecer a melhor rota de midia (Meta = *ICE-lite*, seu servidor = *ICE-controlling*).
- **STUN:** servidor que informa ao seu backend qual e o IP e a porta publicos atribuidos pelo NAT, sem retransmitir audio.
- **TURN:** servidor de *relay* que encaminha os pacotes de midia quando firewalls ou NATs restritivos bloqueiam conexao direta.
- **Opus 48 kHz:** codec de audio de baixa latencia e alta fidelidade exigido na WhatsApp Calling API, com tolerancia a perda de pacotes (FEC). *Evite forcar G.711 8 kHz sem transcodificacao.*
- **Erro `138006`:** bloqueio da Meta ao tentar iniciar uma chamada *Business-Initiated* sem permissao ativa do usuario.

---

## Check de Fixacao (Aplique o Conceito)

### Pergunta 1
Sua chamada no WhatsApp conecta no celular do usuario, fica muda por cerca de 20 segundos e cai com `status: FAILED`. O log mostra que seu servidor devolveu o `SDP Answer` com sucesso. Qual bug classico de inicializacao WebRTC voce deve checar primeiro?

<details>
<summary>Ver resposta</summary>

Checar se o codigo chamou **`addTrack()` antes de `createAnswer()`** (garantindo uma faixa de audio vinculada no SDP Answer) e se os candidatos **ICE (STUN/TURN)** realmente conseguiram fechar o tunel UDP para iniciar o envio de pacotes Opus dentro da janela de ~20 segundos.

</details>

### Pergunta 2
Os usuarios reclamam que, toda vez que ligam para o assistente, o primeiro "Alo, bom dia!" que eles falam e cortado pela metade, embora o resto da chamada funcione perfeitamente. Qual ajuste no fluxo da Calling API resolve isso?

<details>
<summary>Ver resposta</summary>

Adotar o handshake em dois passos recomendado pela Meta: responder primeiro com **`action: "pre_accept"`** para concluir ICE e DTLS-SRTP antes de atender, e so depois enviar **`action: "accept"`** para liberar o audio bidirecional ja aquecido.

</details>

### Pergunta 3
Voce quer que seu assistente pessoal ligue proativamente para voce as 8h da manha com o resumo do dia, mas ao testar recebe o erro `138006`. Por que isso aconteceu e qual alternativa de custo zero existe?

<details>
<summary>Ver resposta</summary>

Chamadas **Business-Initiated** exigem permissao explicita previa do usuario (e sao cobradas por duracao pela Meta); sem ela, a API bloqueia com erro `138006`. Alem de coletar a permissao oficial, uma alternativa de custo zero na Meta e o assistente enviar um alerta no chat do WhatsApp e **voce ligar** para ele (*User-Initiated*, gratis).

</details>

---

## Fontes Primarias

1. **Meta for Developers - WhatsApp Business Calling API (leitura recomendada a seguir):** guia oficial de webhooks `calls`, acoes `pre_accept`/`accept`/`terminate`, WebRTC SDP, SIP sobre TLS (`wa.meta.vc`), permissoes e erro `138006`. https://developers.facebook.com/docs/whatsapp/cloud-api/calling
2. **RFC 8866 - SDP (Session Description Protocol) e RFC 8445 - ICE:** especificacoes base do contrato Offer/Answer e descoberta de conectividade com STUN/TURN. https://datatracker.ietf.org/doc/html/rfc8866
3. **RFC 6716 - Opus Interactive Audio Codec:** especificacao oficial do codec Opus (48 kHz, baixa latencia, FEC) usado na Business Leg. https://datatracker.ietf.org/doc/html/rfc6716
