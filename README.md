# Voice Agent no WhatsApp — Estudos de Arquitetura

Repositório de estudos técnicos em camadas sobre a arquitetura de um **assistente pessoal por voz que atende ligações no WhatsApp**, combinando engenharia de voz em tempo real com padrões de memória e delegação assíncrona inspirados em agentes autônomos modernos.

## Metodologia de Estudo
Cada camada segue um ciclo de fixação antes de partir para código de produção:
1. **Aula visual (`lesson.html`)** — do problema real → falha concreta → por quê → nome técnico → solução.
2. **Vídeo animado narrado (`video.html` / `video.mp4`)** — revisão visual sincronizada com capítulos e marcadores de conceito.
3. **Quiz socrático (`quizzes/`)** — validação de decisões, trade-offs, limites e falhas.
4. **Revisão espaçada (FSRS)** — fixação de longo prazo.

---

## Trilha em Camadas & Progresso

| Camada | Tema | Aula | Vídeo | Quiz |
| :--- | :--- | :---: | :---: | :---: |
| **Camada 0** | **Arquitetura em Dois Planos** (Hot Path vs. Plano Assíncrono) | [lesson.html](./lessons/camada-0-arquitetura-voice-whatsapp/lesson.html) | [video.html](./lessons/camada-0-arquitetura-voice-whatsapp/video.html) | Em breve |
| **Camada 1** | **O "Cano" do WhatsApp** (WhatsApp Business Calling API, WebRTC/Opus vs. SIP, SDP/ICE) | — | — | — |
| **Camada 2** | **Pipeline de Voz** (Cascata `STT → LLM → TTS` vs. Speech-to-Speech nativo) | — | — | — |
| **Camada 3** | **Turn-taking, VAD e *Barge-in*** (End-of-Utterance e cancelamento de buffer) | — | — | — |
| **Camada 4** | **Latência & Tool Calling sem Silêncio Morto** (orçamento `< 800 ms` e subagentes) | — | — | — |
| **Camada 5** | **Memória, Contexto e Thread Unificada** (Markdown + Git vs. RAG vetorial, compactação) | — | — | — |
| **Camada 6** | **Economia por Minuto, Segurança e Governança** (Unit economics e *human-in-the-loop*) | — | — | — |

---

## Estrutura do Repositório

```text
.
├── lessons/
│   └── camada-0-arquitetura-voice-whatsapp/
│       ├── lesson.html     # Aula visual interativa
│       ├── video.html      # Página de teatro (capítulos, conceitos e quiz)
│       ├── video.mp4       # Vídeo animado narrado em 1080p
│       ├── poster.jpg      # Capa do vídeo
│       ├── script.json     # Roteiro falado
│       ├── scenes.tsx      # Animação Remotion
│       └── page.json       # Metadados dos capítulos e quiz
└── quizzes/                # Registros de quizzes e aprendizados por camada
```

> **Como visualizar localmente:** clone o repositório e abra `lessons/<camada>/lesson.html` ou `lessons/<camada>/video.html` diretamente no navegador (ou sirva com `python -m http.server`).
