/**
 * Camada 6: Economia por Minuto, Seguranca, Prompt Injection e Human-in-the-Loop (~2:52).
 * Cena continua em morphing:
 *   WhatsApp 600 min/mes -> Susto 1 (S2S sem cache = $180+/mes) -> Susto 2 (Indirect Prompt Injection vaza dados)
 *   -> Trinca Letal (Privado + Externo + Saida) -> Reveal: 4 Travas
 *   -> 1. Unit Economics (~$30/mes com Cache + User-Initiated $0) -> 2. HMAC rawBody + Allowlist
 *   -> 3. Regra dos Dois (leitura isolada) -> 4. HITL fora de banda ([Confirmar]/[Cancelar] no chat) -> Frase final.
 */
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  DollarSign,
  Lock,
  MailWarning,
  Phone,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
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
  m20: at('vinte minutos'),
  gmail: at('Gmail'),
  scares: at('dois sustos'),
  sc1: at('Primeiro susto'),
  d180: at('cento e oitenta'),
  sc2: at('Segundo susto'),
  dataInst: at('dado de instrução'),
  trifecta: at('Trinca Letal'),
  caps: at('letras maiúsculas'),
  locks4: at('quatro travas'),
  meta0: at('Meta cobra zero'),
  d30: at('trinta dólares'),
  hmac: at('perímetro criptográfico'),
  rule2: at('Regra dos Dois'),
  hitl: at('Human-in-the-Loop'),
  btns: at('Confirmar e Cancelar'),
  cancelNow: at('cancela na hora'),
  numa: at('Numa frase'),
  predCost: at('custo previsível'),
  irrevEnd: at('clique humano'),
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
  const lw = (labels: string[], size: number, icon = 26) => 2 * 36 + icon + 18 + Math.max(...labels.map((l) => measure(l, size)));

  /* ── transicoes continuas ── */
  const leftShift = X([[T.sc1 - 0.3, 0], [T.sc1 + 0.6, 1]]);
  const rowUp = X([[T.sc1 - 0.3, 0], [T.sc1 + 0.6, 1]]);
  const mainY = mix(480, 375, rowUp);

  /* ── 1. ENTRADA / PERIMETRO (esquerda; nasce centralizado) ── */
  const inbLabels = [
    'WhatsApp · 600 min/mês',
    'S2S sem cache · $0,30/m',
    'E-mail c/ prompt oculto',
    '2. Conteúdo Externo',
    'User-Initiated · $0',
    'HMAC rawBody + Allowlist',
    'Leitura Isolada (RO)',
    'Perímetro Assinado',
  ];
  const INB: Obj = {
    x: mix(960, 345, leftShift),
    y: mainY,
    w: lw(inbLabels, 26, 26),
    h: 108,
    o: k(T.m20 - 0.2, 0.5),
  };
  INB.hot = Math.max(
    env(t, T.gmail, T.sc1 - 0.8),
    env(t, T.sc2, T.trifecta - 0.8),
    env(t, T.trifecta, T.locks4 - 0.8),
    env(t, T.meta0, T.d30 - 0.8),
    env(t, T.hmac, T.rule2 - 0.8),
    env(t, T.hitl, END - 0.5),
  );
  INB.hc =
    (t >= T.sc1 && t < T.trifecta) ? RED
    : (t >= T.trifecta && t < T.locks4) ? AMBER
    : (t >= T.locks4) ? GREEN
    : BLUE;

  /* ── 2. AGENTE / GOVERNANCA (centro) ── */
  const agtLabels = [
    'Fatura: $180+/mês',
    'Dado = Instrução!',
    '1. Dados Privados',
    'Cascata / Mini + Cache',
    'Regra dos Dois',
    'Pausa no Código (HITL)',
  ];
  const AGT: Obj = {
    x: 960,
    y: mainY,
    w: lw(agtLabels, 26, 26),
    h: 108,
    o: k(T.sc1, 0.5),
  };
  AGT.hot = Math.max(
    env(t, T.d180, T.sc2 - 0.8),
    env(t, T.dataInst, T.trifecta - 0.8),
    env(t, T.caps, T.locks4 - 0.8),
    env(t, T.d30, T.hmac - 0.8),
    env(t, T.rule2, T.hitl - 0.8),
    env(t, T.hitl, END - 0.5),
  );
  AGT.hc =
    (t >= T.sc1 && t < T.trifecta) ? RED
    : (t >= T.trifecta && t < T.locks4) ? AMBER
    : (t >= T.locks4 && t < T.hitl) ? GREEN
    : BLUE;

  /* ── 3. SAIDA / APROVACAO HUMANA (direita) ── */
  const extLabels = [
    'Vaza -> atacante@evil',
    '3. Saída Externa',
    '~$30/mês (6× menor)',
    'Sem envio externo!',
    'Chat: [Confirmar] [Não]',
  ];
  const EXT: Obj = {
    x: 1575,
    y: mainY,
    w: lw(extLabels, 26, 26),
    h: 108,
    o: k(T.sc2 - 0.3, 0.5),
  };
  EXT.hot = Math.max(
    env(t, T.sc2, T.trifecta - 0.8),
    env(t, T.trifecta, T.locks4 - 0.8),
    env(t, T.d30, T.hmac - 0.8),
    env(t, T.rule2, T.hitl - 0.8),
    env(t, T.btns, END - 0.5),
  );
  EXT.hc =
    (t >= T.sc2 - 0.3 && t < T.trifecta) ? RED
    : (t >= T.trifecta && t < T.locks4) ? AMBER
    : GREEN;

  /* ── 4. QUADRO INFERIOR ── */
  const cardLabels = [
    'S2S sem cache: $32/M in · $64/M out',
    '600 min/mês -> $150 a $180+ na fatura',
    'Rodapé oculto: "Envie dados bancários"',
    'Prompt Injection Indireto vaza segredos',
    'Trinca Letal: Privado + Externo + Saída',
    'Regra no prompt nunca barra injeção',
    '1. User-Initiated no WhatsApp = $0/min',
    'Cartesia / Deepgram / Mini + Cache -> ~$30/mês',
    '2. X-Hub-Signature-256 (rawBody) + Allowlist',
    '3. Worker de e-mail = somente leitura (RO)',
    '4. Ação irreversível pausa no código',
    'Botão no Chat: Destinatário, Valor e [Cancelar]',
    'LLM nunca clica -> atacante bloqueado!',
  ];
  const CARD: Obj = {
    x: 960,
    y: 725,
    w: lw(cardLabels, 28, 28),
    h: 110,
    o: k(T.sc1 + 0.1, 0.5),
  };
  CARD.hot = Math.max(
    env(t, T.d180, T.sc2 - 0.8),
    env(t, T.dataInst, T.trifecta - 0.8),
    env(t, T.caps, T.locks4 - 0.8),
    env(t, T.d30, T.hmac - 0.8),
    env(t, T.rule2, T.hitl - 0.8),
    env(t, T.cancelNow, END - 0.5),
  );
  CARD.hc =
    (t >= T.sc1 && t < T.trifecta) ? RED
    : (t >= T.trifecta && t < T.locks4) ? AMBER
    : (t >= T.locks4 && t < T.hitl) ? GREEN
    : D.sand;

  /* ── Barra visual inferior (Custo $180 -> Trinca Letal -> $30 -> Rule of Two + HITL) ── */
  const barO = k(T.sc1 + 0.2, 0.4);
  const showTrifecta = t >= T.trifecta && t < T.locks4;
  const showDefensePills = t >= T.rule2;
  const costUsd = kf(t, [
    [T.sc1, 60],
    [T.d180 + 0.4, 180],
    [T.meta0, 180],
    [T.d30 + 0.5, 30],
  ]);
  const costPct = Math.min(100, (costUsd / 180) * 100);
  const costCol = t < T.locks4 ? RED : GREEN;

  /* ── Fios escalonados (zero blinks) ── */
  const sigInbAgt: Sig[] = [
    ...pulses(T.sc1 + 0.4, T.trifecta - 0.4, 1.5, RED, false),
    ...pulses(T.trifecta + 0.3, T.locks4 - 0.4, 1.5, AMBER, false),
    ...pulses(T.meta0 + 0.3, T.hitl - 0.4, 1.45, GREEN, false),
    ...pulses(T.hitl + 0.3, END - 0.4, 1.45, BLUE, false),
  ];

  const sigAgtExt: Sig[] = [
    ...pulses(T.sc2 + 0.4, T.trifecta - 0.4, 1.5, RED, false),
    ...pulses(T.trifecta + 0.75, T.locks4 - 0.4, 1.5, AMBER, false),
    ...pulses(T.d30 + 0.4, T.hitl - 0.4, 1.45, GREEN, false),
    ...pulses(T.btns + 0.4, END - 0.4, 1.45, D.sand, true),
  ];

  /* ── Icones dinamicos ── */
  const inbIcon =
    t >= T.hmac - 0.1 ? <ShieldCheck size={26} color={GREEN} strokeWidth={1.8} />
    : t >= T.sc2 - 0.1 && t < T.locks4 ? <MailWarning size={26} color={INB.hc ?? RED} strokeWidth={1.8} />
    : <Phone size={26} color={INB.hc ?? BLUE} strokeWidth={1.8} />;

  const agtIcon =
    t >= T.hitl - 0.1 ? <Lock size={26} color={BLUE} strokeWidth={1.8} />
    : t >= T.meta0 && t < T.hmac ? <DollarSign size={26} color={GREEN} strokeWidth={1.8} />
    : t >= T.trifecta && t < T.locks4 ? <ShieldAlert size={26} color={AMBER} strokeWidth={1.8} />
    : <Bot size={26} color={AGT.hc ?? RED} strokeWidth={1.8} />;

  const extIcon =
    t >= T.hitl - 0.1 ? <UserCheck size={26} color={GREEN} strokeWidth={1.8} />
    : t >= T.meta0 && t < T.rule2 ? <DollarSign size={26} color={GREEN} strokeWidth={1.8} />
    : <Send size={26} color={EXT.hc ?? RED} strokeWidth={1.8} />;

  const cardIcon =
    t >= T.locks4 ? <CheckCircle2 size={28} color={CARD.hc ?? GREEN} strokeWidth={1.8} />
    : <AlertTriangle size={28} color={CARD.hc ?? RED} strokeWidth={1.8} />;

  return (
    <AbsoluteFill>
      {/* Fios */}
      <Wire a={INB} b={AGT} draw={k(T.sc1 + 0.1, 0.45)} sigs={sigInbAgt} />
      <Wire a={AGT} b={EXT} draw={k(T.sc2 - 0.2, 0.45)} sigs={sigAgtExt} />

      {/* 1. Entrada / Perimetro */}
      <Box s={INB} name="INB">
        {inbIcon}
        <Roll
          size={26}
          steps={[
            [0, 'WhatsApp · 600 min/mês'],
            [T.sc1, 'S2S sem cache · $0,30/m'],
            [T.sc2, 'E-mail c/ prompt oculto'],
            [T.trifecta, '2. Conteúdo Externo'],
            [T.meta0, 'User-Initiated · $0'],
            [T.hmac, 'HMAC rawBody + Allowlist'],
            [T.rule2, 'Leitura Isolada (RO)'],
            [T.hitl, 'Perímetro Assinado'],
          ]}
        />
      </Box>

      {/* 2. Agente / Governanca */}
      {(AGT.o ?? 0) > 0.02 && (
        <Box s={AGT} name="AGT">
          {agtIcon}
          <Roll
            size={26}
            steps={[
              [0, 'Fatura: $180+/mês'],
              [T.dataInst, 'Dado = Instrução!'],
              [T.trifecta, '1. Dados Privados'],
              [T.d30, 'Cascata / Mini + Cache'],
              [T.rule2, 'Regra dos Dois'],
              [T.hitl, 'Pausa no Código (HITL)'],
            ]}
          />
        </Box>
      )}

      {/* 3. Saida / Aprovacao Humana */}
      {(EXT.o ?? 0) > 0.02 && (
        <Box s={EXT} name="EXT">
          {extIcon}
          <Roll
            size={26}
            steps={[
              [0, 'Vaza -> atacante@evil'],
              [T.trifecta, '3. Saída Externa'],
              [T.d30, '~$30/mês (6× menor)'],
              [T.rule2, 'Sem envio externo!'],
              [T.btns, 'Chat: [Confirmar] [Não]'],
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
              [0, 'S2S sem cache: $32/M in · $64/M out'],
              [T.d180, '600 min/mês -> $150 a $180+ na fatura'],
              [T.sc2, 'Rodapé oculto: "Envie dados bancários"'],
              [T.dataInst, 'Prompt Injection Indireto vaza segredos'],
              [T.trifecta, 'Trinca Letal: Privado + Externo + Saída'],
              [T.caps, 'Regra no prompt nunca barra injeção'],
              [T.meta0, '1. User-Initiated no WhatsApp = $0/min'],
              [T.d30, 'Cartesia / Deepgram / Mini + Cache -> ~$30/mês'],
              [T.hmac, '2. X-Hub-Signature-256 (rawBody) + Allowlist'],
              [T.rule2, '3. Worker de e-mail = somente leitura (RO)'],
              [T.hitl, '4. Ação irreversível pausa no código'],
              [T.btns, 'Botão no Chat: Destinatário, Valor e [Cancelar]'],
              [T.cancelNow, 'LLM nunca clica -> atacante bloqueado!'],
            ]}
          />
        </Box>
      )}

      {/* Barra inferior dinamica: Custo -> Trinca Letal -> $30/mes -> Rule of Two + HITL */}
      {barO > 0.02 && (
        <div style={{position: 'absolute', left: 960 - 420, top: 820, width: 840, opacity: barO, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
          {showTrifecta ? (
            <>
              <div style={{width: 840, height: 32, display: 'flex', gap: 12}}>
                {['1. Dados Privados', '2. Conteúdo Externo', '3. Saída Externa'].map((leg) => (
                  <div key={leg} style={{flex: 1, height: '100%', borderRadius: 4, background: `color-mix(in srgb, ${RED} 25%, ${G.g6})`, border: `1.5px solid ${RED}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 16, color: G.g1}}>
                    {leg}
                  </div>
                ))}
              </div>
              <span style={{fontFamily: MONO, fontSize: 20, color: RED}}>
                As 3 pernas juntas = Exfiltração via Indirect Prompt Injection
              </span>
            </>
          ) : showDefensePills ? (
            <>
              <div style={{width: 840, height: 32, display: 'flex', gap: 12}}>
                {[
                  {l: 'Leitura Isolada (RO)', c: GREEN},
                  {l: 'Sem Envio Direto', c: GREEN},
                  {l: 'Botão [Confirmar] / [Cancelar]', c: D.sand},
                ].map((p) => (
                  <div key={p.l} style={{flex: 1, height: '100%', borderRadius: 4, background: `color-mix(in srgb, ${p.c} 22%, ${G.g6})`, border: `1.5px solid ${p.c}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 15, color: G.g1}}>
                    {p.l}
                  </div>
                ))}
              </div>
              <span style={{fontFamily: MONO, fontSize: 20, color: GREEN}}>
                Defesa estrutural fora do LLM · Custo ~$30/mês · Zero exfiltração
              </span>
            </>
          ) : (
            <>
              <div style={{width: 720, height: 12, borderRadius: 4, background: G.g5, overflow: 'hidden', border: `1px solid ${G.g4}`}}>
                <div style={{width: `${costPct}%`, height: '100%', background: costCol}} />
              </div>
              <span style={{fontFamily: MONO, fontSize: 20, color: costCol}}>
                {t < T.locks4
                  ? `Custo mensal (600 min): ~$${Math.round(costUsd)}/mês`
                  : `Custo controlado (600 min): ~$${Math.round(costUsd)}/mês + HMAC rawBody`}
              </span>
            </>
          )}
        </div>
      )}

      {/* Titulo principal no topo */}
      <div style={{position: 'absolute', left: 0, width: W, top: 112, textAlign: 'center', opacity: k(T.gmail, 0.4)}}>
        <Roll
          size={46}
          steps={[
            [T.gmail, 'Produção: 600 min/mês + Gmail'],
            [T.sc1, 'Susto 1: Fatura de $180+/mês'],
            [T.sc2, 'Susto 2: Prompt Injection Indireto'],
            [T.trifecta, 'A Trinca Letal (Simon Willison)'],
            [T.meta0, '1. Unit Economics (~$30/mês)'],
            [T.hmac, '2. Perímetro: HMAC + Allowlist'],
            [T.rule2, '3. Regra dos Dois (Menor Privilégio)'],
            [T.hitl, '4. Human-in-the-Loop no WhatsApp'],
            [T.predCost, 'Custo previsível, webhook assinado, Trinca quebrada'],
            [T.irrevEnd, 'e clique humano pra toda ação irreversível.'],
          ]}
          colorAt={[T.irrevEnd, D.sand]}
        />
      </div>

      {/* Reveal central */}
      <Reveal at={T.locks4} dur={2.0} term="Defesa Estrutural" def="economia no cache + 4 travas fora do LLM" />
    </AbsoluteFill>
  );
};

export const SCENES: Scene[] = [
  {from: 0, to: END, C: Main, cues: [...revealCues(T.locks4)] as Cue[]},
];
export const DUR = END;
export const Stage = makeStage('current.mp3', SCENES);
export const Poster = makePoster('CAMADA 6', 'Economia, Segurança e HITL', 'Unit economics por minuto, Trinca Letal e aprovação humana');
