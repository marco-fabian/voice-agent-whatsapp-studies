# Voice Agent no WhatsApp: Estudos de Arquitetura

Repositório de consulta e estudos técnicos em camadas sobre a arquitetura de um **assistente pessoal por voz que atende ligações no WhatsApp**, combinando engenharia de voz em tempo real com padrões de memória e delegação assíncrona inspirados em agentes autônomos modernos.

## Metodologia de Estudo
Cada camada segue um ciclo de fixação antes de partir para código de produção:
1. **Guia de consulta em Markdown (`README.md`)**: explicação didática completa com diagramas Mermaid, tabelas e exercícios direto no GitHub.
2. **Aula visual interativa (`lesson.html`)**: do problema real, passando pela falha concreta e o porquê, até o nome técnico e a solução.
3. **Vídeo animado narrado (`video.html` / `video.mp4`)**: revisão visual sincronizada com capítulos e marcadores de conceito.
4. **Quiz socrático (`quizzes/`)**: validação de decisões, trade-offs, limites e falhas.
5. **Revisão espaçada (FSRS)**: fixação de longo prazo.

---

## Trilha em Camadas e Progresso

| Camada | Tema | Consulta (.md) | Aula (HTML) | Vídeo | Quiz |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Camada 0** | **Arquitetura em Dois Planos** (Hot Path vs. Plano Assíncrono) | [README.md](./lessons/camada-0-arquitetura-voice-whatsapp/README.md) | [lesson.html](./lessons/camada-0-arquitetura-voice-whatsapp/lesson.html) | [video.html](./lessons/camada-0-arquitetura-voice-whatsapp/video.html) | [quiz](./quizzes/camada-0-arquitetura-voice-whatsapp.md) |
| **Camada 1** | **O "Cano" do WhatsApp** (WhatsApp Business Calling API, WebRTC/Opus vs. SIP, SDP/ICE) | [README.md](./lessons/camada-1-cano-whatsapp/README.md) | [lesson.html](./lessons/camada-1-cano-whatsapp/lesson.html) | [video.html](./lessons/camada-1-cano-whatsapp/video.html) | Em breve |
| **Camada 2** | **Pipeline de Voz** (Cascata `STT -> LLM -> TTS` vs. Speech-to-Speech nativo) | [README.md](./lessons/camada-2-pipeline-voz/README.md) | [lesson.html](./lessons/camada-2-pipeline-voz/lesson.html) | [video.html](./lessons/camada-2-pipeline-voz/video.html) | Em breve |
| **Camada 3** | **Turn-taking, VAD e Barge-in** (End-of-Utterance e cancelamento de buffer) | [README.md](./lessons/camada-3-turn-taking-vad-barge-in/README.md) | [lesson.html](./lessons/camada-3-turn-taking-vad-barge-in/lesson.html) | [video.html](./lessons/camada-3-turn-taking-vad-barge-in/video.html) | Em breve |
| **Camada 4** | **Latência e Tool Calling sem Silêncio Morto** (orçamento `< 800 ms` e subagentes) | [README.md](./lessons/camada-4-latencia-tool-calling/README.md) | [lesson.html](./lessons/camada-4-latencia-tool-calling/lesson.html) | [video.html](./lessons/camada-4-latencia-tool-calling/video.html) | Em breve |
| **Camada 5** | **Memória, Contexto e Thread Unificada** (Markdown + Git vs. RAG vetorial, compactação) | [README.md](./lessons/camada-5-memoria-contexto-thread-unificada/README.md) | [lesson.html](./lessons/camada-5-memoria-contexto-thread-unificada/lesson.html) | [video.html](./lessons/camada-5-memoria-contexto-thread-unificada/video.html) | Em breve |
| **Camada 6** | **Economia por Minuto, Segurança e Governança** (Unit economics e human-in-the-loop) | [README.md](./lessons/camada-6-economia-seguranca-governanca/README.md) | [lesson.html](./lessons/camada-6-economia-seguranca-governanca/lesson.html) | [video.html](./lessons/camada-6-economia-seguranca-governanca/video.html) | Em breve |

---

## Notas Complementares e Referências

- **[Building Persistent Agents (LangChain) aplicado ao Plano 2](./notes/persistent-agents-langchain-whitepaper.md)**: resumo arquitetural do white paper de Persistent Agents (os 4 pilares, analogia do Hospital, Dreaming, Heartbeats/Self-Scheduling, Priority Queues, Brain vs. Hands, Observabilidade e Governança fora do prompt) conectado diretamente às Camadas 0 a 6 do Voice Agent no WhatsApp.

---

## Estrutura do Repositório

```text
.
├── lessons/
│   ├── camada-0-arquitetura-voice-whatsapp/
│   ├── camada-1-cano-whatsapp/
│   ├── camada-2-pipeline-voz/
│   ├── camada-3-turn-taking-vad-barge-in/
│   ├── camada-4-latencia-tool-calling/
│   ├── camada-5-memoria-contexto-thread-unificada/
│   └── camada-6-economia-seguranca-governanca/
│       ├── README.md       # Guia didático completo em Markdown (leitura direta no GitHub)
│       ├── lesson.html     # Aula visual interativa
│       ├── video.html      # Página de teatro (capítulos, conceitos e quiz)
│       ├── video.mp4       # Vídeo animado narrado em 1080p
│       ├── poster.jpg      # Capa do vídeo
│       ├── script.json     # Roteiro falado
│       ├── scenes.tsx      # Animação Remotion
│       └── page.json       # Metadados dos capítulos e quiz
├── notes/                  # Notas complementares, white papers e referências arquiteturais
└── quizzes/                # Perguntas socráticas e respostas modelo por camada
```

> **Como estudar:** leia o `README.md` de cada camada direto pelo GitHub para consulta rápida, ou clone o repositório e abra `lesson.html` e `video.html` no navegador.
