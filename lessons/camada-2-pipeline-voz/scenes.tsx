/**
 * Camada 2: Pipeline de Voz (Cascata em Streaming vs. Speech-to-Speech Nativo, ~3:14).
 * Cena continua em morphing:
 *   Audio Opus (450 reais pro Pedro) -> Cascata em batch (STT 600 + LLM 1900 + TTS 1100 = 3.600 ms)
 *   -> Por que quebra (soma de totais vs partida + prosodia perdida)
 *   -> Reveal 1: Cascata Stream (Deepgram 250 + LLM TTFT 280 + Cartesia/Flash 80 = 610 ms)
 *   -> Reveal 2: Speech-to-Speech (STT e TTS fundem-se no LLM -> OpenAI Realtime / Gemini Live, ~300 ms)
 *   -> Trade-offs (Controle Modular vs Prosodia/Lock-in) -> Encaixe Hibrido (Hot Path + Plano 2) -> Frase final.
 */
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {
  AudioLines,
  Cpu,
  GitMerge,
  Layers,
  Mic,
  Sliders,
  Sparkles,
  Timer,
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
  opus: at('áudio em Opus'),
  pedro: at('quatrocentos e cinquenta'),
  pipe: at('pipeline de voz'),
  batch: at('sem streaming'),
  bStt: at('seiscentos milissegundos'),
  bLlm: at('um vírgula nove'),
  bTts: at('um vírgula um'),
  bTot: at('três vírgula seis'),
  why: at('duas causas'),
  whole: at('duração inteira'),
  streamWhy: at('em streaming'),
  prosody: at('apaga a prosódia'),
  twoWays: at('dois caminhos'),
  cascata: at('Cascata em Streaming'),
  deepgram: at('Deepgram'),
  ttft: at('primeiro token'),
  cartesia: at('Cartesia'),
  ms610: at('seiscentos e dez'),
  s2s: at('Speech-to-Speech nativo'),
  single: at('único modelo'),
  ms300: at('trezentos milissegundos'),
  choose: at('qual escolher'),
  modular: at('controle modular'),
  blackbox: at('caixa-preta'),
  hybrid: at('encaixe híbrido'),
  numa: at('Numa frase'),
  cutWait: at('corta a espera'),
  natEnd: at('naturalidade nativa'),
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
  const lw = (labels: string[], size: number, icon = 32) => 2 * 40 + icon + 18 + Math.max(...labels.map((l) => measure(l, size)));

  /* ── transicoes de geometria continuas ── */
  const rowUp = X([[T.batch - 0.3, 0], [T.batch + 0.7, 1]]);
  const mergeS2S = X([[T.single - 0.4, 0], [T.single + 0.7, 1]]);          // STT e TTS fundem-se no LLM central
  const splitF = X([[T.choose - 0.2, 0], [T.choose + 0.8, 1]]);            // abre 2 cards embaixo (Cascata vs S2S)
  const mainY = mix(480, 385, rowUp);

  /* ── 1. CAIXA CENTRAL (Audio Opus -> LLM -> Speech-to-Speech -> Arquitetura) ── */
  const llmSmallW = lw(['Áudio Opus · WhatsApp', '450 reais pro Pedro', 'LLM · 1.900 ms', 'LLM · TTFT 280 ms'], 32);
  const llmWideW = lw(['OpenAI Realtime / Gemini Live', 'Escolha de Arquitetura', 'Híbrido · Hot Path + Plano 2'], 32);
  const LLM: Obj = {
    x: 960,
    y: mainY,
    w: mix(llmSmallW, llmWideW, mergeS2S),
    h: 112,
    o: k(T.opus - 0.2, 0.5),
  };
  LLM.hot = Math.max(
    env(t, T.pedro, T.pipe),
    env(t, T.bLlm, T.bTts - 0.2),
    env(t, T.bTot, T.why - 0.3),
    env(t, T.ttft, T.cartesia - 0.2),
    env(t, T.single, T.choose - 0.3),
    env(t, T.hybrid, END - 0.5),
  );
  LLM.hc =
    (t >= T.bLlm - 0.1 && t < T.why) ? RED
    : (t >= T.ttft - 0.1 && t < T.s2s) ? BLUE
    : (t >= T.single - 0.1 && t < T.hybrid) ? D.sand
    : (t >= T.hybrid - 0.1) ? GREEN
    : BLUE;

  /* ── 2. STT (esquerda -> funde-se no LLM no S2S) ── */
  const sttW = lw(['STT · 600 ms', 'Deepgram · 250 ms'], 30);
  const sttIn = k(T.bStt - 0.3, 0.5);
  const STT: Obj = {
    x: mix(380, LLM.x, mergeS2S),
    y: mainY,
    w: mix(sttW, LLM.w * 0.6, mergeS2S),
    h: 112,
    o: sttIn * (mergeS2S < 0.99 ? 1 : 0),
  };
  STT.hot = Math.max(
    env(t, T.bStt, T.bLlm - 0.2),
    env(t, T.deepgram, T.ttft - 0.2),
  );
  STT.hc = t < T.why ? RED : BLUE;

  /* ── 3. TTS (direita -> funde-se no LLM no S2S) ── */
  const ttsW = lw(['TTS · 1.100 ms', 'Cartesia / Flash · 80 ms'], 30);
  const ttsIn = k(T.bTts - 0.3, 0.5);
  const TTS: Obj = {
    x: mix(1540, LLM.x, mergeS2S),
    y: mainY,
    w: mix(ttsW, LLM.w * 0.6, mergeS2S),
    h: 112,
    o: ttsIn * (mergeS2S < 0.99 ? 1 : 0),
  };
  TTS.hot = Math.max(
    env(t, T.bTts, T.why - 0.3),
    env(t, T.cartesia, T.s2s - 0.3),
  );
  TTS.hc = t < T.why ? RED : GREEN;

  /* ── 4. CARD INFERIOR ESQUERDO / CENTRAL ── */
  const cardCenterLabels = [
    'Batch: esperando STT (600 ms)',
    'Batch: esperando LLM (2.500 ms)',
    'Batch: esperando TTS (3.600 ms)',
    '3.600 ms · Sem prosódia',
    'Streaming: soma só a partida',
    'Texto apaga ritmo e urgência',
    '1. Deepgram fecha em 250 ms',
    '2. "Anotado!" sai em 530 ms',
    '3. 1º som no ouvido: 610 ms',
    '1º som: ~300 ms · Prosódia nativa',
  ];
  const cardSplitLabels = [
    'Cascata · Controle, Tools e say()',
    'Hot Path · Voz ultrarrápida',
  ];
  const cardCenterW = lw(cardCenterLabels, 30, 30);
  const cardSplitW = lw(cardSplitLabels, 28, 28);
  const CARD_L: Obj = {
    x: mix(960, 560, splitF),
    y: 755,
    w: mix(cardCenterW, cardSplitW, splitF),
    h: 112,
    o: k(T.bStt - 0.2, 0.5),
  };
  CARD_L.hot = Math.max(
    env(t, T.bTot, T.why - 0.2),
    env(t, T.streamWhy, T.prosody - 1.2),
    env(t, T.prosody, T.twoWays - 0.2),
    env(t, T.ms610, T.s2s - 0.3),
    env(t, T.ms300, T.choose - 0.2),
    env(t, T.modular, T.blackbox - 0.2),
    env(t, T.hybrid, END - 0.4),
  );
  CARD_L.hc =
    (t >= T.bStt && t < T.why) ? RED
    : (t >= T.prosody - 0.1 && t < T.twoWays) ? AMBER
    : (t >= T.ms610 - 0.1 && t < T.s2s) ? GREEN
    : (t >= T.s2s - 0.1 && t < T.choose) ? D.sand
    : (t >= T.modular - 0.1 && t < T.hybrid) ? BLUE
    : (t >= T.hybrid - 0.1) ? GREEN
    : BLUE;

  /* ── 5. CARD INFERIOR DIREITO (so abre na comparacao F -> Hibrido) ── */
  const cardRW = lw(['S2S · 300 ms, Prosódia, Lock-in', 'Plano 2 · Tools em texto'], 28, 28);
  const cardRVis = X([[T.choose, 0], [T.choose + 0.8, 1]]);
  const CARD_R: Obj = {
    x: mix(LLM.x, 1360, cardRVis),
    y: mix(LLM.y, 755, cardRVis),
    w: mix(LLM.w * 0.5, cardRW, cardRVis),
    h: 112,
    o: cardRVis > 0.02 ? cardRVis : 0,
  };
  CARD_R.hot = Math.max(
    env(t, T.blackbox - 0.4, T.hybrid - 0.2),
    env(t, T.hybrid + 0.6, END - 0.4),
  );
  CARD_R.hc = t >= T.hybrid ? BLUE : AMBER;

  /* ── Barra de latencia dinamica abaixo da CARD_L (Batch 3600ms -> Stream 610ms -> S2S 300ms) ── */
  const barO = k(T.bStt + 0.2, 0.4) * (1 - k(T.choose - 0.3, 0.3));
  const barMs = kf(t, [
    [T.bStt, 600],
    [T.bLlm + 0.5, 2500],
    [T.bTts + 0.5, 3600],
    [T.streamWhy, 3600],
    [T.streamWhy + 0.9, 610],
    [T.deepgram - 0.5, 610],
    [T.deepgram + 0.2, 250],
    [T.ttft - 0.2, 250],
    [T.ttft + 0.5, 530],
    [T.ms610 - 0.2, 530],
    [T.ms610 + 0.4, 610],
    [T.single, 610],
    [T.ms300 - 0.4, 610],
    [T.ms300 + 0.4, 300],
  ]);
  const barPct = Math.min(100, (barMs / 3600) * 100);
  const barCol = t < T.streamWhy + 0.3 ? RED : (t >= T.s2s + 1.2 ? D.sand : GREEN);

  /* ── Fios escalonados (sem picos simultaneos para zero blinks!) ── */
  const wireCascadeDraw = k(T.bLlm - 0.3, 0.4);
  const wireCascadeUndraw = k(T.single - 0.7, 0.35);
  const wireHybridDraw = k(T.hybrid, 0.5);

  const sigSttLlm: Sig[] = [
    ...pulses(T.bLlm, T.why - 0.3, 1.5, RED, false),
    ...pulses(T.why, T.streamWhy - 0.3, 1.5, AMBER, false),
    ...pulses(T.streamWhy, T.twoWays - 0.3, 1.3, BLUE, false),
    ...pulses(T.deepgram, T.single - 0.8, 1.35, BLUE, false),
  ];

  const sigLlmTts: Sig[] = [
    ...pulses(T.bTts, T.why - 0.3, 1.5, RED, false),
    ...pulses(T.why + 0.45, T.streamWhy - 0.3, 1.5, AMBER, false),
    ...pulses(T.streamWhy + 0.4, T.twoWays - 0.3, 1.3, GREEN, false),
    ...pulses(T.ttft + 0.35, T.single - 0.8, 1.35, GREEN, false),
  ];

  const sigHybrid: Sig[] = [
    ...pulses(T.hybrid + 0.4, END - 0.3, 1.45, BLUE, false),
    ...pulses(T.hybrid + 1.12, END - 0.3, 1.45, D.sand, true),
  ];

  /* ── Icones dinamicos ── */
  const llmIcon =
    t >= T.hybrid - 0.1 ? <GitMerge size={32} color={GREEN} strokeWidth={1.8} />
    : t >= T.choose - 0.1 ? <Sliders size={32} color={BLUE} strokeWidth={1.8} />
    : t >= T.single - 0.1 ? <Sparkles size={32} color={D.sand} strokeWidth={1.8} />
    : t >= T.batch - 0.1 ? <Cpu size={32} color={LLM.hc ?? BLUE} strokeWidth={1.8} />
    : <Mic size={32} color={BLUE} strokeWidth={1.8} />;

  const cardLIcon =
    t >= T.hybrid - 0.1 ? <Zap size={28} color={GREEN} strokeWidth={1.8} />
    : t >= T.choose - 0.1 ? <Sliders size={28} color={BLUE} strokeWidth={1.8} />
    : t >= T.s2s - 0.1 ? <Sparkles size={28} color={D.sand} strokeWidth={1.8} />
    : <Timer size={28} color={CARD_L.hc ?? BLUE} strokeWidth={1.8} />;

  const cardRIcon =
    t >= T.hybrid - 0.1 ? <Layers size={28} color={BLUE} strokeWidth={1.8} />
    : <Sparkles size={28} color={AMBER} strokeWidth={1.8} />;

  return (
    <AbsoluteFill>
      {/* Fios da cascata (retraem antes do merge S2S) */}
      <Wire a={STT} b={LLM} draw={wireCascadeDraw} undraw={wireCascadeUndraw} sigs={sigSttLlm} />
      <Wire a={LLM} b={TTS} draw={k(T.bTts - 0.2, 0.4)} undraw={wireCascadeUndraw} sigs={sigLlmTts} />

      {/* Fio do encaixe hibrido entre Hot Path e Plano 2 */}
      <Wire a={CARD_L} b={CARD_R} draw={wireHybridDraw} sigs={sigHybrid} />

      {/* 2. STT (desaparece por baixo do LLM ao fundir no S2S) */}
      {(STT.o ?? 0) > 0.02 && (
        <Box s={STT} name="STT">
          {mergeS2S < 0.35 && (
            <>
              <AudioLines size={30} color={STT.hc ?? BLUE} strokeWidth={1.8} />
              <Roll
                size={30}
                steps={[
                  [0, 'STT · 600 ms'],
                  [T.deepgram, 'Deepgram · 250 ms'],
                ]}
              />
            </>
          )}
        </Box>
      )}

      {/* 3. TTS (desaparece por baixo do LLM ao fundir no S2S) */}
      {(TTS.o ?? 0) > 0.02 && (
        <Box s={TTS} name="TTS">
          {mergeS2S < 0.35 && (
            <>
              <Volume2 size={30} color={TTS.hc ?? GREEN} strokeWidth={1.8} />
              <Roll
                size={30}
                steps={[
                  [0, 'TTS · 1.100 ms'],
                  [T.cartesia, 'Cartesia / Flash · 80 ms'],
                ]}
              />
            </>
          )}
        </Box>
      )}

      {/* 1. Caixa central (sempre por cima durante o merge) */}
      <Box s={LLM} name="LLM">
        {llmIcon}
        <Roll
          size={32}
          steps={[
            [0, 'Áudio Opus · WhatsApp'],
            [T.pedro, '450 reais pro Pedro'],
            [T.bLlm - 0.2, 'LLM · 1.900 ms'],
            [T.ttft, 'LLM · TTFT 280 ms'],
            [T.single, 'OpenAI Realtime / Gemini Live'],
            [T.choose, 'Escolha de Arquitetura'],
            [T.hybrid, 'Híbrido · Hot Path + Plano 2'],
          ]}
        />
      </Box>

      {/* 4. Card inferior esquerdo / centro */}
      <Box s={CARD_L} name="CARD_L">
        {cardLIcon}
        <Roll
          size={t >= T.choose ? 28 : 30}
          steps={[
            [0, 'Batch: esperando STT (600 ms)'],
            [T.bLlm, 'Batch: esperando LLM (2.500 ms)'],
            [T.bTts, 'Batch: esperando TTS (3.600 ms)'],
            [T.bTot, '3.600 ms · Sem prosódia'],
            [T.streamWhy, 'Streaming: soma só a partida'],
            [T.prosody, 'Texto apaga ritmo e urgência'],
            [T.deepgram, '1. Deepgram fecha em 250 ms'],
            [T.ttft, '2. "Anotado!" sai em 530 ms'],
            [T.ms610, '3. 1º som no ouvido: 610 ms'],
            [T.ms300 - 0.4, '1º som: ~300 ms · Prosódia nativa'],
            [T.choose, 'Cascata · Controle, Tools e say()'],
            [T.hybrid, 'Hot Path · Voz ultrarrápida'],
          ]}
        />
      </Box>

      {/* Barra de latencia dinamica (3600 ms -> 610 ms -> 300 ms) */}
      {barO > 0.02 && (
        <div style={{position: 'absolute', left: 960 - 260, top: 842, width: 520, opacity: barO, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
          <div style={{width: 520, height: 12, borderRadius: 4, background: G.g5, overflow: 'hidden', border: `1px solid ${G.g4}`}}>
            <div style={{width: `${barPct}%`, height: '100%', background: barCol}} />
          </div>
          <span style={{fontFamily: MONO, fontSize: 22, color: barCol}}>
            {`Latência até 1º som: ${Math.round(barMs)} ms`}
          </span>
        </div>
      )}

      {/* 5. Card inferior direito (S2S trade-off -> Plano 2) */}
      {(CARD_R.o ?? 0) > 0.02 && (
        <Box s={CARD_R} name="CARD_R">
          {cardRVis > 0.65 && (
            <div style={{display: 'flex', alignItems: 'center', gap: 18, opacity: Math.min(1, (cardRVis - 0.65) / 0.3)}}>
              {cardRIcon}
              <Roll
                size={28}
                steps={[
                  [0, 'S2S · 300 ms, Prosódia, Lock-in'],
                  [T.hybrid, 'Plano 2 · Tools em texto'],
                ]}
              />
            </div>
          )}
        </Box>
      )}

      {/* Titulo principal no topo */}
      <div style={{position: 'absolute', left: 0, width: W, top: 112, textAlign: 'center', opacity: k(T.pedro, 0.4)}}>
        <Roll
          size={48}
          steps={[
            [T.pedro, 'Pipeline de Voz'],
            [T.batch, 'Cascata em Batch: 3,6 segundos'],
            [T.why, 'Por que o Batch trava?'],
            [T.prosody, 'Texto apaga a prosódia'],
            [T.cascata + 2.2, 'Cascata em Streaming: ~610 ms'],
            [T.s2s + 2.2, 'Speech-to-Speech Nativo: ~300 ms'],
            [T.choose, 'Controle Modular vs. Naturalidade'],
            [T.hybrid, 'Arquitetura Híbrida'],
            [T.cutWait, 'Streaming corta a espera para milissegundos,'],
            [T.natEnd, 'controle modular ou naturalidade nativa.'],
          ]}
          colorAt={[T.natEnd, D.sand]}
        />
      </div>

      {/* Dois Reveals centrais */}
      <Reveal at={T.cascata} dur={2.1} term="Cascata Stream" def="STT, LLM e TTS fluindo em paralelo" />
      <Reveal at={T.s2s} dur={2.1} term="Speech-to-Speech" def="áudio entra, áudio sai, sem texto no meio" />
    </AbsoluteFill>
  );
};

export const SCENES: Scene[] = [
  {from: 0, to: END, C: Main, cues: [...revealCues(T.cascata), ...revealCues(T.s2s)] as Cue[]},
];
export const DUR = END;
export const Stage = makeStage('current.mp3', SCENES);
export const Poster = makePoster('CAMADA 2', 'Pipeline de Voz', 'Cascata em streaming vs. Speech-to-Speech nativo');
