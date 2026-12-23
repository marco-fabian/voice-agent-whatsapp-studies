#!/usr/bin/env python3
"""Draws the architecture map (LLD, docs/architecture/v1.svg) for the WhatsApp Personal Voice Agent.
Run: docs/architecture/render.sh"""
import html, json, os

BRANDS = json.load(open(os.path.join(os.path.dirname(__file__), "brands.json"), encoding="utf-8"))
LUCIDE = {
    "cpu": '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/>',
    "lock": '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    "branch": '<path d="M6 3v12"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
    "queue": '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    "workflow": '<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>',
    "database": '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
    "key": '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
    "search": '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    "sparkles": '<path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0L14.06 8.5a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96l-6.14 1.58a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z"/>',
    "terminal": '<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>',
    "chat": '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
    "laptop": '<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>',
    "smartphone": '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
    "play": '<polygon points="6 3 20 12 6 21 6 3"/>',
    "globe": '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    "users": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    "box": '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>',
    "mic": '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4"/>',
    "folder": '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    "clock": '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    "user": '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    "shield": '<path d="M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.7 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/>',
    "server": '<rect width="20" height="8" x="2" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6 6h.01M6 18h.01"/>',
    "bell": '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
}

def glyph(name, x, y, size=24, color="#fff"):
    k = size / 24
    if name in BRANDS:
        return f'<path transform="translate({x},{y}) scale({k})" d="{BRANDS[name]}" fill="{color}"/>'
    return f'<g transform="translate({x},{y}) scale({k})" fill="none" stroke="{color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{LUCIDE[name]}</g>'

# One color per ROLE: slate = outside · indigo = deployable · green = files/Git · red = Postgres
# orange = media/async · teal = external AI/tools · purple = scheduled/proactive
C = dict(indigo="#5B5BD6", purple="#8E6FCB", teal="#3FA796", green="#2F8A5B", red="#D1495B", orange="#E08A3C", slate="#4A5866")
DARK = dict(indigo="#3B3BA8", purple="#5E4396", teal="#22705F", green="#1F5E3D", red="#9C2C3B", orange="#9A5512", slate="#2E3944")
NAVY, MUTED, BG, LINE = "#1B2632", "#4A5D72", "#FCFAF7", "#677A8E"
W, H = 220, 64

def box(x, y, title, sub, color, caption=None, w=W, icons=(), kind="service"):
    ink = "#fff" if kind == "service" else (DARK[color] if kind == "part" else C[color])
    if kind == "service":
        t = f'<rect x="{x}" y="{y}" width="{w}" height="{H}" rx="6" fill="{C[color]}"/>'
    elif kind == "part":
        t = f'<rect x="{x}" y="{y}" width="{w}" height="{H}" rx="6" fill="{C[color]}" fill-opacity="0.2"/>'
    else:
        t = f'<rect x="{x}" y="{y}" width="{w}" height="{H}" rx="6" fill="#fff" stroke="{C[color]}" stroke-width="2" stroke-dasharray="5 4"/>'
    for i, name in enumerate(icons):
        t += glyph(name, x + 13 + i * 28, y + 20, size=22, color=ink)
    left = x + (14 + 28 * len(icons) if icons else 0)
    cx = left + (x + w - left) / 2
    t += f'<text x="{cx}" y="{y + 27}" text-anchor="middle" class="t" style="fill:{ink}">{html.escape(title)}</text>'
    t += f'<text x="{cx}" y="{y + 47}" text-anchor="middle" class="s" style="fill:{ink}">{html.escape(sub)}</text>'
    if caption:
        t += f'<text x="{x + w/2}" y="{y + H + 18}" text-anchor="middle" class="c">{html.escape(caption)}</text>'
    return t

def devices(cx, y, names, label):
    tw = 6.6 * len(label); iw = 20 * len(names); x = cx - (iw + 6 + tw) / 2
    t = "".join(f'<g transform="translate({x + i*20},{y - 13}) scale(0.67)" fill="none" stroke="{MUTED}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{LUCIDE[n]}</g>' for i, n in enumerate(names))
    return t + f'<text x="{x + iw + 6}" y="{y}" class="c">{html.escape(label)}</text>'

FLOW = dict(voice="#5B5BD6", async_bg="#E08A3C", hitl="#D1495B", mem="#2F8A5B", cron="#8E6FCB")
FLOW_MARKERS = "".join(f'<marker id="m-{k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{v}"/></marker>' for k, v in FLOW.items())

def legend(x, y, items):
    t = ""
    for k, name in items:
        t += f'<path d="M{x},{y} L{x+28},{y}" class="a" style="stroke:{FLOW[k]};stroke-width:2.2"/><text x="{x+36}" y="{y+4}" class="lg">{html.escape(name)}</text>'
        x += 54 + 7.6 * len(name)
    return t

def arrow(points, label=None, at=0.5, both=False, flow=None, dy=0, dx=0):
    d = "M" + " L".join(f"{x},{y}" for x, y in points)
    style = f' style="stroke:{FLOW[flow]};stroke-width:2.2"' if flow else ""
    end = f"m-{flow}" if flow else "m"
    start_attr = f' marker-start="url(#{end})"' if both else ""
    t = f'<path d="{d}" class="a"{style} marker-end="url(#{end})"{start_attr}/>'
    if label:
        segs = list(zip(points, points[1:]))
        (x1, y1), (x2, y2) = max(segs, key=lambda s: abs(s[1][0]-s[0][0]) + abs(s[1][1]-s[0][1]))
        lx, ly = x1 + (x2 - x1) * at + dx, y1 + (y2 - y1) * at + dy
        w = 7.1 * len(label) + 18
        t += f'<rect x="{lx - w/2}" y="{ly - 11}" width="{w}" height="22" rx="11" fill="{FLOW[flow] if flow else NAVY}"/>'
        t += f'<text x="{lx}" y="{ly + 4}" text-anchor="middle" class="p">{html.escape(label)}</text>'
    return t

def svg(width, height, title, subtitle, body):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="{width}" height="{height}" font-family="Onest, Inter, system-ui, sans-serif">
<defs>
<marker id="m" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{LINE}"/></marker>
{FLOW_MARKERS}
<style>.t{{fill:#fff;font-size:14.5px;font-weight:700}}.s{{fill:#fff;font-size:11.5px;opacity:.92}}.c{{fill:{MUTED};font-size:12px}}
.a{{fill:none;stroke:{LINE};stroke-width:1.6;stroke-dasharray:6 5}}.p{{fill:#fff;font-size:11.2px;font-weight:600}}
.h{{fill:{NAVY};font-size:22px;font-weight:800}}.hs{{fill:{MUTED};font-size:13px}}.g{{fill:none;stroke:#E6D5C1;stroke-width:1.5;stroke-dasharray:2 4}}.gl{{fill:#8C6A43;font-size:12px;font-weight:600}}.lg{{fill:{NAVY};font-size:13px;font-weight:600}}</style>
</defs>
<rect width="100%" height="100%" fill="{BG}"/>
<text x="32" y="42" class="h">{html.escape(title)}</text><text x="32" y="64" class="hs">{html.escape(subtitle)}</text>
{body}
</svg>'''

# ---------- v1 LLD ----------
# Columns: outside (A) | deployable Python monorepo (X1, X2) | VPS services (X3) | external APIs (X4)
# Rows: 1 = Voice Hot Path (Plane 1) | 2 = Async Persistent Runtime (Plane 2) | 3 = Tool Governance | 4 = Dreaming & Memory
A, X1, X2, X3, X4 = 40, 470, 860, 1250, 1620
R1, R2, R3, R4 = 185, 385, 550, 710
v = []

# Outer groups
v.append('<rect x="24" y="138" width="252" height="352" rx="10" class="g"/><text x="38" y="158" class="gl">USUÁRIO E WHATSAPP</text>')
v.append('<rect x="414" y="92" width="1096" height="714" rx="10" class="g"/>' + glyph("server", 428, 100, 16, "#8C6A43") + '<text x="452" y="113" class="gl">VPS ÚNICA · DOCKER COMPOSE</text>')
v.append('<rect x="442" y="152" width="666" height="638" rx="8" fill="#5B5BD6" fill-opacity="0.06" stroke="#5B5BD6" stroke-width="1.5" stroke-dasharray="6 4"/>'
         '<text x="456" y="776" class="gl" style="fill:#5B5BD6">PYTHON MONOREPO (FASTAPI + LIVEKIT AGENTS)</text>')
v.append('<rect x="1596" y="138" width="268" height="504" rx="10" class="g"/><text x="1610" y="158" class="gl">APIs EXTERNAS</text>')

# External: User & Meta
v.append(box(A, R1, "Usuário", "ligação de voz · chat", "slate", icons=("smartphone", "mic")) + devices(A + 110, R1 + 84, ("smartphone",), "WhatsApp (allowlist)"))
v.append(box(A, R2, "Meta Cloud API", "Calling · Webhooks", "slate", "tarifa $0 user-initiated", icons=("chat",), kind="api"))

# Deployable parts (X1, X2)
v.append(box(X1, R1, "gateway-api", "HMAC rawBody · SDP · HITL", "indigo", icons=("shield",), kind="part"))
v.append(box(X2, R1, "voice-worker", "Plano 1 · VAD · EOU · Barge-in", "indigo", icons=("mic",), kind="part"))
v.append(box(X1, R2, "scheduler", "crons · heartbeats · self-sched", "purple", icons=("clock",), kind="part"))
v.append(box(X2, R2, "agent-worker", "Plano 2 · Fila · Harness", "indigo", icons=("cpu",), kind="part"))
v.append(box(X2, R3, "tool-gateway", "Regra dos 2 · OAuth · Caps", "indigo", icons=("lock",), kind="part"))
v.append(box(X2, R4, "dreaming", "compactação · ONE_PAGER", "purple", icons=("sparkles",), kind="part"))

# VPS managed/self-hosted services (X3)
v.append(box(X3, R1, "livekit + coturn", "WebRTC Opus · STUN/TURN", "orange", icons=("globe",)))
v.append(box(X3, R2, "Postgres 16", "threads · events · jobs · HITL", "red", icons=("database",)))
v.append(box(X3, R4, "memory-vault", "Markdown · skills · Git", "green", "ONE_PAGER no boot do Plano 1", icons=("folder", "branch")))

# External APIs (X4)
v.append(box(X4, R1, "STT / LLM / TTS", "Deepgram · LLM · Cartesia", "teal", "interface plugável p/ S2S", icons=("sparkles",), kind="api"))
v.append(box(X4, R3, "Tools MVP", "Calendar · Web · Gmail RO", "teal", "acesso só via tool-gateway", icons=("search",), kind="api"))

# --- Arrows (planar nested routing: zero crossings) ---
# 1. Voice Hot Path (Plane 1)
v.append(arrow([(150, R1 + 92), (150, R2)], "voz · texto · HITL", flow="voice"))
v.append(arrow([(260, R2 + 32), (365, R2 + 32), (365, R1 + 32), (470, R1 + 32)], "webhooks · SDP", at=0.5, flow="voice"))
v.append(arrow([(580, R1), (580, 128), (1360, 128), (1360, R1)], "criar sala · SDP Answer", at=0.5, flow="voice"))
v.append(arrow([(1080, R1 + 32), (1250, R1 + 32)], "WebRTC Opus", flow="voice", dy=-20, both=True))
v.append(arrow([(1030, R1 + 64), (1030, 282), (1558, 282), (1558, R1 + 32), (1620, R1 + 32)], "streaming STT · LLM · TTS", at=0.55, flow="voice"))

# 2. Async delegation & unified state (nested cleanly below y=282)
v.append(arrow([(950, R1 + 64), (950, 316), (1360, 316), (1360, R2)], "job async · log truncado", at=0.45, flow="async_bg"))
v.append(arrow([(580, R1 + 64), (580, 350), (1295, 350), (1295, R2)], "chat · HITL · steering", at=0.32, flow="hitl"))
v.append(arrow([(1080, R2 + 32), (1250, R2 + 32)], "SKIP LOCKED", flow="async_bg", dy=-20, both=True))
v.append(arrow([(970, R2 + 64), (970, R3)], "executar tool", flow="async_bg"))

# 3. Tool Governance & HITL
v.append(arrow([(1080, R3 + 32), (1620, R3 + 32)], "OAuth na borda · Regra dos 2", at=0.5, flow="hitl"))
v.append(arrow([(1040, R3), (1040, 498), (1360, 498), (1360, R2 + 64)], "HITL · audit · cap", at=0.5, flow="hitl"))

# 4. Proactive scheduling
v.append(arrow([(690, R2 + 32), (860, R2 + 32)], "schedules", flow="cron", dy=-20))

# 5. Memory & Dreaming
v.append(arrow([(895, R2 + 64), (895, 496), (765, 496), (765, R4 + 32), (860, R4 + 32)], "dreaming 03:00", at=0.5, flow="mem"))
v.append(arrow([(1080, R4 + 32), (1250, R4 + 32)], "Markdown + Git", flow="mem", dy=-20))

# Legend
v.append(legend(40, 846, [
    ("voice", "Plano 1: Voz (< 800 ms)"),
    ("async_bg", "Plano 2: Delegação async"),
    ("hitl", "Governança e HITL"),
    ("cron", "Proatividade (schedules)"),
    ("mem", "Memória e Dreaming"),
]))

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "v1.svg")
open(out, "w", encoding="utf-8").write(svg(
    1890, 876,
    "WhatsApp Personal Voice Agent · Blueprint v1",
    "Dois Planos em Python (LiveKit Agents + FastAPI) em VPS única: Hot Path de voz sub-800 ms, runtime durável em Postgres e memória em Markdown + Git.",
    "".join(v),
))
print("v1 ok")
