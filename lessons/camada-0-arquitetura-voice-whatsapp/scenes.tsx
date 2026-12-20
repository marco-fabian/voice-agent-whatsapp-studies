/**
 * Camada 0: Arquitetura em Dois Planos para Voice Agents no WhatsApp (~3:27).
 * Cena contínua em morphing:
 *   Você ↔ Assistente (pedido do dentista) → Meta RTC entra no meio → Loop único trava (0.0s → 9.4s com Histórico 35k, Calendar, Gmail)
 *   → Dois relógios incompatíveis (< 500ms / < 1s / > 2s vs. 2 a 30s) + Business Leg WebRTC/Opus
 *   → Reveal: Dois Planos → Hot Path (< 800ms) no topo + Plano Assíncrono embaixo
 *   → Mesmo pedido: Contexto enxuto (Git Markdown out-of-band) + Delegação assíncrona (620ms resposta + Calendar/Gmail em paralelo)
 *   → Retorno na voz + Chat WhatsApp + Barge-in cortando buffer ao vivo → Frase final.
 */
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Bot, Clock, Cpu, Database, GitBranch, MessageSquare, Phone, Radio, Zap} from 'lucide-react';
import {Cue, D, makePoster, makeStage, measure, MONO, Reveal, revealCues, Scene, useFontsReady, useT, W} from '../ds';
import {BLUE, Box, env, G, Glyphs, kf, LogoSvg, makeAt, mix, Obj, Roll, Sig, useK, Wire} from '../kit';
import A from './current.anchors.json';
import WORDS from './current.words.json';

const a = A as Record<string, number>;
const at = makeAt(WORDS as any);
const RED = '#E5736B', GREEN = '#7ED3A0', TEAL = '#4EC5B5';
const END = a.end;
const sig = (x: number, c?: string, back?: boolean): Sig => ({at: x, c, back});

const T = {
  liga: at('liga pelo WhatsApp'),
  assist: at('assistente pessoal'),
  quinta: at('quinta'),
  chatTxt: at('chat por texto'),
  ouvido: at('telefone no ouvido'),
  loop: at('unico loop'),
  meta: at('servidor da Meta'),
  stt: at('seiscentos milissegundos'),
  tok: at('trinta e cinco mil'),
  sil: at('silencio absoluto'),
  alo: at('alo'),
  gcal: at('Google Calendar'),
  gmail: at('Gmail'),
  nove: at('nove virgula quatro'),
  quebrou: at('ligacao quebrou'),
  clocks: at('dois relogios'),
  ms500: at('quinhentos milissegundos'),
  s1: at('um segundo'),
  s2: at('dois segundos parece'),
  outro: at('outro relogio'),
  bleg: at('Business Leg'),
  opus: at('codec Opus'),
  twoPlanes: at('Arquitetura em Dois Planos'),
  hotPath: at('Hot Path'),
  asyncP: at('Plano Assincrono'),
  duas: at('duas coisas'),
  repeat: at('mesmo pedido'),
  enxuto: at('contexto enxuto'),
  git: at('Markdown no Git'),
  deleg: at('delegacao assincrona'),
  ms620: at('seiscentos e vinte'),
  subC: at('subagente consulta'),
  res: at('resultado chega'),
  chatW: at('chat do WhatsApp'),
  barge: at('barge-in'),
  numa: at('Numa frase'),
  pesado: at('trabalho pesado'),
};

/** Wire from edge to edge (any angle) with fill->drain signals. */
const CWire: React.FC<{a: Obj; b: Obj; draw: number; undraw?: number; sigs?: Sig[]; dim?: number}> = ({a, b, draw, undraw = 0, sigs = [], dim = 0}) => {
  const t = useT();
  const edge = (q: Obj, dx: number, dy: number) => {
    const s = Math.min(q.w / 2 / Math.abs(dx || 1e-6), q.h / 2 / Math.abs(dy || 1e-6));
    return [q.x + dx * s, q.y + dy * s];
  };
  const dx = b.x - a.x, dy = b.y - a.y;
  const [x1, y1] = edge(a, dx, dy), [x2, y2] = edge(b, -dx, -dy);
  const L = Math.max(0, draw - undraw);
  if (L < 0.005) return null;
  return (
    <svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: 1 - 0.65 * dim}} width={W} height={1080}>
      <line x1={x1} y1={y1} x2={mix(x1, x2, L)} y2={mix(y1, y2, L)} stroke={G.g4} strokeWidth={2} />
      {L > 0.99 && sigs.map((g, i) => {
        const h = Math.min(1, Math.max(0, (t - g.at) / 0.5));
        const tl = Math.min(1, Math.max(0, (t - g.at - 0.35) / 0.45));
        if (h <= 0 || tl >= 1) return null;
        const [f0, f1] = g.back ? [1 - h, 1 - tl] : [tl, h];
        return <line key={i} x1={mix(x1, x2, f0)} y1={mix(y1, y2, f0)} x2={mix(x1, x2, f1)} y2={mix(y1, y2, f1)} stroke={g.c ?? BLUE} strokeWidth={4} strokeLinecap="round" />;
      })}
    </svg>
  );
};

/** Generate gentle periodic traffic pulses between two timestamps so active connections never feel dead. */
const pulses = (from: number, to: number, step: number, c: string, back = false): Sig[] => {
  const out: Sig[] = [];
  for (let x = from; x < to; x += step) out.push(sig(x, c, back));
  return out;
};

const Main = () => {
  useFontsReady();
  const t = useT();
  const k = useK();
  const X = (f: [number, number][]) => kf(t, f);
  const lw = (labels: string[], size: number, icon = 32) => 2 * 36 + icon + 18 + Math.max(...labels.map((l) => measure(l, size)));

  /* ── transições contínuas entre fases ── */
  const toB = X([[T.loop - 0.3, 0], [T.loop + 0.9, 1]]);           // intro → loop único
  const toC = X([[T.clocks - 0.2, 0], [T.clocks + 1.0, 1]]);       // loop único → dois relógios (split vertical)
  const toD = X([[T.hotPath - 0.2, 0], [T.hotPath + 0.9, 1]]);     // dois relógios → dois planos
  const toE = X([[T.repeat, 0], [T.repeat + 0.8, 1]]);             // dois planos → exemplo repetido
  const toG = X([[T.numa - 0.2, 0], [T.numa + 0.9, 1]]);           // fechamento

  /* ── 1. USUÁRIO (Você) ── */
  const usrW = lw(['Você', 'Alô? Caiu?', 'Interrupção'], 32);
  const USR: Obj = {
    x: mix(560, 235, toB),
    y: 540,
    w: usrW,
    h: 104,
    o: k(T.liga - 0.2, 0.5),
  };
  USR.hot = Math.max(
    env(t, T.quinta, T.quinta + 1.4),
    env(t, T.alo, T.alo + 2.4),
    env(t, T.nove + 1.0, T.quebrou + 1.5),
    env(t, T.ms620 + 0.6, T.ms620 + 2.2),
    env(t, T.res + 1.2, T.chatW + 2.0),
    env(t, T.barge, T.barge + 2.2),
  );
  USR.hc = (t >= T.alo - 0.2 && t < T.clocks) || t >= T.barge - 0.2 ? RED : t >= T.ms620 ? GREEN : D.sand;

  /* ── 2. META RTC (WhatsApp Business Calling Leg) ── */
  const metaW = lw(['Meta RTC', 'Business Leg', 'WebRTC · Opus'], 30);
  const META: Obj = {
    x: 575,
    y: 540,
    w: metaW,
    h: 104,
    o: k(T.meta - 0.2, 0.5),
  };
  META.hot = Math.max(
    env(t, T.meta + 0.2, T.meta + 1.6),
    env(t, T.bleg, T.opus + 2.4),
    env(t, T.ms620 + 0.2, T.ms620 + 1.4),
    env(t, T.barge + 0.2, T.barge + 1.6),
  );
  META.hc = t >= T.barge - 0.1 ? RED : t >= T.bleg && t < T.twoPlanes ? D.sand : BLUE;

  /* ── 3. AGENTE → LOOP ÚNICO → HOT PATH (Plano 1) ── */
  const agW = lw(['Assistente', 'Loop único', 'STT · 600 ms', 'LLM · 35k tok', 'Hot Path · < 800 ms'], 30);
  const AGENT: Obj = {
    x: mix(1320, 1020, toB),
    y: mix(540, 390, toC),
    w: agW,
    h: 108,
    o: k(T.assist - 0.2, 0.5),
  };
  AGENT.hot = Math.max(
    env(t, T.stt, T.stt + 1.6),
    env(t, T.tok, T.sil + 2.0),
    env(t, T.nove, T.quebrou + 1.2),
    env(t, T.ms500, T.s2 + 1.5),
    env(t, T.hotPath, T.asyncP),
    env(t, T.ms620, T.ms620 + 2.0),
    env(t, T.barge + 0.4, T.barge + 2.0),
  );
  AGENT.hc =
    (t >= T.sil - 0.2 && t < T.clocks) || (t >= T.s2 - 0.1 && t < T.outro) || t >= T.barge - 0.1
      ? RED
      : t >= T.hotPath
        ? GREEN
        : BLUE;

  /* ── 4. PLANO ASSÍNCRONO / SUBAGENTE (nasce debaixo do AGENT) ── */
  const asyncOn = k(T.outro - 0.2, 0.6);
  const asyncW = lw(['Agente · 2-30 s', 'Plano Assíncrono', 'Subagente'], 30);
  const ASYNC: Obj = {
    x: 1020,
    y: mix(390, 710, k(T.outro - 0.1, 0.7)),
    w: asyncW,
    h: 108,
    o: asyncOn,
  };
  ASYNC.hot = Math.max(
    env(t, T.outro, T.bleg),
    env(t, T.asyncP, T.duas),
    env(t, T.deleg + 0.4, T.res + 1.5),
  );
  ASYNC.hc = TEAL;

  /* ── 5. MEMÓRIA / CONTEXTO (Histórico 35k → recolhe em C → Contexto enxuto em E) ── */
  const memHideC = X([[T.clocks - 0.1, 0], [T.clocks + 0.6, 1]]);
  const memShowE = X([[T.enxuto - 0.2, 0], [T.enxuto + 0.5, 1]]);
  const memVis = Math.max(k(T.tok - 0.2, 0.45) * (1 - memHideC), memShowE);
  const memW = lw(['Histórico · 35k', 'Contexto enxuto', 'Perfil · One-pager'], 28);
  const MEM: Obj = {
    x: mix(1545, 1020, memHideC * (1 - memShowE)),
    y: mix(mix(320, 390, memShowE), 390, memHideC * (1 - memShowE)),
    w: memW,
    h: 100,
    o: memVis > 0.02 ? memVis : 0,
  };
  MEM.hot = Math.max(env(t, T.tok, T.alo + 1.0), env(t, T.enxuto, T.git + 2.0));
  MEM.hc = t < T.clocks ? RED : GREEN;

  /* ── 6. GIT MARKDOWN (entra abaixo do MEM em e3, depois recolhe pra dar lugar às tools paralelas) ── */
  const gitIn = k(T.git - 0.2, 0.5);
  const gitOut = X([[T.subC - 0.5, 0], [T.subC + 0.1, 1]]);
  const gitW = lw(['Markdown · Git'], 28);
  const GIT: Obj = {
    x: 1545,
    y: mix(710, 390, gitOut),
    w: gitW,
    h: 96,
    o: gitIn * (gitOut < 0.99 ? 1 : 0),
  };
  GIT.hot = env(t, T.git, T.deleg - 0.5);
  GIT.hc = D.sand;

  /* ── 7. CALENDAR & GMAIL (em B ligados ao Loop único; em C recolhem; em E ligados ao Subagente em paralelo!) ── */
  const toolHideC = X([[T.clocks - 0.1, 0], [T.clocks + 0.6, 1]]);
  const toolShowE = X([[T.subC - 0.2, 0], [T.subC + 0.5, 1]]);
  const gcalVis = Math.max(k(T.gcal - 0.2, 0.45) * (1 - toolHideC), toolShowE);
  const gmailVis = Math.max(k(T.gmail - 0.2, 0.45) * (1 - toolHideC), toolShowE);
  const toolW = lw(['Calendar', 'Gmail'], 30, 34);

  const GCAL: Obj = {
    x: mix(1545, 1020, toolHideC * (1 - toolShowE)),
    y: mix(mix(540, 625, toolShowE), 540, toolHideC * (1 - toolShowE)),
    w: toolW,
    h: 92,
    o: gcalVis > 0.02 ? gcalVis : 0,
  };
  GCAL.hot = Math.max(env(t, T.gcal + 0.3, T.gmail), env(t, T.subC + 0.5, T.res));
  GCAL.hc = t < T.clocks ? RED : TEAL;

  const GMAIL: Obj = {
    x: mix(1545, 1020, toolHideC * (1 - toolShowE)),
    y: mix(mix(760, 795, toolShowE), 710, toolHideC * (1 - toolShowE)),
    w: toolW,
    h: 92,
    o: gmailVis > 0.02 ? gmailVis : 0,
  };
  GMAIL.hot = Math.max(env(t, T.gmail + 0.3, T.nove), env(t, T.subC + 0.6, T.res));
  GMAIL.hc = t < T.clocks ? RED : TEAL;

  /* ── 8. ESCALA DE LATÊNCIA LIVEKIT (em C: 500ms / 1s / >2s à direita) ── */
  const scaleIn = k(T.ms500 - 0.3, 0.5);
  const scaleOut = X([[T.twoPlanes - 0.3, 0], [T.twoPlanes + 0.2, 1]]);
  const scaleVis = scaleIn * (1 - scaleOut);
  const scaleW = lw(['> 2 s · Quebra'], 28, 28);
  const SCALE: Obj = {
    x: 1545,
    y: 440,
    w: scaleW + 24,
    h: 220,
    o: scaleVis > 0.02 ? scaleVis : 0,
  };

  /* ── 9. CRONÔMETRO CONTÍNUO NO RODAPÉ (mantém movimento orgânico e ancora os números reais) ── */
  const timerBIn = k(T.stt - 0.3, 0.4) * (1 - X([[T.clocks - 0.2, 0], [T.clocks + 0.3, 1]]));
  const timerValB = kf(t, [
    [T.stt - 0.3, 0],
    [T.stt + 1.0, 0.6],
    [T.sil, 2.4],
    [T.gcal + 1.5, 4.5],
    [T.gmail + 2.0, 7.9],
    [T.nove + 0.5, 9.4],
  ]);
  const timerEIn = k(T.ms620 - 0.4, 0.4) * (1 - k(T.numa - 0.2, 0.3));
  const timerValE = kf(t, [
    [T.ms620 - 0.4, 0],
    [T.ms620 + 0.9, 0.62],
  ]);

  /* ── dimming em C para destacar os dois relógios ── */
  const dimLeftC = env(t, T.clocks + 0.2, T.bleg - 0.4);

  /* ── sinais ao longo do vídeo (garantindo tráfego contínuo sem trechos parados) ── */
  const sigUsrMeta: Sig[] = [
    ...pulses(T.meta + 0.4, T.sil, 2.2, BLUE),
    sig(T.alo, RED),
    sig(T.nove + 0.4, RED, true),
    ...pulses(T.bleg + 0.3, T.twoPlanes - 0.4, 1.8, D.sand),
    ...pulses(T.bleg + 1.1, T.twoPlanes - 0.4, 1.8, BLUE, true),
    ...pulses(T.repeat + 0.5, T.barge - 0.6, 2.1, BLUE),
    sig(T.ms620 + 0.2, GREEN, true),
    sig(T.res + 0.9, GREEN, true),
    sig(T.chatW + 0.1, D.sand, true),
    sig(T.barge, RED),
    sig(T.barge + 0.8, RED),
    ...pulses(T.numa, END - 1.0, 2.0, D.sand, true),
  ];

  const sigMetaAgent: Sig[] = [
    sig(T.meta + 0.5, BLUE),
    sig(T.stt, BLUE),
    sig(T.nove + 0.1, RED, true),
    ...pulses(T.bleg + 0.6, T.twoPlanes - 0.4, 1.8, D.sand),
    ...pulses(T.hotPath + 0.6, T.repeat - 0.5, 2.2, BLUE),
    sig(T.deleg + 0.1, BLUE),
    sig(T.ms620 - 0.1, GREEN, true),
    sig(T.res + 0.6, GREEN, true),
    sig(T.chatW - 0.2, D.sand, true),
    sig(T.barge + 0.2, RED),
    ...pulses(T.numa + 0.2, END - 1.0, 2.0, GREEN, true),
  ];

  const sigAgentAsync: Sig[] = [
    ...pulses(T.asyncP + 0.5, T.repeat - 0.4, 2.2, BLUE),
    sig(T.deleg + 0.4, BLUE),
    sig(T.subC, BLUE),
    sig(T.res - 0.3, D.sand, true),
    sig(T.res + 0.3, D.sand, true),
    ...pulses(T.numa + 0.3, END - 1.0, 2.2, TEAL),
  ];

  return (
    <AbsoluteFill>
      {/* Fio inicial direto (Você ↔ Assistente) na Fase A: retrai quando Meta entra */}
      <Wire
        a={USR}
        b={AGENT}
        draw={k(T.assist + 0.1, 0.5)}
        undraw={k(T.meta - 0.4, 0.35)}
        sigs={[
          sig(T.quinta, BLUE),
          sig(T.quinta + 2.2, BLUE),
          sig(T.chatTxt + 0.8, D.sand, true),
          sig(T.ouvido, BLUE),
        ]}
      />

      {/* Fios principais da cadeia (Você ↔ Meta ↔ Hot Path) */}
      <Wire a={USR} b={META} draw={k(T.meta + 0.1, 0.45)} sigs={sigUsrMeta} dim={dimLeftC} />
      <CWire a={META} b={AGENT} draw={k(T.meta + 0.25, 0.45)} sigs={sigMetaAgent} dim={dimLeftC} />

      {/* Fio vertical Hot Path ↔ Plano Assíncrono (nasce em D) */}
      <CWire a={AGENT} b={ASYNC} draw={k(T.asyncP + 0.1, 0.5)} sigs={sigAgentAsync} />

      {/* Fio Hot Path ↔ Memória/Contexto (Fase B e Fase E) */}
      <CWire
        a={AGENT}
        b={MEM}
        draw={t < T.clocks ? k(T.tok, 0.4) : k(T.enxuto + 0.1, 0.45)}
        undraw={t < T.enxuto - 0.5 ? k(T.clocks - 0.2, 0.3) : 0}
        sigs={[
          sig(T.tok + 0.5, RED, true),
          sig(T.tok + 2.2, RED, true),
          sig(T.enxuto + 0.6, GREEN, true),
          sig(T.enxuto + 2.8, GREEN, true),
          ...pulses(T.deleg + 1.0, END - 1.5, 3.0, GREEN, true),
        ]}
      />

      {/* Fio out-of-band Git → Contexto enxuto */}
      <CWire
        a={GIT}
        b={MEM}
        draw={k(T.git + 0.1, 0.45)}
        undraw={k(T.subC - 0.5, 0.35)}
        sigs={[sig(T.git + 0.8, D.sand), sig(T.git + 2.6, D.sand)]}
      />

      {/* Fios Calendar & Gmail na Fase B (presos no Loop único) */}
      <CWire
        a={AGENT}
        b={GCAL}
        draw={k(T.gcal, 0.4)}
        undraw={k(T.clocks - 0.2, 0.3)}
        sigs={[sig(T.gcal + 0.4, RED), sig(T.gcal + 1.8, D.sand, true)]}
      />
      <CWire
        a={AGENT}
        b={GMAIL}
        draw={k(T.gmail, 0.4)}
        undraw={k(T.clocks - 0.2, 0.3)}
        sigs={[sig(T.gmail + 0.4, RED), sig(T.gmail + 2.2, D.sand, true)]}
      />

      {/* Fios Calendar & Gmail na Fase E (ligados ao SUBAGENTE em paralelo!) */}
      <CWire
        a={ASYNC}
        b={GCAL}
        draw={k(T.subC + 0.1, 0.45)}
        sigs={[sig(T.subC + 0.5, BLUE), sig(T.subC + 2.2, D.sand, true), sig(T.res - 0.8, D.sand, true)]}
      />
      <CWire
        a={ASYNC}
        b={GMAIL}
        draw={k(T.subC + 0.15, 0.45)}
        sigs={[sig(T.subC + 0.55, BLUE), sig(T.subC + 2.5, D.sand, true), sig(T.res - 0.7, D.sand, true)]}
      />

      {/* ── BOXES (renderizados depois dos fios) ── */}

      {/* 1. Usuário */}
      <Box s={USR} dim={dimLeftC} name="USR">
        <Phone size={32} color={USR.hc ?? G.g1} strokeWidth={1.7} />
        <Roll
          size={32}
          steps={[
            [0, 'Você'],
            [T.alo, 'Alô? Caiu?'],
            [T.clocks, 'Você'],
            [T.barge, 'Interrupção'],
            [T.numa, 'Você'],
          ]}
        />
      </Box>

      {/* 2. Meta RTC */}
      {(META.o ?? 0) > 0.02 && (
        <Box s={META} dim={dimLeftC} name="META">
          <Radio size={30} color={META.hc ?? BLUE} strokeWidth={1.7} />
          <Roll
            size={30}
            steps={[
              [0, 'Meta RTC'],
              [T.bleg, 'Business Leg'],
              [T.opus, 'WebRTC · Opus'],
              [T.twoPlanes, 'Meta RTC'],
            ]}
          />
        </Box>
      )}

      {/* 3. Agente → Hot Path */}
      {(AGENT.o ?? 0) > 0.02 && (
        <Box s={AGENT} name="AGENT">
          {t >= T.hotPath ? (
            <Zap size={30} color={GREEN} strokeWidth={1.8} />
          ) : (
            <Bot size={30} color={G.g1} strokeWidth={1.7} />
          )}
          <Roll
            size={30}
            steps={[
              [0, 'Assistente'],
              [T.loop, 'Loop único'],
              [T.stt, 'STT · 600 ms'],
              [T.tok, 'LLM · 35k tok'],
              [T.clocks, 'Voz · < 500 ms'],
              [T.hotPath, 'Hot Path · < 800 ms'],
            ]}
          />
        </Box>
      )}

      {/* 4. Plano Assíncrono / Subagente */}
      {(ASYNC.o ?? 0) > 0.02 && (
        <Box s={ASYNC} name="ASYNC">
          <Cpu size={30} color={TEAL} strokeWidth={1.7} />
          <Roll
            size={30}
            steps={[
              [0, 'Agente · 2-30 s'],
              [T.asyncP, 'Plano Assíncrono'],
              [T.subC, 'Subagente'],
            ]}
          />
        </Box>
      )}

      {/* 5. Memória / Contexto */}
      {(MEM.o ?? 0) > 0.02 && (
        <Box s={MEM} name="MEM">
          <Database size={28} color={t < T.clocks ? RED : GREEN} strokeWidth={1.7} />
          <Roll
            size={28}
            steps={[
              [0, 'Histórico · 35k'],
              [T.enxuto, 'Contexto enxuto'],
              [T.enxuto + 5.5, 'Perfil · One-pager'],
            ]}
          />
        </Box>
      )}

      {/* 6. Git Markdown */}
      {(GIT.o ?? 0) > 0.02 && (
        <Box s={GIT} name="GIT">
          <GitBranch size={28} color={D.sand} strokeWidth={1.8} />
          <Glyphs text="Markdown · Git" at={T.git} size={28} />
        </Box>
      )}

      {/* 7. Calendar & Gmail (logos reais) */}
      {(GCAL.o ?? 0) > 0.02 && (
        <Box s={GCAL} name="GCAL">
          <LogoSvg n="gcal" s={34} />
          <Glyphs text="Calendar" at={t < T.clocks ? T.gcal : T.subC} size={30} />
        </Box>
      )}
      {(GMAIL.o ?? 0) > 0.02 && (
        <Box s={GMAIL} name="GMAIL">
          <LogoSvg n="gmail" s={34} />
          <Glyphs text="Gmail" at={t < T.clocks ? T.gmail : T.subC + 0.1} size={30} />
        </Box>
      )}

      {/* 8. Escala LiveKit (500ms / 1s / >2s) na Fase C */}
      {(SCALE.o ?? 0) > 0.02 && (
        <Box s={SCALE} name="SCALE">
          <div style={{display: 'flex', flexDirection: 'column', gap: 18, padding: '8px 10px'}}>
            {[
              {txt: '< 500 ms · Humano', at: T.ms500, c: GREEN},
              {txt: '< 1 s · Natural', at: T.s1, c: D.sand},
              {txt: '> 2 s · Quebra', at: T.s2, c: RED},
            ].map((row) => {
              const litRow = env(t, row.at, row.at + 2.6);
              return (
                <div
                  key={row.txt}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    fontFamily: MONO,
                    fontSize: 24,
                    color: litRow > 0.2 ? row.c : G.g2,
                    opacity: k(row.at - 0.1, 0.35),
                  }}
                >
                  <Clock size={22} color={row.c} strokeWidth={2} />
                  <span>{row.txt}</span>
                </div>
              );
            })}
          </div>
        </Box>
      )}

      {/* ── Pílula de canal Chat WhatsApp (aparece em e6 abaixo do USR) ── */}
      {k(T.chatW - 0.1, 0.4) * (1 - k(T.barge - 0.2, 0.3)) > 0.02 && (
        <Box
          s={{
            x: 235,
            y: 710,
            w: lw(['Endereço no chat'], 26, 26),
            h: 84,
            o: k(T.chatW - 0.1, 0.4) * (1 - k(T.barge - 0.2, 0.3)),
            hot: env(t, T.chatW, T.barge - 0.3),
            hc: D.sand,
          }}
          name="CHAT"
        >
          <MessageSquare size={26} color={D.sand} strokeWidth={1.8} />
          <Glyphs text="Endereço no chat" at={T.chatW} out={T.barge - 0.2} size={26} />
        </Box>
      )}

      {/* ── Cronômetro ao vivo no rodapé (Fase B: 0.0s→9.4s vermelho · Fase E: 0.62s verde) ── */}
      {timerBIn > 0.02 && (
        <div
          style={{
            position: 'absolute',
            left: 560,
            width: 800,
            top: 900,
            opacity: timerBIn,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 28, color: timerValB >= 2.0 ? RED : G.g1}}>
            <span>Silêncio na ligação</span>
            <span>{timerValB.toFixed(1).replace('.', ',')} s</span>
          </div>
          <div style={{width: '100%', height: 12, borderRadius: 4, background: G.g5, overflow: 'hidden'}}>
            <div style={{width: `${Math.min(100, (timerValB / 9.4) * 100)}%`, height: '100%', background: timerValB >= 2.0 ? RED : BLUE}} />
          </div>
        </div>
      )}

      {timerEIn > 0.02 && (
        <div
          style={{
            position: 'absolute',
            left: 560,
            width: 800,
            top: 900,
            opacity: timerEIn,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 28, color: GREEN}}>
            <span>Primeira resposta no Hot Path</span>
            <span>{Math.round(timerValE * 1000)} ms</span>
          </div>
          <div style={{width: '100%', height: 12, borderRadius: 4, background: G.g5, overflow: 'hidden'}}>
            <div style={{width: `${Math.min(100, (timerValE / 0.8) * 100)}%`, height: '100%', background: GREEN}} />
          </div>
        </div>
      )}

      {/* ── Título principal no topo via Roll (nunca fade) ── */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          width: W,
          top: 96,
          textAlign: 'center',
          opacity: k(T.loop, 0.35),
        }}
      >
        <Roll
          size={48}
          steps={[
            [T.loop, 'Loop único · 9,4 s de silêncio'],
            [T.clocks, 'Dois relógios incompatíveis'],
            [T.twoPlanes + 2.4, 'Arquitetura em Dois Planos'],
            [T.enxuto, '1. Contexto enxuto + Git fora de banda'],
            [T.deleg, '2. Delegação assíncrona em paralelo'],
            [T.barge, '3. Barge-in instantâneo'],
            [T.numa, 'Voz responde em milissegundos.'],
            [T.pesado, 'Trabalho pesado roda fora do caminho.'],
          ]}
          colorAt={[T.pesado, D.sand]}
        />
      </div>

      {/* ── Reveal único para o conceito central ── */}
      <Reveal at={T.twoPlanes} dur={2.3} term="Dois Planos" def="voz em milissegundos · trabalho pesado em paralelo" />
    </AbsoluteFill>
  );
};

export const SCENES: Scene[] = [
  {
    from: 0,
    to: END,
    C: Main,
    cues: [...revealCues(T.twoPlanes), [T.alo, 'alert', 0.4], [T.barge, 'alert', 0.4]] as Cue[],
  },
];
export const DUR = END;
export const Stage = makeStage('current.mp3', SCENES);
export const Poster = makePoster('CAMADA 0', 'Arquitetura em Dois Planos', 'Voice Agents no WhatsApp sem silêncio morto');
