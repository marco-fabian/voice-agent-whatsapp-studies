/**
 * Camada 4: Latencia e Tool Calling sem Silencio Morto (~3:18).
 * Cena continua em morphing:
 *   WhatsApp (Boleto 149 + Pix Joao) -> Sem otimizacao (1,2 s turno simples + 4,7 s API banco = 5,9 s silencio)
 *   -> Orcamento de 7 fatias (< 800 ms, P50 ~625 ms) + latencia real vs percebida
 *   -> Reveal: Orcamento < 800 ms -> 1. Prompt Caching (KV) -> 2. Geracao Preemptiva (sem efeito colateral)
 *   -> 3. Fillers via say() + BackgroundAudio -> 4. Async Tools + Subagente + AbortSignal -> Frase final.
 */
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  Gauge,
  GitBranch,
  Landmark,
  ShieldAlert,
  Volume2,
  Zap,
} from 'lucide-react';
import {Cue, D, makePoster, makeStage, measure, MONO, Reveal, revealCues, Scene, useFontsReady, useT, W} from '../ds';
import {BLUE, Box, env, G, kf, makeAt, mix, Obj, Roll, Sig, useK, Wire} from '../kit';
import A from './current.anchors.json';
import WORDS from './current.words.json';

const a = A as Record<string, number>;
const at = makeAt(WORDS as any);
const RED = '#E5736B', GREEN = '#7ED3A0', AMBER = '#E8B36B';
const END = a.end;
const sig = (x: number, c?: string, back?: boolean): Sig => ({at: x, c, back});

const T = {
  intro: at('depende do banco'),
  boleto: at('boleto de cento'),
  traps: at('duas armadilhas'),
  clock: at('sem engenharia'),
  ms350: at('trezentos e cinquenta'),
  noCache: at('prompt caching'),
  s12: at('um vírgula dois'),
  s47: at('quatro vírgula sete'),
  clocks2: at('dois relógios'),
  slices7: at('sete fatias'),
  ms625: at('seiscentos e vinte e cinco'),
  perc: at('latência percebida'),
  tech4: at('quatro técnicas'),
  kv: at('KV Cache'),
  preempt: at('Geração Preemptiva'),
  sideEff: at('efeito colateral'),
  filler: at('Fillers contextuais'),
  alive: at('linha viva'),
  cancel: at('sinal de cancelamento'),
  repeat: at('Repetindo o pedido'),
  abort: at('AbortSignal'),
  evt: at('volta como evento'),
  numa: at('Numa frase'),
  squeeze: at('esprema o Hot Path'),
  micEnd: at('prender o microfone'),
};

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
  const lw = (labels: string[], size: number, icon = 28) => 2 * 36 + icon + 18 + Math.max(...labels.map((l) => measure(l, size)));

  /* ── transicoes continuas ── */
  const hotLeft = X([[T.clock - 0.3, 0], [T.clock + 0.6, 1]]);
  const rowUp = X([[T.clock - 0.3, 0], [T.clock + 0.6, 1]]);
  const mainY = mix(480, 375, rowUp);

  /* ── 1. HOT PATH (esquerda; nasce centralizado) ── */
  const hotLabels = [
    'WhatsApp · Boleto 149',
    'EOU -> LLM (+350 ms)',
    'Sem Cache (+550 ms)',
    'Hot Path · 625 ms',
    'Prompt Cache (KV)',
    'Geração Preemptiva',
    'Filler say() · 625 ms',
  ];
  const HOT: Obj = {
    x: mix(960, 345, hotLeft),
    y: mainY,
    w: lw(hotLabels, 28, 28),
    h: 108,
    o: k(T.intro - 0.2, 0.5),
  };
  HOT.hot = Math.max(
    env(t, T.boleto, T.clock - 0.8),
    env(t, T.ms350, T.s47 - 0.8),
    env(t, T.kv, T.preempt - 0.8),
    env(t, T.preempt, T.sideEff - 0.8),
    env(t, T.filler, T.cancel - 0.8),
    env(t, T.repeat, END - 0.5),
  );
  HOT.hc =
    (t >= T.clock && t < T.clocks2) ? RED
    : (t >= T.clocks2 && t < T.filler) ? BLUE
    : GREEN;

  /* ── 2. ORQUESTRADOR / ORCAMENTO (centro) ── */
  const orqLabels = [
    'Turno simples: 1,2 s',
    'Bloqueado na API!',
    'Orçamento < 800 ms',
    'KV Cache (topo fixo)',
    'Rascunho especulativo',
    'BackgroundAudio',
    'Despacho Assíncrono',
  ];
  const ORQ: Obj = {
    x: 960,
    y: mainY,
    w: lw(orqLabels, 28, 28),
    h: 108,
    o: k(T.clock, 0.5),
  };
  ORQ.hot = Math.max(
    env(t, T.s12, T.clocks2 - 0.8),
    env(t, T.slices7, T.perc - 0.8),
    env(t, T.alive, T.cancel - 0.8),
    env(t, T.abort, END - 0.5),
  );
  ORQ.hc =
    (t >= T.clock && t < T.clocks2) ? RED
    : (t >= T.clocks2 && t < T.filler) ? D.sand
    : GREEN;

  /* ── 3. API EXTERNA / SUBAGENTE (direita) ── */
  const apiLabels = [
    'API Banco · +4,7 s',
    'Banco não roda em 200 ms',
    'Sem efeito colateral!',
    'Subagente + AbortSignal',
    'Evento + Chat (4,2 s)',
  ];
  const API: Obj = {
    x: 1575,
    y: mainY,
    w: lw(apiLabels, 26, 26),
    h: 108,
    o: k(T.s47 - 0.3, 0.5),
  };
  API.hot = Math.max(
    env(t, T.s47, T.clocks2 - 0.8),
    env(t, T.perc, T.tech4 - 0.8),
    env(t, T.sideEff, T.filler - 0.8),
    env(t, T.evt, END - 0.5),
  );
  API.hc =
    (t >= T.s47 - 0.3 && t < T.clocks2) ? RED
    : (t >= T.perc - 0.2 && t < T.filler) ? AMBER
    : GREEN;

  /* ── 4. QUADRO INFERIOR (Diagnostico -> 4 Tecnicas -> Execucao) ── */
  const cardLabels = [
    'EOU 100% antes do LLM (+350 ms)',
    'Reprocessando 4k tokens (+550 ms)',
    'Turno simples já bate 1.200 ms',
    'Tool bloqueante: 5.900 ms de silêncio',
    '7 fatias: P50 ~625 ms (teto 800 ms)',
    'Separe latência real de percebida',
    '1. Prompt Cache: sem relógio na linha 1',
    '2. Preemptive: sobrepõe EOU (-200 ms)',
    'Trava: nunca enviar Pix especulativamente',
    '3. Filler say(): "Abrindo seu extrato..."',
    'BackgroundAudio mantém a linha viva',
    '4. 625 ms voz + Boleto e Pix em paralelo',
    'AbortSignal cancela se você desistir',
    '4,2 s -> voz confirma + comprovante no chat',
  ];
  const CARD: Obj = {
    x: 960,
    y: 725,
    w: lw(cardLabels, 29, 28),
    h: 110,
    o: k(T.ms350 - 0.2, 0.5),
  };
  CARD.hot = Math.max(
    env(t, T.s47, T.clocks2 - 0.8),
    env(t, T.ms625, T.perc - 0.8),
    env(t, T.kv, T.preempt - 0.8),
    env(t, T.sideEff, T.filler - 0.8),
    env(t, T.filler, T.cancel - 0.8),
    env(t, T.evt, END - 0.5),
  );
  CARD.hc =
    (t >= T.ms350 - 0.2 && t < T.clocks2) ? RED
    : (t >= T.clocks2 && t < T.sideEff) ? BLUE
    : (t >= T.sideEff && t < T.filler) ? AMBER
    : GREEN;

  /* ── Barra de latencia / 7 fatias abaixo do CARD ── */
  const barO = k(T.ms350 + 0.2, 0.4);
  const showSlices = t >= T.slices7 && t < T.tech4;
  const barMs = kf(t, [
    [T.ms350, 350],
    [T.noCache, 900],
    [T.s12, 1200],
    [T.s47, 5900],
    [T.clocks2 - 0.4, 5900],
    [T.slices7, 625],
    [T.repeat, 625],
  ]);
  const barPct = Math.min(100, (barMs / 5900) * 100);
  const barCol = t < T.clocks2 ? RED : (t < T.filler ? BLUE : GREEN);

  /* ── Fios escalonados (zero blinks) ── */
  const sigHotOrq: Sig[] = [
    ...pulses(T.clock + 0.4, T.clocks2 - 0.4, 1.5, RED, false),
    ...pulses(T.clocks2 + 0.3, T.tech4 - 0.4, 1.45, BLUE, false),
    ...pulses(T.kv, T.filler - 0.4, 1.45, BLUE, false),
    ...pulses(T.filler + 0.3, END - 0.4, 1.45, GREEN, false),
  ];

  const sigOrqApi: Sig[] = [
    ...pulses(T.s47 + 0.4, T.clocks2 - 0.4, 1.5, RED, false),
    ...pulses(T.perc, T.tech4 - 0.4, 1.5, AMBER, true),
    ...pulses(T.sideEff + 0.3, T.filler - 0.4, 1.5, AMBER, false),
    ...pulses(T.repeat + 0.4, END - 0.4, 1.45, BLUE, false),
    ...pulses(T.evt + 0.4, END - 0.4, 1.45, D.sand, true),
  ];

  /* ── Icones dinamicos ── */
  const orqIcon =
    t >= T.cancel - 0.1 ? <GitBranch size={28} color={GREEN} strokeWidth={1.8} />
    : t >= T.filler - 0.1 ? <Volume2 size={28} color={GREEN} strokeWidth={1.8} />
    : t >= T.kv - 0.1 ? <Database size={28} color={D.sand} strokeWidth={1.8} />
    : t >= T.clocks2 ? <Gauge size={28} color={D.sand} strokeWidth={1.8} />
    : <Cpu size={28} color={RED} strokeWidth={1.8} />;

  const apiIcon =
    t >= T.sideEff && t < T.filler ? <ShieldAlert size={26} color={AMBER} strokeWidth={1.8} />
    : <Landmark size={26} color={API.hc ?? RED} strokeWidth={1.8} />;

  const cardIcon =
    t >= T.filler - 0.1 ? <CheckCircle2 size={28} color={GREEN} strokeWidth={1.8} />
    : t >= T.sideEff ? <ShieldAlert size={28} color={AMBER} strokeWidth={1.8} />
    : t >= T.clocks2 ? <Gauge size={28} color={BLUE} strokeWidth={1.8} />
    : <AlertTriangle size={28} color={RED} strokeWidth={1.8} />;

  const slices = [
    {n: 'Rede', ms: 50, c: BLUE},
    {n: 'EOU', ms: 180, c: BLUE},
    {n: 'STT', ms: 40, c: BLUE},
    {n: 'KV', ms: 25, c: D.sand},
    {n: 'LLM', ms: 190, c: D.sand},
    {n: 'TTS', ms: 85, c: GREEN},
    {n: 'Jit', ms: 55, c: GREEN},
  ];

  return (
    <AbsoluteFill>
      {/* Fios */}
      <Wire a={HOT} b={ORQ} draw={k(T.clock + 0.1, 0.45)} sigs={sigHotOrq} />
      <Wire a={ORQ} b={API} draw={k(T.s47 - 0.2, 0.45)} sigs={sigOrqApi} />

      {/* 1. Hot Path */}
      <Box s={HOT} name="HOT">
        <Zap size={28} color={HOT.hc ?? BLUE} strokeWidth={1.8} />
        <Roll
          size={28}
          steps={[
            [0, 'WhatsApp · Boleto 149'],
            [T.ms350, 'EOU -> LLM (+350 ms)'],
            [T.noCache, 'Sem Cache (+550 ms)'],
            [T.slices7, 'Hot Path · 625 ms'],
            [T.kv, 'Prompt Cache (KV)'],
            [T.preempt, 'Geração Preemptiva'],
            [T.filler, 'Filler say() · 625 ms'],
          ]}
        />
      </Box>

      {/* 2. Orquestrador / Orcamento */}
      {(ORQ.o ?? 0) > 0.02 && (
        <Box s={ORQ} name="ORQ">
          {orqIcon}
          <Roll
            size={28}
            steps={[
              [0, 'Turno simples: 1,2 s'],
              [T.s47, 'Bloqueado na API!'],
              [T.slices7, 'Orçamento < 800 ms'],
              [T.kv, 'KV Cache (topo fixo)'],
              [T.preempt, 'Rascunho especulativo'],
              [T.alive, 'BackgroundAudio'],
              [T.cancel, 'Despacho Assíncrono'],
            ]}
          />
        </Box>
      )}

      {/* 3. API Banco / Subagente */}
      {(API.o ?? 0) > 0.02 && (
        <Box s={API} name="API">
          {apiIcon}
          <Roll
            size={26}
            steps={[
              [0, 'API Banco · +4,7 s'],
              [T.perc, 'Banco não roda em 200 ms'],
              [T.sideEff, 'Sem efeito colateral!'],
              [T.cancel, 'Subagente + AbortSignal'],
              [T.evt, 'Evento + Chat (4,2 s)'],
            ]}
          />
        </Box>
      )}

      {/* 4. Quadro inferior */}
      {(CARD.o ?? 0) > 0.02 && (
        <Box s={CARD} name="CARD">
          {cardIcon}
          <Roll
            size={29}
            steps={[
              [0, 'EOU 100% antes do LLM (+350 ms)'],
              [T.noCache, 'Reprocessando 4k tokens (+550 ms)'],
              [T.s12, 'Turno simples já bate 1.200 ms'],
              [T.s47, 'Tool bloqueante: 5.900 ms de silêncio'],
              [T.slices7, '7 fatias: P50 ~625 ms (teto 800 ms)'],
              [T.perc, 'Separe latência real de percebida'],
              [T.kv, '1. Prompt Cache: sem relógio na linha 1'],
              [T.preempt, '2. Preemptive: sobrepõe EOU (-200 ms)'],
              [T.sideEff, 'Trava: nunca enviar Pix especulativamente'],
              [T.filler, '3. Filler say(): "Abrindo seu extrato..."'],
              [T.alive, 'BackgroundAudio mantém a linha viva'],
              [T.repeat, '4. 625 ms voz + Boleto e Pix em paralelo'],
              [T.abort, 'AbortSignal cancela se você desistir'],
              [T.evt, '4,2 s -> voz confirma + comprovante no chat'],
            ]}
          />
        </Box>
      )}

      {/* Barra inferior: muda de medidor vermelho (5900 ms) para 7 fatias (625 ms / 800 ms) e resposta paralela */}
      {barO > 0.02 && (
        <div style={{position: 'absolute', left: 960 - 400, top: 822, width: 800, opacity: barO, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
          {showSlices ? (
            <>
              <div style={{width: 800, height: 28, borderRadius: 4, background: G.g5, border: `1px solid ${G.g4}`, display: 'flex', overflow: 'hidden', position: 'relative'}}>
                {slices.map((sl) => (
                  <div key={sl.n} style={{width: `${(sl.ms / 800) * 100}%`, height: '100%', background: `color-mix(in srgb, ${sl.c} 32%, ${G.g6})`, borderRight: `1px solid ${G.g4}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 15, color: G.g1}}>
                    {sl.ms >= 80 ? `${sl.n} ${sl.ms}` : sl.ms}
                  </div>
                ))}
              </div>
              <span style={{fontFamily: MONO, fontSize: 21, color: GREEN}}>
                Orçamento P50: 625 ms / Teto: 800 ms (175 ms de folga)
              </span>
            </>
          ) : (
            <>
              <div style={{width: 720, height: 12, borderRadius: 4, background: G.g5, overflow: 'hidden', border: `1px solid ${G.g4}`}}>
                <div style={{width: `${t >= T.tech4 ? (625 / 800) * 100 : barPct}%`, height: '100%', background: barCol}} />
              </div>
              <span style={{fontFamily: MONO, fontSize: 21, color: barCol}}>
                {t < T.clocks2
                  ? `Silêncio acumulado: ${Math.round(barMs)} ms`
                  : '1º som no ouvido: 625 ms · API do banco roda fora do microfone'}
              </span>
            </>
          )}
        </div>
      )}

      {/* Titulo principal no topo */}
      <div style={{position: 'absolute', left: 0, width: W, top: 112, textAlign: 'center', opacity: k(T.boleto, 0.4)}}>
        <Roll
          size={48}
          steps={[
            [T.boleto, 'Boleto de R$ 149 + Pix do João'],
            [T.clock, 'Sem otimização: 5,9 s de silêncio'],
            [T.clocks2, 'Orçamento rígido de 7 fatias (< 800 ms)'],
            [T.kv, '1. Prompt Caching (KV Cache)'],
            [T.preempt, '2. Geração Preemptiva'],
            [T.filler, '3. Fillers + BackgroundAudio'],
            [T.cancel, '4. Async Tools + AbortSignal'],
            [T.squeeze, 'Esprema o Hot Path abaixo de 800 ms'],
            [T.micEnd, 'e nunca deixe uma tool prender o microfone.'],
          ]}
          colorAt={[T.micEnd, D.sand]}
        />
      </div>

      {/* Reveal central */}
      <Reveal at={T.tech4} dur={2.0} term="< 800 ms" def="latência real no Hot Path + tools fora do caminho" />
    </AbsoluteFill>
  );
};

export const SCENES: Scene[] = [
  {from: 0, to: END, C: Main, cues: [...revealCues(T.tech4)] as Cue[]},
];
export const DUR = END;
export const Stage = makeStage('current.mp3', SCENES);
export const Poster = makePoster('CAMADA 4', 'Latência e Tool Calling', 'Orçamento < 800 ms, Prompt Caching, Fillers e Subagentes');
