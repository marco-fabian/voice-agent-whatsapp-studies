/**
 * Camada 3: Turn-taking, VAD, End-of-Utterance e Barge-in (~3:11).
 * Cena continua em morphing:
 *   Microfone (voo de sexta... 700ms... terca) -> 3 falhas do VAD fixo (atropelo, aham/eco, memoria fantasma)
 *   -> 3 confusoes (Silero so mede som, backchannel/eco, geracao vs reproducao)
 *   -> Reveal: Turn-taking -> End-of-Utterance semantico (0,5s a 3,0s) + AEC3 + Filtro de backchannel
 *   -> Barge-in sincronizado (Flush + Playout Position + Truncate no historico) -> Frase final.
 */
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {
  Activity,
  AlertTriangle,
  Bot,
  Brain,
  CheckCircle2,
  Mic,
  Scissors,
  ShieldCheck,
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
  intro: at('falar e de calar'),
  flight: at('remarcando um voo'),
  opts3: at('três horários'),
  fixed: at('silêncio fixo'),
  ms500: at('quinhentos milissegundos'),
  aham: at('simples aham'),
  ahead3: at('três segundos à frente'),
  ghost: at('Memória fantasma'),
  why3: at('três confusões'),
  silero: at('Silero'),
  backch: at('backchannel'),
  playSpd: at('velocidade de reprodução'),
  sol: at('Turn-taking Semântico'),
  eou: at('End-of-Utterance'),
  win05: at('meio segundo e três'),
  tuesOk: at('terça de manhã', at('meio segundo e três')),
  aec: at('cancelamento de eco'),
  adapt: at('filtro adaptativo'),
  barge3: at('três ações juntas'),
  flush: at('Limpa na hora'),
  playPos: at('playout position'),
  trunc: at('trunca o histórico'),
  numa: at('Numa frase'),
  vadSound: at('VAD ouve som'),
  histEnd: at('histórico juntos'),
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
  const lw = (labels: string[], size: number, icon = 30) => 2 * 36 + icon + 18 + Math.max(...labels.map((l) => measure(l, size)));

  /* ── transicoes continuas ── */
  const micLeft = X([[T.opts3 - 0.5, 0], [T.opts3 + 0.4, 1]]);
  const rowUp = X([[T.fixed - 0.3, 0], [T.fixed + 0.7, 1]]);
  const mainY = mix(480, 385, rowUp);

  /* ── 1. MICROFONE (esquerda; nasce centralizado) ── */
  const micLabels = [
    'Microfone · WhatsApp',
    'Voo de sexta (700 ms)',
    '"Aham" / Viva-voz',
    '"Espera, pega a das 8h"',
    'AEC3 · Sem eco',
  ];
  const MIC: Obj = {
    x: mix(960, 345, micLeft),
    y: mainY,
    w: lw(micLabels, 28, 28),
    h: 108,
    o: k(T.intro - 0.2, 0.5),
  };
  MIC.hot = Math.max(
    env(t, T.flight, T.opts3 - 0.8),
    env(t, T.aham, T.ahead3 - 0.8),
    env(t, T.aec, T.adapt - 0.8),
    env(t, T.barge3, T.flush - 0.6),
  );
  MIC.hc =
    (t >= T.aham - 0.2 && t < T.why3) ? RED
    : (t >= T.aec - 0.2 && t < T.barge3) ? GREEN
    : (t >= T.barge3 - 0.2) ? D.sand
    : BLUE;

  /* ── 2. VAD / DETECTOR DE TURNO (centro) ── */
  const vadLabels = [
    'VAD Fixo · 500 ms',
    'Silero VAD (só som)',
    'VAD + Turn Detector',
    'AEC + Filtro Adaptativo',
    'Barge-in Sincronizado',
  ];
  const VAD: Obj = {
    x: 960,
    y: mainY,
    w: lw(vadLabels, 28, 28),
    h: 108,
    o: k(T.fixed - 0.2, 0.5),
  };
  VAD.hot = Math.max(
    env(t, T.ms500, T.aham - 0.8),
    env(t, T.silero, T.backch - 0.8),
    env(t, T.eou, T.aec - 0.8),
    env(t, T.adapt, T.barge3 - 0.8),
    env(t, T.flush, END - 0.5),
  );
  VAD.hc =
    (t >= T.fixed && t < T.why3) ? RED
    : (t >= T.why3 && t < T.sol) ? AMBER
    : (t >= T.eou - 0.2 && t < T.aec) ? BLUE
    : GREEN;

  /* ── 3. ASSISTENTE / HISTORICO (direita) ── */
  const agLabels = [
    'Assistente · 3 opções',
    'Atropela a fala!',
    'Trava no "Aham"!',
    'Salva 11h + bagagem',
    'Buffer +3 s à frente',
    'Espera 0,5 s a 3,0 s',
    'Ignora "Aham" / Retoma',
    'Flush + Truncate 8h',
  ];
  const AG: Obj = {
    x: 1575,
    y: mainY,
    w: lw(agLabels, 28, 28),
    h: 108,
    o: k(T.opts3 - 0.2, 0.5),
  };
  AG.hot = Math.max(
    env(t, T.ms500 + 1.0, T.aham - 0.8),
    env(t, T.ahead3, T.why3 - 0.8),
    env(t, T.playSpd, T.sol - 0.8),
    env(t, T.tuesOk, T.aec - 0.8),
    env(t, T.trunc, END - 0.5),
  );
  AG.hc =
    (t >= T.fixed && t < T.why3) ? RED
    : (t >= T.why3 && t < T.sol) ? AMBER
    : GREEN;

  /* ── 4. QUADRO INFERIOR (Diagnostico -> Regras -> Barge-in Atomico) ── */
  const boardLabels = [
    'Pausa 700 ms > 500 ms -> atropelo',
    '"Aham" ou eco -> interrupção falsa',
    'Ouviu "8h" · Salvo "11h + bagagem"',
    'Memória fantasma no próximo turno',
    'Silêncio acústico ≠ fim de ideia',
    'Eco e backchannel ≠ interrupção',
    'Geração roda 3 s à frente do ouvido',
    'EOU: min 0,5 s · max 3,0 s',
    'Frase fechou -> responde em 0,5 s',
    'AEC3 subtrai voz da IA no viva-voz',
    'Ignora "Aham" · Retoma em 2 s',
    '1. Flush do buffer + cancela TTS',
    '2. Lê playout position no falante',
    '3. Truncate: salva só "8h" (sem 11h)',
  ];
  const BOARD: Obj = {
    x: 960,
    y: 745,
    w: lw(boardLabels, 30, 30),
    h: 112,
    o: k(T.ms500 - 0.2, 0.5),
  };
  BOARD.hot = Math.max(
    env(t, T.ms500, T.aham - 0.8),
    env(t, T.aham, T.ahead3 - 0.8),
    env(t, T.ghost, T.why3 - 0.8),
    env(t, T.win05, T.aec - 0.8),
    env(t, T.adapt, T.barge3 - 0.8),
    env(t, T.trunc, END - 0.5),
  );
  BOARD.hc =
    (t >= T.ms500 - 0.2 && t < T.why3) ? RED
    : (t >= T.why3 && t < T.sol) ? AMBER
    : (t >= T.sol && t < T.aec) ? BLUE
    : GREEN;

  /* ── Barra visual de estado abaixo do BOARD (silencio / buffer fantasma / truncamento) ── */
  const barO = k(T.ms500 + 0.2, 0.4);
  const barPct = kf(t, [
    [T.ms500, 35],
    [T.ms500 + 2.0, 100],
    [T.ahead3 - 0.5, 100],
    [T.ahead3 + 0.5, 100],
    [T.win05 - 0.4, 100],
    [T.win05 + 0.6, 55],
    [T.tuesOk, 25],
    [T.flush - 0.5, 100],
    [T.flush + 0.6, 35],
    [T.trunc + 0.4, 35],
  ]);
  const barCol = t < T.why3 ? RED : (t < T.sol ? AMBER : GREEN);
  const barText =
    t < T.aham ? 'Silêncio: 700 ms (estourou corte fixo de 500 ms)'
    : t < T.why3 ? 'Buffer gerado: 100% salvo · Usuário ouviu só 35% ("8h")'
    : t < T.sol ? 'VAD = som · Backchannel = continue · Buffer ≠ ouvido'
    : t < T.aec ? 'Janela semântica ativa: 0,5 s (completa) a 3,0 s (incompleta)'
    : t < T.barge3 ? 'AEC3 + filtro adaptativo (falso alarme retoma em 2,0 s)'
    : 'Playout position: 35% -> histórico truncado em "8h" (zero fantasma)';

  /* ── Fios escalonados (sem picos simultaneos -> zero blinks) ── */
  const sigMicVad: Sig[] = [
    ...pulses(T.fixed + 0.3, T.why3 - 0.4, 1.5, RED, false),
    ...pulses(T.why3 + 0.3, T.sol - 0.4, 1.5, AMBER, false),
    ...pulses(T.eou, T.aec - 0.4, 1.45, BLUE, false),
    ...pulses(T.aec + 0.3, T.barge3 - 0.4, 1.45, GREEN, false),
    ...pulses(T.barge3 + 0.3, END - 0.4, 1.45, D.sand, false),
  ];

  const sigVadAg: Sig[] = [
    ...pulses(T.fixed + 0.75, T.why3 - 0.4, 1.5, RED, false),
    ...pulses(T.why3 + 0.75, T.sol - 0.4, 1.5, AMBER, true),
    ...pulses(T.eou + 0.45, T.aec - 0.4, 1.45, BLUE, false),
    ...pulses(T.aec + 0.75, T.barge3 - 0.4, 1.45, GREEN, true),
    ...pulses(T.barge3 + 0.75, END - 0.4, 1.45, GREEN, false),
  ];

  /* ── Icones dinamicos ── */
  const vadIcon =
    t >= T.flush - 0.1 ? <Scissors size={28} color={GREEN} strokeWidth={1.8} />
    : t >= T.aec - 0.1 ? <ShieldCheck size={28} color={GREEN} strokeWidth={1.8} />
    : t >= T.eou - 0.1 ? <Brain size={28} color={BLUE} strokeWidth={1.8} />
    : <Activity size={28} color={VAD.hc ?? RED} strokeWidth={1.8} />;

  const boardIcon =
    t >= T.barge3 - 0.1 ? <Scissors size={30} color={GREEN} strokeWidth={1.8} />
    : t >= T.sol ? <CheckCircle2 size={30} color={BOARD.hc ?? BLUE} strokeWidth={1.8} />
    : <AlertTriangle size={30} color={BOARD.hc ?? RED} strokeWidth={1.8} />;

  return (
    <AbsoluteFill>
      {/* Fios limpos */}
      <Wire a={MIC} b={VAD} draw={k(T.fixed, 0.45)} sigs={sigMicVad} />
      <Wire a={VAD} b={AG} draw={k(T.fixed + 0.15, 0.45)} sigs={sigVadAg} />

      {/* 1. Microfone */}
      <Box s={MIC} name="MIC">
        <Mic size={28} color={MIC.hc ?? BLUE} strokeWidth={1.8} />
        <Roll
          size={28}
          steps={[
            [0, 'Microfone · WhatsApp'],
            [T.flight, 'Voo de sexta (700 ms)'],
            [T.aham, '"Aham" / Viva-voz'],
            [T.ahead3, '"Espera, pega a das 8h"'],
            [T.win05, 'Voo de sexta (700 ms)'],
            [T.aec, 'AEC3 · Sem eco'],
            [T.barge3, '"Espera, pega a das 8h"'],
          ]}
        />
      </Box>

      {/* 2. VAD / Turn Detector */}
      {(VAD.o ?? 0) > 0.02 && (
        <Box s={VAD} name="VAD">
          {vadIcon}
          <Roll
            size={28}
            steps={[
              [0, 'VAD Fixo · 500 ms'],
              [T.silero, 'Silero VAD (só som)'],
              [T.eou, 'VAD + Turn Detector'],
              [T.aec, 'AEC + Filtro Adaptativo'],
              [T.barge3, 'Barge-in Sincronizado'],
            ]}
          />
        </Box>
      )}

      {/* 3. Assistente / Historico */}
      {(AG.o ?? 0) > 0.02 && (
        <Box s={AG} name="AG">
          <Bot size={28} color={AG.hc ?? BLUE} strokeWidth={1.8} />
          <Roll
            size={28}
            steps={[
              [0, 'Assistente · 3 opções'],
              [T.ms500 + 1.0, 'Atropela a fala!'],
              [T.aham + 0.4, 'Trava no "Aham"!'],
              [T.ahead3 + 0.4, 'Salva 11h + bagagem'],
              [T.playSpd, 'Buffer +3 s à frente'],
              [T.win05, 'Espera 0,5 s a 3,0 s'],
              [T.adapt, 'Ignora "Aham" / Retoma'],
              [T.flush, 'Flush + Truncate 8h'],
            ]}
          />
        </Box>
      )}

      {/* 4. Quadro inferior */}
      {(BOARD.o ?? 0) > 0.02 && (
        <Box s={BOARD} name="BOARD">
          {boardIcon}
          <Roll
            size={30}
            steps={[
              [0, 'Pausa 700 ms > 500 ms -> atropelo'],
              [T.aham, '"Aham" ou eco -> interrupção falsa'],
              [T.ahead3, 'Ouviu "8h" · Salvo "11h + bagagem"'],
              [T.ghost, 'Memória fantasma no próximo turno'],
              [T.silero, 'Silêncio acústico ≠ fim de ideia'],
              [T.backch, 'Eco e backchannel ≠ interrupção'],
              [T.playSpd, 'Geração roda 3 s à frente do ouvido'],
              [T.win05, 'EOU: min 0,5 s · max 3,0 s'],
              [T.tuesOk, 'Frase fechou -> responde em 0,5 s'],
              [T.aec, 'AEC3 subtrai voz da IA no viva-voz'],
              [T.adapt, 'Ignora "Aham" · Retoma em 2 s'],
              [T.flush, '1. Flush do buffer + cancela TTS'],
              [T.playPos, '2. Lê playout position no falante'],
              [T.trunc, '3. Truncate: salva só "8h" (sem 11h)'],
            ]}
          />
        </Box>
      )}

      {/* Barra de estado abaixo do BOARD */}
      {barO > 0.02 && (
        <div style={{position: 'absolute', left: 960 - 360, top: 836, width: 720, opacity: barO, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
          <div style={{width: 720, height: 12, borderRadius: 4, background: G.g5, overflow: 'hidden', border: `1px solid ${G.g4}`}}>
            <div style={{width: `${barPct}%`, height: '100%', background: barCol}} />
          </div>
          <span style={{fontFamily: MONO, fontSize: 21, color: barCol}}>
            {barText}
          </span>
        </div>
      )}

      {/* Titulo principal no topo */}
      <div style={{position: 'absolute', left: 0, width: W, top: 112, textAlign: 'center', opacity: k(T.flight, 0.4)}}>
        <Roll
          size={48}
          steps={[
            [T.flight, 'Remarcando um voo por voz'],
            [T.fixed, '3 falhas do VAD de silêncio fixo'],
            [T.ghost, 'Memória fantasma pós-interrupção'],
            [T.why3, 'Por que o turno quebra?'],
            [T.eou, 'End-of-Utterance Semântico'],
            [T.aec, 'AEC3 e Filtro de Backchannel'],
            [T.barge3, 'Barge-in em 3 ações atômicas'],
            [T.vadSound, 'VAD ouve som, o turno entende a ideia,'],
            [T.histEnd, 'e o barge-in corta áudio e histórico juntos.'],
          ]}
          colorAt={[T.histEnd, D.sand]}
        />
      </div>

      {/* Reveal central */}
      <Reveal at={T.sol} dur={2.1} term="Turn-taking" def="VAD acústico + fim de turno semântico + barge-in" />
    </AbsoluteFill>
  );
};

export const SCENES: Scene[] = [
  {from: 0, to: END, C: Main, cues: [...revealCues(T.sol)] as Cue[]},
];
export const DUR = END;
export const Stage = makeStage('current.mp3', SCENES);
export const Poster = makePoster('CAMADA 3', 'Turn-taking, VAD e Barge-in', 'End-of-Utterance semântico, AEC3 e truncamento de histórico');
