#!/usr/bin/env python3
"""One map per critical flow (docs/architecture/flows/*.svg) for the WhatsApp Personal Voice Agent.
Run: docs/architecture/render.sh"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from draw import box, arrow, svg  # also regenerates v1.svg

OUT = os.path.join(os.path.dirname(__file__), "flows")
os.makedirs(OUT, exist_ok=True)

def save(name, w, h, title, sub, parts):
    open(os.path.join(OUT, name + ".svg"), "w", encoding="utf-8").write(svg(w, h, title, sub, "".join(parts)))

# Shared component factories (identical role colors and names to v1.svg)
user = lambda x, y, cap=None: box(x, y, "Usuário", "WhatsApp voz · chat", "slate", cap, icons=("smartphone", "mic"))
meta = lambda x, y, cap=None: box(x, y, "Meta Cloud API", "Calling · Webhooks", "slate", cap, icons=("chat",), kind="api")
gw = lambda x, y, cap=None, sub="HMAC rawBody · SDP · HITL": box(x, y, "gateway-api", sub, "indigo", cap, icons=("shield",), kind="part")
voice = lambda x, y, cap=None: box(x, y, "voice-worker", "Plano 1 · VAD · EOU · Barge-in", "indigo", cap, icons=("mic",), kind="part")
lk = lambda x, y, cap=None: box(x, y, "livekit + coturn", "WebRTC Opus · STUN/TURN", "orange", cap, icons=("globe",))
ai = lambda x, y, cap=None: box(x, y, "STT / LLM / TTS", "Deepgram · LLM · Cartesia", "teal", cap, icons=("sparkles",), kind="api")
agent = lambda x, y, cap=None, sub="Plano 2 · Fila · Harness": box(x, y, "agent-worker", sub, "indigo", cap, icons=("cpu",), kind="part")
tgw = lambda x, y, cap=None, sub="Regra dos 2 · OAuth · Caps": box(x, y, "tool-gateway", sub, "indigo", cap, icons=("lock",), kind="part")
tools = lambda x, y, cap=None: box(x, y, "Tools MVP", "Calendar · Web · Gmail RO", "teal", cap, icons=("search",), kind="api")
db = lambda x, y, cap=None, sub="threads · events · jobs · HITL": box(x, y, "Postgres 16", sub, "red", cap, icons=("database",))
vault = lambda x, y, cap=None: box(x, y, "memory-vault", "Markdown · skills · Git", "green", cap, icons=("folder", "branch"))
sched = lambda x, y, cap=None: box(x, y, "scheduler", "crons · heartbeats · self-sched", "purple", cap, icons=("clock",), kind="part")
dream = lambda x, y, cap=None, sub="compactação · ONE_PAGER": box(x, y, "dreaming", sub, "purple", cap, icons=("sparkles",), kind="part")

# Flow 1 · Ligação de Voz no Hot Path
save("1-voice-hot-path", 1640, 510,
     "Fluxo 1 · Ligação de Voz no Hot Path (< 800 ms)",
     "Sinalização SDP rápida evita o timeout de 20 s da Meta; barge-in limpa o buffer em < 150 ms e salva só o trecho ouvido.", [
    user(40, 140, "tarifa $0 user-initiated"),
    meta(430, 140),
    gw(830, 140, "valida X-Hub-Signature-256"),
    lk(1240, 140),
    db(390, 350, "Event Log com playout_ms"),
    voice(830, 350, "ONE_PAGER em Prompt Cache"),
    ai(1280, 350, "streaming + Preemptive Gen"),
    arrow([(260, 172), (430, 172)], "1. ligar", flow="voice", dy=-20),
    arrow([(650, 158), (830, 158)], "2. SDP Offer", flow="voice", dy=-20),
    arrow([(830, 190), (650, 190)], "3. SDP Answer", flow="voice", dy=20),
    arrow([(1050, 172), (1240, 172)], "2b. abrir sala", flow="voice", dy=-20),
    arrow([(1350, 204), (1350, 276), (940, 276), (940, 350)], "4. WebRTC Opus bidirecional", at=0.5, flow="voice", both=True),
    arrow([(1050, 382), (1280, 382)], "5. STT · LLM · TTS", flow="voice", dy=-20, both=True),
    arrow([(830, 382), (610, 382)], "6. barge-in truncado", flow="mem", dy=-20),
])

# Flow 2 · Delegação Assíncrona e Tool Calling sem Silêncio Morto
save("2-async-tool-delegation", 1640, 520,
     "Fluxo 2 · Delegação Assíncrona e Tool Calling sem Silêncio Morto",
     "O Plano 1 fala um filler determinístico em ~625 ms e libera o microfone; o Plano 2 executa com AbortSignal e responde na voz ou no chat.", [
    voice(40, 140, "nunca bloqueia em API externa"),
    db(490, 140, sub="jobs (prio 100) · events"),
    agent(930, 140, "progressive disclosure"),
    tgw(1360, 140),
    tools(1360, 360, "Calendar · Busca Web"),
    gw(490, 360, "entrega se chamada encerrou"),
    user(40, 360, "voz ativa ou chat WhatsApp"),
    arrow([(260, 158), (490, 158)], "1. enfileira + AbortSignal", flow="async_bg", dy=-20),
    arrow([(710, 158), (930, 158)], "2. SKIP LOCKED", flow="async_bg", dy=-20),
    arrow([(1150, 172), (1360, 172)], "3. chamar tool", flow="async_bg", dy=-20),
    arrow([(1470, 204), (1470, 360)], "4. OAuth na borda", flow="hitl", both=True),
    arrow([(930, 190), (710, 190)], "5. salvar resultado", flow="async_bg", dy=20),
    arrow([(490, 190), (260, 190)], "6a. NOTIFY -> voz", flow="voice", dy=20),
    arrow([(600, 204), (600, 360)], "6b. entrega no chat", flow="async_bg"),
    arrow([(490, 392), (260, 392)], "7. link / resumo", flow="voice", dy=-20),
])

# Flow 3 · Human-in-the-Loop (HITL) e Governança Fora de Banda
save("3-hitl-governance", 1640, 520,
     "Fluxo 3 · Human-in-the-Loop (HITL) e Governança Fora de Banda",
     "Ações irreversíveis estacionam no Postgres com 0% CPU ativa e só executam após clique humano assinado no WhatsApp.", [
    agent(40, 140, "tenta ação RED_HITL"),
    tgw(480, 140, sub="Regra dos 2 · hash · OAuth"),
    db(920, 140, "WAITING_APPROVAL (0% CPU)"),
    gw(1360, 140, sub="cartão [Confirmar]/[Cancelar]"),
    user(1360, 360, "vê destinatário e valor reais"),
    tools(480, 360, "executa só após aprovação"),
    arrow([(260, 172), (480, 172)], "1. pedir ação", flow="hitl", dy=-20),
    arrow([(700, 158), (920, 158)], "2. gravar hash + pausar", flow="hitl", dy=-20),
    arrow([(1140, 158), (1360, 158)], "3. enviar cartão", flow="hitl", dy=-20),
    arrow([(1415, 204), (1415, 360)], "4. WhatsApp", at=0.34, flow="voice"),
    arrow([(1535, 360), (1535, 204)], "5. clique", at=0.34, flow="hitl"),
    arrow([(1360, 190), (1140, 190)], "6. HMAC ok -> retomar", flow="hitl", dy=20),
    arrow([(920, 190), (700, 190)], "7. validar hash", flow="hitl", dy=20),
    arrow([(590, 204), (590, 360)], "8. injetar OAuth + executar", flow="hitl"),
])

# Flow 4 · Memória, Compactação Out-of-Band e Dreaming Noturno
save("4-memory-dreaming", 1580, 460,
     "Fluxo 4 · Memória, Compactação Out-of-Band e Dreaming (03:00)",
     "Consolida eventos fora do Hot Path, resolve contradições, versiona no Git e mantém ONE_PAGER <= 1.200 tokens.", [
    sched(40, 190, "pós-chamada e cron 03:00"),
    dream(420, 190, sub="resolve contradições"),
    db(920, 95, "events desde last_dream_seq"),
    vault(920, 285, "ONE_PAGER · TASKS · daily/"),
    voice(1320, 285, "lê ONE_PAGER no boot"),
    arrow([(260, 222), (420, 222)], "1. dispara job", flow="cron", dy=-20),
    arrow([(530, 190), (530, 127), (920, 127)], "2. lê events · 5. watermark", at=0.5, flow="mem"),
    arrow([(530, 254), (530, 317), (920, 317)], "3. grava MD · 4. git commit", at=0.5, flow="mem"),
    arrow([(1140, 317), (1320, 317)], "6. cache estático", flow="voice", dy=-20),
])

# Flow 5 · Proatividade (Heartbeats, Self-Scheduling e Mid-run Steering)
save("5-proactive-scheduling", 1640, 520,
     "Fluxo 5 · Proatividade (Heartbeats, Self-Scheduling e Mid-run Steering)",
     "O agente agenda seus próprios check-ins respeitando quiet hours e spend caps; respostas do usuário redirecionam o job em andamento.", [
    sched(40, 150, "HEARTBEAT.md + schedules"),
    db(480, 150, "priority=20 (voz fura fila)"),
    agent(920, 150, sub="Plano 2 · steering_messages"),
    gw(1360, 150, sub="alerta no chat + HMAC"),
    user(1360, 370, "manda ajuste no meio do job"),
    tgw(920, 370, "checa spend cap horário"),
    arrow([(260, 182), (480, 182)], "1. schedule venceu", flow="cron", dy=-20),
    arrow([(700, 182), (920, 182)], "2. SKIP LOCKED", flow="async_bg", dy=-20),
    arrow([(1030, 214), (1030, 370)], "3. tools + cap ok", flow="hitl", both=True),
    arrow([(1140, 182), (1360, 182)], "4. notificar se relevante", flow="cron", dy=-20),
    arrow([(1415, 214), (1415, 370)], "5. alerta chat", at=0.34, flow="voice"),
    arrow([(1535, 370), (1535, 214)], "6. ajuste", at=0.34, flow="async_bg"),
    arrow([(1470, 150), (1470, 100), (590, 100), (590, 150)], "7. mid-run steering -> job ativo", at=0.5, flow="async_bg"),
])

print("flows ok")
