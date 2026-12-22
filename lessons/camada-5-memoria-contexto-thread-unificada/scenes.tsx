/**
 * Camada 5: Memoria, Contexto e Thread Unificada Voz + Texto (~3:07).
 * Cena continua em morphing:
 *   WhatsApp 2 meses (Dr. Paulo -> Dra. Carla + foto da receita) -> 3 falhas (Context Rot 80k, Vector RAG stale chunks, voz cega pro chat)
 *   -> Por que quebra (orcamento finito de atencao, vetores atemporais, canais divergentes)
 *   -> Reveal: Markdown + Git -> profile.md sobrescreve Dr. Paulo -> Hot Path (One-Pager + Tasks em KV Cache)
 *   -> grep Just-in-Time + compactador out-of-band (git commit) -> Thread Unificada (Voz + Foto na mesma thread) -> Frase final.
 */
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileText,
  GitBranch,
  Layers,
  MessageSquare,
  Search,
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
  m2: at('dois meses'),
  paulo: at('Doutor Paulo'),
  carla: at('Doutora Carla'),
  photo: at('foto da receita'),
  ways3: at('três jeitos'),
  k80: at('oitenta mil'),
  rag: at('Vector RAG'),
  sep: at('sessões separadas'),
  attn: at('orçamento finito'),
  pdfs: at('PDFs estáticos'),
  doors2: at('duas portas'),
  instinct: at('Instinct'),
  canon: at('verdade canônica'),
  overw: at('sobrescreve o Doutor'),
  onep: at('Memory One-Pager'),
  jit: at('Just-in-Time'),
  comp: at('compactador fora'),
  thread: at('Thread Unificada'),
  rep: at('Repetindo a cena'),
  vision: at('worker lê a imagem'),
  numa: at('Numa frase'),
  lean: at('resumo enxuto'),
  uniEnd: at('única thread'),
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
  const leftShift = X([[T.ways3 - 0.3, 0], [T.ways3 + 0.6, 1]]);
  const rowUp = X([[T.ways3 - 0.3, 0], [T.ways3 + 0.6, 1]]);
  const mainY = mix(480, 375, rowUp);

  /* ── 1. CANAL (esquerda; nasce centralizado) ── */
  const chanLabels = [
    'WhatsApp · 2 meses',
    'Agosto: Dr. Paulo',
    'Outubro: Dra. Carla',
    'Voz + Foto no Chat',
    'Voz ≠ Chat (cego!)',
    'Thread Unificada',
    'Voz + Foto na Thread',
  ];
  const CHAN: Obj = {
    x: mix(960, 345, leftShift),
    y: mainY,
    w: lw(chanLabels, 27, 26),
    h: 108,
    o: k(T.m2 - 0.2, 0.5),
  };
  CHAN.hot = Math.max(
    env(t, T.carla, T.ways3 - 0.8),
    env(t, T.sep, T.attn - 0.8),
    env(t, T.doors2, T.instinct - 0.8),
    env(t, T.thread, END - 0.5),
  );
  CHAN.hc =
    (t >= T.sep - 0.2 && t < T.attn) ? RED
    : (t >= T.attn && t < T.instinct) ? AMBER
    : (t >= T.thread - 0.2) ? GREEN
    : BLUE;

  /* ── 2. CONTEXTO / HOT PATH (centro) ── */
  const ctxLabels = [
    'Prompt · 80k tokens',
    'Vector RAG (vetores)',
    'Sessões separadas',
    'Orçamento de Atenção',
    'One-Pager + Tasks',
    'Plano 2 · grep JIT',
    'Event Log Ordenado',
  ];
  const CTX: Obj = {
    x: 960,
    y: mainY,
    w: lw(ctxLabels, 27, 26),
    h: 108,
    o: k(T.ways3, 0.5),
  };
  CTX.hot = Math.max(
    env(t, T.k80, T.attn - 0.8),
    env(t, T.attn, T.pdfs - 0.8),
    env(t, T.onep, T.comp - 0.8),
    env(t, T.rep, END - 0.5),
  );
  CTX.hc =
    (t >= T.ways3 && t < T.attn) ? RED
    : (t >= T.attn && t < T.instinct) ? AMBER
    : (t >= T.onep - 0.2 && t < T.thread) ? BLUE
    : GREEN;

  /* ── 3. MEMORIA / REPOSITORIO (direita) ── */
  const memLabels = [
    'Dr. Paulo + Dra. Carla',
    'Chunks obsoletos',
    'Markdown + Git',
    'profile.md · Dra. Carla',
    'Out-of-band · commit',
    'Memória Canônica',
  ];
  const MEM: Obj = {
    x: 1575,
    y: mainY,
    w: lw(memLabels, 27, 26),
    h: 108,
    o: k(T.rag - 0.3, 0.5),
  };
  MEM.hot = Math.max(
    env(t, T.rag, T.attn - 0.8),
    env(t, T.pdfs, T.doors2 - 0.8),
    env(t, T.canon, T.onep - 0.8),
    env(t, T.comp, T.thread - 0.8),
    env(t, T.vision, END - 0.5),
  );
  MEM.hc =
    (t >= T.rag - 0.3 && t < T.attn) ? RED
    : (t >= T.attn && t < T.instinct) ? AMBER
    : (t >= T.canon - 0.2 && t < T.thread) ? D.sand
    : GREEN;

  /* ── 4. QUADRO INFERIOR ── */
  const cardLabels = [
    '1. Context Rot: 80k tokens -> TTFT > 2 s',
    '2. Vector RAG: traz Dr. Paulo e Dra. Carla',
    '3. Foto no chat -> voz diz "não recebi"',
    'Janela grande ≠ atenção infinita',
    'Vetores são atemporais (PDFs ≠ memória viva)',
    'Sem event log único -> estado diverge',
    'Markdown + Git: verdade única e editável',
    'profile.md sobrescreve Dr. Paulo -> Dra. Carla',
    'Hot Path: profile + One-Pager + tasks (Cache)',
    'Detalhe antigo -> grep Just-in-Time no disco',
    'Fim da ligação -> compacta + git commit',
    'Voz e Chat gravam no mesmo Event Log',
    '600 ms: perfil já traz Dra. Carla',
    'Worker lê a foto -> voz responde a dosagem!',
  ];
  const CARD: Obj = {
    x: 960,
    y: 725,
    w: lw(cardLabels, 28, 28),
    h: 110,
    o: k(T.k80 - 0.2, 0.5),
  };
  CARD.hot = Math.max(
    env(t, T.k80, T.attn - 0.8),
    env(t, T.pdfs, T.instinct - 0.8),
    env(t, T.overw, T.jit - 0.8),
    env(t, T.jit, T.thread - 0.8),
    env(t, T.vision, END - 0.5),
  );
  CARD.hc =
    (t >= T.k80 - 0.2 && t < T.attn) ? RED
    : (t >= T.attn && t < T.instinct) ? AMBER
    : (t >= T.instinct && t < T.thread) ? BLUE
    : GREEN;

  /* ── Barra visual inferior (80k Context Rot -> 4 arquivos Markdown+Git -> Thread Unificada) ── */
  const barO = k(T.k80 + 0.2, 0.4);
  const showRepoFiles = t >= T.canon && t < T.thread;
  const files = [
    {n: 'profile.md', active: t >= T.overw && t < T.onep, c: D.sand},
    {n: 'one-pager.md', active: t >= T.onep && t < T.jit, c: BLUE},
    {n: 'tasks.md', active: t >= T.onep && t < T.jit, c: BLUE},
    {n: 'logs/*.md (grep)', active: t >= T.jit, c: GREEN},
  ];
  const satPct = kf(t, [
    [T.k80, 30],
    [T.k80 + 1.5, 96],
    [T.thread - 0.3, 96],
    [T.thread + 0.5, 22],
  ]);
  const barCol = t < T.attn ? RED : (t < T.instinct ? AMBER : GREEN);

  /* ── Fios escalonados (zero blinks) ── */
  const sigChanCtx: Sig[] = [
    ...pulses(T.ways3 + 0.4, T.attn - 0.4, 1.5, RED, false),
    ...pulses(T.attn + 0.3, T.instinct - 0.4, 1.5, AMBER, false),
    ...pulses(T.onep, T.thread - 0.4, 1.45, BLUE, false),
    ...pulses(T.thread + 0.3, END - 0.4, 1.45, GREEN, false),
  ];

  const sigCtxMem: Sig[] = [
    ...pulses(T.rag + 0.4, T.attn - 0.4, 1.5, RED, true),
    ...pulses(T.pdfs + 0.3, T.instinct - 0.4, 1.5, AMBER, true),
    ...pulses(T.canon + 0.4, T.thread - 0.4, 1.45, D.sand, true),
    ...pulses(T.rep + 0.4, END - 0.4, 1.45, D.sand, true),
  ];

  /* ── Icones dinamicos ── */
  const ctxIcon =
    t >= T.jit && t < T.thread ? <Search size={26} color={BLUE} strokeWidth={1.8} />
    : t >= T.onep ? <FileText size={26} color={CTX.hc ?? BLUE} strokeWidth={1.8} />
    : <Layers size={26} color={CTX.hc ?? RED} strokeWidth={1.8} />;

  const memIcon =
    t >= T.canon ? <GitBranch size={26} color={MEM.hc ?? D.sand} strokeWidth={1.8} />
    : <Database size={26} color={MEM.hc ?? RED} strokeWidth={1.8} />;

  const cardIcon =
    t >= T.thread ? <CheckCircle2 size={28} color={GREEN} strokeWidth={1.8} />
    : t >= T.canon ? <GitBranch size={28} color={BLUE} strokeWidth={1.8} />
    : <AlertTriangle size={28} color={CARD.hc ?? RED} strokeWidth={1.8} />;

  return (
    <AbsoluteFill>
      {/* Fios */}
      <Wire a={CHAN} b={CTX} draw={k(T.ways3 + 0.1, 0.45)} sigs={sigChanCtx} />
      <Wire a={CTX} b={MEM} draw={k(T.rag - 0.2, 0.45)} sigs={sigCtxMem} />

      {/* 1. Canal */}
      <Box s={CHAN} name="CHAN">
        <MessageSquare size={26} color={CHAN.hc ?? BLUE} strokeWidth={1.8} />
        <Roll
          size={27}
          steps={[
            [0, 'WhatsApp · 2 meses'],
            [T.paulo, 'Agosto: Dr. Paulo'],
            [T.carla, 'Outubro: Dra. Carla'],
            [T.photo, 'Voz + Foto no Chat'],
            [T.sep, 'Voz ≠ Chat (cego!)'],
            [T.thread, 'Thread Unificada'],
            [T.vision, 'Voz + Foto na Thread'],
          ]}
        />
      </Box>

      {/* 2. Contexto */}
      {(CTX.o ?? 0) > 0.02 && (
        <Box s={CTX} name="CTX">
          {ctxIcon}
          <Roll
            size={27}
            steps={[
              [0, 'Prompt · 80k tokens'],
              [T.rag, 'Vector RAG (vetores)'],
              [T.sep, 'Sessões separadas'],
              [T.attn, 'Orçamento de Atenção'],
              [T.onep, 'One-Pager + Tasks'],
              [T.jit, 'Plano 2 · grep JIT'],
              [T.thread, 'Event Log Ordenado'],
            ]}
          />
        </Box>
      )}

      {/* 3. Memoria */}
      {(MEM.o ?? 0) > 0.02 && (
        <Box s={MEM} name="MEM">
          {memIcon}
          <Roll
            size={27}
            steps={[
              [0, 'Dr. Paulo + Dra. Carla'],
              [T.pdfs, 'Chunks obsoletos'],
              [T.canon, 'Markdown + Git'],
              [T.overw, 'profile.md · Dra. Carla'],
              [T.comp, 'Out-of-band · commit'],
              [T.rep, 'Memória Canônica'],
            ]}
          />
        </Box>
      )}

      {/* 4. Quadro inferior */}
      {(CARD.o ?? 0) > 0.02 && (
        <Box s={CARD} name="CARD">
          {cardIcon}
          <Roll
            size={28}
            steps={[
              [0, '1. Context Rot: 80k tokens -> TTFT > 2 s'],
              [T.rag, '2. Vector RAG: traz Dr. Paulo e Dra. Carla'],
              [T.sep, '3. Foto no chat -> voz diz "não recebi"'],
              [T.attn, 'Janela grande ≠ atenção infinita'],
              [T.pdfs, 'Vetores são atemporais (PDFs ≠ memória viva)'],
              [T.doors2, 'Sem event log único -> estado diverge'],
              [T.canon, 'Markdown + Git: verdade única e editável'],
              [T.overw, 'profile.md sobrescreve Dr. Paulo -> Dra. Carla'],
              [T.onep, 'Hot Path: profile + One-Pager + tasks (Cache)'],
              [T.jit, 'Detalhe antigo -> grep Just-in-Time no disco'],
              [T.comp, 'Fim da ligação -> compacta + git commit'],
              [T.thread, 'Voz e Chat gravam no mesmo Event Log'],
              [T.rep, '600 ms: perfil já traz Dra. Carla'],
              [T.vision, 'Worker lê a foto -> voz responde a dosagem!'],
            ]}
          />
        </Box>
      )}

      {/* Barra inferior: 80k Context Rot -> 4 arquivos Markdown+Git -> Thread Unificada */}
      {barO > 0.02 && (
        <div style={{position: 'absolute', left: 960 - 410, top: 820, width: 820, opacity: barO, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
          {showRepoFiles ? (
            <>
              <div style={{width: 820, height: 32, display: 'flex', gap: 10}}>
                {files.map((f) => (
                  <div key={f.n} style={{flex: 1, height: '100%', borderRadius: 4, background: f.active ? `color-mix(in srgb, ${f.c} 28%, ${G.g6})` : G.g6, border: `1.5px solid ${f.active ? f.c : G.g4}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 16, color: f.active ? G.g1 : G.g2}}>
                    {f.n}
                  </div>
                ))}
              </div>
              <span style={{fontFamily: MONO, fontSize: 20, color: D.sand}}>
                Repositório memory/ · auditável com git diff e git revert
              </span>
            </>
          ) : (
            <>
              <div style={{width: 720, height: 12, borderRadius: 4, background: G.g5, overflow: 'hidden', border: `1px solid ${G.g4}`}}>
                <div style={{width: `${satPct}%`, height: '100%', background: barCol}} />
              </div>
              <span style={{fontFamily: MONO, fontSize: 20, color: barCol}}>
                {t < T.attn
                  ? 'Contexto saturado: 80.000 tokens + chunks conflitantes'
                  : t < T.instinct
                  ? 'Atenção degradada · vetores atemporais · sessões separadas'
                  : 'Payload quente enxuto (~3k tokens) · Voz + Chat sincronizados'}
              </span>
            </>
          )}
        </div>
      )}

      {/* Titulo principal no topo */}
      <div style={{position: 'absolute', left: 0, width: W, top: 112, textAlign: 'center', opacity: k(T.paulo, 0.4)}}>
        <Roll
          size={48}
          steps={[
            [T.paulo, 'Memória em 2 meses de WhatsApp'],
            [T.ways3, '3 falhas da memória comum'],
            [T.attn, 'Context Engineering (Anthropic)'],
            [T.canon, 'Markdown + Git + grep (Instinct)'],
            [T.onep, 'One-Pager + Task Board no Hot Path'],
            [T.jit, 'Busca Just-in-Time e Compactação'],
            [T.thread, 'Thread Unificada: Voz + Chat'],
            [T.lean, 'Resumo enxuto na voz, verdade no Git,'],
            [T.uniEnd, 'e uma única thread pra ligação e chat.'],
          ]}
          colorAt={[T.uniEnd, D.sand]}
        />
      </div>

      {/* Reveal central */}
      <Reveal at={T.instinct} dur={2.0} term="Markdown + Git" def="verdade única no disco, zero chunk velho" />
    </AbsoluteFill>
  );
};

export const SCENES: Scene[] = [
  {from: 0, to: END, C: Main, cues: [...revealCues(T.instinct)] as Cue[]},
];
export const DUR = END;
export const Stage = makeStage('current.mp3', SCENES);
export const Poster = makePoster('CAMADA 5', 'Memória e Thread Unificada', 'Markdown + Git + grep vs. Vector RAG e Voz + Chat');
