"""Writes the README images' sources: banner.html and hld.html, each with a light and a dark theme
(?theme=dark). Render each to PNG at 2x; the README uses the light ones.
Run: docs/architecture/render.sh"""
import json, os

D = os.path.dirname(os.path.abspath(__file__))
B = json.load(open(os.path.join(D, "..", "architecture", "brands.json"), encoding="utf-8"))
L = {
 "phone": '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
 "branch": '<path d="M6 3v12"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
 "sparkles": '<path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0L14.06 8.5a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96l-6.14 1.58a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z"/>',
 "search": '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
 "terminal": '<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>',
 "chat": '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
 "folder": '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
 "database": '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
 "mic": '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4"/>',
 "shield": '<path d="M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.7 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/>',
 "globe": '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
 "server": '<rect width="20" height="8" x="2" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6 6h.01M6 18h.01"/>',
 "cpu": '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/>',
 "clock": '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
}

def ic(n, c, z):
    if n in B:
        return f'<svg viewBox="0 0 24 24" width="{z}" height="{z}"><path d="{B[n]}" fill="{c}"/></svg>'
    return f'<svg viewBox="0 0 24 24" width="{z}" height="{z}" fill="none" stroke="{c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{L[n]}</svg>'

HEAD = '''<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700;800&family=Oxanium:wght@600&display=swap" rel="stylesheet">
<script>if (location.search.includes("theme=dark")) document.documentElement.dataset.theme = "dark";</script>
<style>
:root{--bg:#FFFFFF;--line:#E3E8ED;--line2:#CBD3DB;--ink:#1B2632;--muted:#4A5D72;--subtle:#677A8E;--arrow:#677A8E;
 --sand-bg:#FCFAF7;--sand-line:#E6D5C1;--sand-ink:#5B4630;--sand:#8A6A3F;--git:#B8A58E;
 --tag-bg:#FEF3EA;--tag-line:#F8CFAE;--tag:#B4530C;--bezel:#1B2632;--screen:#E8EEF4;--bar:#CBD3DB;--base:#C3CBD3}
[data-theme=dark]{--bg:#0D1117;--line:#30363D;--line2:#3D4752;--ink:#F0F3F6;--muted:#B6C1CC;--subtle:#8E9DAD;--arrow:#8E9DAD;
 --sand-bg:#1A1712;--sand-line:#5B4630;--sand-ink:#E6D5C1;--sand:#C9A77F;--git:#8A6A3F;
 --tag-bg:#2A170A;--tag-line:#7A3D10;--tag:#F6A25E;--bezel:#4A5866;--screen:#E8EEF4;--bar:#CBD3DB;--base:#8E9DAD}
*{box-sizing:border-box;margin:0}body{background:var(--bg);font-family:Onest,sans-serif;color:var(--ink)}
.eb{font-family:Oxanium;font-weight:600;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--subtle)}
.tile{display:flex;align-items:center;justify-content:center;border-radius:4px;flex:none}
.nm{position:absolute;width:210px;text-align:center;font-weight:700;font-size:16.5px;color:var(--ink);letter-spacing:-.01em}
</style></head><body>'''

def tile(n, c, s, i):
    return f'<div class="tile" style="width:{s}px;height:{s}px;background:color-mix(in srgb,{c} 14%,var(--bg))">{ic(n, c, i)}</div>'

# ---------- CONFIG ----------
NAME = "Voice Agent WhatsApp"
TAGLINE = "Assistente pessoal em Dois Planos:<br>voz sub-800 ms + agente persistente."
STACK = ["Python", "LiveKit Agents", "FastAPI", "Postgres", "Markdown + Git"]
STACK_LOGO = None
INPUTS = [("mic", "#5B5BD6", "Voz"), ("chat", "#2F8A5B", "Chat"), ("clock", "#8E6FCB", "Agenda")]
CORE = ("server", "#C77D2E", "VPS + Docker", "Plano 1 + Plano 2")
CLIENT = ("shield", "#D1495B", "HITL", "WhatsApp")
FOOTER = None

# HLD: devices on the left, VPS platform frame (4 internal tiles) + external AI APIs on the right
PLATFORM = ("server", "#4A5866", "VPS Única · Docker Compose")
LEFT = ("WhatsApp Web / Admin", "WhatsApp (Voz + Chat)")
TILES = [
    (490, 155, "mic", "#5B5BD6", "Plano 1: Voz"),
    (490, 375, "cpu", "#E08A3C", "Plano 2: Agent"),
    (780, 155, "folder", "#2F8A5B", "Markdown + Git"),
    (780, 375, "database", "#D1495B", "Postgres 16"),
    (1070, 265, "sparkles", "#3FA796", "STT · LLM · TTS"),
]

# ---------- banner 1280 x 300 ----------
rows = "".join(f'<div style="display:flex;align-items:center;gap:12px">{tile(n, c, 40, 20)}<span style="font-weight:600;font-size:16px">{l}</span></div>' for n, c, l in INPUTS)
tags = "".join(f'<span style="font-size:13px;font-weight:600;padding:4px 9px;border-radius:4px;background:var(--tag-bg);color:var(--tag);border:1px solid var(--tag-line)">{t}</span>' for t in STACK)
logo = ic(STACK_LOGO, "#F38020", 26) if STACK_LOGO else ""
n, c, name, line = CORE
client = ""
if CLIENT:
    cn, cc, cname, badge = CLIENT
    client = (f'<svg style="position:absolute;left:1094px;top:142px" width="46" height="16"><path d="M2 8 H38" stroke="var(--line2)" stroke-width="1.5" fill="none"/><path d="M36 3 L44 8 L36 13z" fill="var(--line2)"/></svg>'
              f'<div style="position:absolute;left:1140px;top:84px;width:110px;height:134px;border:1px solid color-mix(in srgb,#D1495B 35%,var(--bg));background:color-mix(in srgb,#D1495B 8%,var(--bg));border-radius:4px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px">'
              f'{tile(cn, cc, 50, 26)}<div style="font-weight:700;font-size:15px;text-align:center;line-height:1.2">{cname}</div><span style="font-size:12px;font-weight:700;padding:2px 8px;border-radius:4px;background:#D1495B;color:#fff">{badge}</span></div>')

banner = HEAD + f'''<div style="width:1280px;height:300px;position:relative;border:1px solid var(--line);border-radius:4px;background:var(--bg);overflow:hidden">
<div style="position:absolute;left:56px;top:52px;width:620px">
 <div style="font-weight:800;font-size:52px;line-height:1.04;letter-spacing:-.03em">{NAME}</div>
 <div style="font-size:21px;color:var(--muted);margin-top:14px;line-height:1.35">{TAGLINE}</div>
 <div style="display:flex;gap:8px;margin-top:22px;align-items:center;flex-wrap:wrap">{logo}{tags}</div>
</div>
<div style="position:absolute;left:700px;top:79px;display:flex;flex-direction:column;gap:12px">{rows}</div>
<svg style="position:absolute;left:836px;top:79px" width="110" height="150" fill="none" stroke="var(--line2)" stroke-width="1.5">
 <path d="M8 20 C64 20 54 72 104 72"/><path d="M8 72 H104"/><path d="M8 124 C64 124 54 72 104 72"/></svg>
<div style="position:absolute;left:944px;top:84px;width:150px;height:134px;border:1px solid var(--sand-line);background:var(--sand-bg);border-radius:4px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px">
 {tile(n, c, 50, 26)}<div style="font-weight:700;color:var(--sand-ink);font-size:15px">{name}</div>
 <div style="font-size:12.5px;color:var(--sand)">{line}</div></div>
{client}
</div></body></html>'''
open(os.path.join(D, "banner.html"), "w", encoding="utf-8").write(banner)

# ---------- high-level design 1200 x 500 ----------
def sq(cx, cy, n, c, name, s=104):
    return (f'<div style="position:absolute;left:{cx-s/2}px;top:{cy-s/2}px;width:{s}px;height:{s}px;border:1px solid var(--line2);border-radius:4px;background:color-mix(in srgb,{c} 12%,var(--bg));display:flex;align-items:center;justify-content:center">{ic(n, c, 50)}</div>'
            f'<div class="nm" style="left:{cx-105}px;top:{cy+s/2+12}px">{name}</div>')

mac = '''<svg width="170" height="112" viewBox="0 0 170 112"><rect x="22" y="4" width="126" height="84" rx="6" fill="var(--bezel)"/><rect x="28" y="10" width="114" height="72" rx="2" fill="var(--screen)"/>
<rect x="36" y="18" width="46" height="5" rx="1" fill="var(--bar)"/><rect x="36" y="28" width="70" height="4" rx="1" fill="var(--bar)"/><rect x="36" y="36" width="60" height="4" rx="1" fill="var(--bar)"/><rect x="36" y="44" width="66" height="4" rx="1" fill="var(--bar)"/>
<rect x="36" y="56" width="28" height="18" rx="2" fill="#2F8A5B" opacity=".85"/><path d="M4 92 H166 L160 104 Q158 107 154 107 H16 Q12 107 10 104 Z" fill="var(--base)"/><rect x="72" y="92" width="26" height="4" rx="2" fill="var(--bezel)" opacity=".4"/></svg>'''
phone = '''<svg width="70" height="124" viewBox="0 0 70 124"><rect x="2" y="2" width="66" height="120" rx="12" fill="var(--bezel)"/><rect x="7" y="7" width="56" height="110" rx="8" fill="var(--screen)"/>
<rect x="26" y="11" width="18" height="5" rx="2.5" fill="var(--bezel)"/><rect x="14" y="26" width="34" height="5" rx="1" fill="var(--bar)"/><rect x="14" y="36" width="42" height="4" rx="1" fill="var(--bar)"/><rect x="14" y="44" width="38" height="4" rx="1" fill="var(--bar)"/>
<rect x="24" y="62" width="32" height="14" rx="3" fill="#5B5BD6" opacity=".92"/><rect x="14" y="82" width="30" height="12" rx="3" fill="#2F8A5B" opacity=".85"/><rect x="26" y="108" width="18" height="3" rx="1.5" fill="var(--bar)"/></svg>'''
M = '<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" style="fill:var(--arrow)"/></marker></defs>'
pn, pc, plabel = PLATFORM

# Clean orthogonal paths: left devices -> VPS (Plano 1/2 + Markdown/Postgres) -> External AI APIs
hld = HEAD + f'''<div style="width:1200px;height:500px;position:relative;background:var(--bg)">
<div style="position:absolute;left:368px;top:42px;width:544px;height:434px;border:1px dashed var(--line2);border-radius:4px"></div>
<div style="position:absolute;left:386px;top:56px;display:flex;align-items:center;gap:8px" class="eb">{ic(pn, pc, 18)}<span>{plabel}</span></div>
<div style="position:absolute;left:996px;top:174px" class="eb">APIs de IA</div>
<svg style="position:absolute;left:0;top:0" width="1200" height="500">{M}
<g fill="none" style="stroke:var(--arrow)" stroke-width="1.8" marker-end="url(#a)">
 <path d="M222 155 H432"/>
 <path d="M172 375 H432"/>
 <path d="M300 375 V175 H432"/>
 <path d="M490 250 V317"/>
 <path d="M546 155 H722"/>
 <path d="M546 375 H722"/>
 <path d="M490 278 H1012"/>
</g></svg>
<div style="position:absolute;left:52px;top:100px">{mac}</div><div class="nm" style="left:32px;top:220px">{LEFT[0]}</div>
<div style="position:absolute;left:102px;top:312px">{phone}</div><div class="nm" style="left:32px;top:444px">{LEFT[1]}</div>
{"".join(sq(*t) for t in TILES)}
</div></body></html>'''
open(os.path.join(D, "hld.html"), "w", encoding="utf-8").write(hld)
print(300)
