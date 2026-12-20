/**
 * Camada 1: O "Cano" do WhatsApp (Calling API, WebRTC/Opus, SIP e regras da Meta, ~3:18).
 * Cena continua em morphing:
 *   Celular 4G <-> Meta RTC <-> Seu Servidor (chamada 9841 atras de firewall)
 *   -> 3 falhas ao atender direto (SDP Offer so texto, Alo cortado, timeout de 20s)
 *   -> Dois canos (WhatsApp Leg + Business Leg, Opus 48 kHz vs 8 kHz, ICE-lite/controlling + STUN + TURN)
 *   -> Reveal: Calling API -> WebRTC (DTLS-SRTP) vs SIP sobre TLS
 *   -> Repeticao da chamada 9841 (connect -> addTrack -> pre_accept -> tunel ICE/DTLS -> accept -> Opus ao vivo)
 *   -> Regras da Meta (Voce liga = Gratis vs IA liga = Permissao/Pago) -> Frase final.
 */
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {
  AudioLines,
  Compass,
  FileText,
  Lock,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  Radio,
  Server,
  ShieldCheck,
  Smartphone,
  Waypoints,
} from 'lucide-react';
import {Cue, D, makePoster, makeStage, measure, MONO, Reveal, revealCues, Scene, useFontsReady, useT, W} from '../ds';
import {BLUE, Box, env, G, Glyphs, kf, makeAt, mix, Obj, Roll, Sig, useK, Wire} from '../kit';
import A from './current.anchors.json';
import WORDS from './current.words.json';

const a = A as Record<string, number>;
const at = makeAt(WORDS as any);
const RED = '#E5736B', GREEN = '#7ED3A0', AMBER = '#E8B36B';
const END = a.end;
const sig = (x: number, c?: string, back?: boolean): Sig => ({at: x, c, back});

const T = {
  c4g: at('quatro G'),
  callId: at('nove oito quatro um'),
  fw: at('firewall'),
  whHttp: at('webhook HTTP'),
  direct: at('atender direto'),
  offer: at('SDP Offer'),
  accDir: at('accept direto'),
  alo: at('fala alô'),
  track: at('anexar a faixa'),
  t20: at('vinte segundos'),
  pipes: at('dois canos'),
  waLeg: at('WhatsApp Leg'),
  bizLeg: at('Business Leg'),
  sdpTxt: at('contrato de texto'),
  opus: at('codec Opus'),
  old8k: at('telefonia antiga'),
  privIp: at('IP privado'),
  iceLite: at('ICE lite'),
  stun: at('STUN'),
  turn: at('TURN'),
  api: at('WhatsApp Business Calling'),
  twoOpt: at('duas opções'),
  webrtc: at('WebRTC direto'),
  sip: at('SIP sobre TLS'),
  rep: at('Vamos repetir'),
  conn: at('evento connect'),
  preAcc: at('pre accept'),
  shut: at('fecha em silêncio'),
  accOk: at('manda o accept'),
  free: at('chamada é grátis'),
  paid: at('assistente liga'),
  numa: at('Numa frase'),
  contract: at('negocia o contrato'),
  beforeAlo: at('antes do alô'),
};

/** Wire from edge to edge at any angle with fill->drain signals. */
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

/** Gentle periodic pulses so active links never freeze. */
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
  const rowUp = X([[T.pipes - 0.2, 0], [T.pipes + 0.9, 1]]);           // linha principal sobe para abrir espaco embaixo
  const toSplitD = X([[T.twoOpt - 0.2, 0], [T.twoOpt + 0.9, 1]]);      // abre 2 opcoes (WebRTC vs SIP)
  const toCenterE = X([[T.rep - 0.2, 0], [T.rep + 0.8, 1]]);           // recolhe para tracker central do handshake 9841
  const toSplitE = X([[T.free + 0.45, 0], [T.free + 1.05, 1]]);          // abre 2 regras da Meta (Gratis vs Pago) apos swap de texto
  const mainY = mix(470, 390, rowUp);

  /* ── 1. CELULAR (Usuario: nasce centralizado e desliza para a esquerda quando a Meta entra) ── */
  const usrShift = X([[T.callId - 0.5, 0], [T.callId + 0.4, 1]]);
  const usrW = lw(['Celular 4G', 'Alô? (cortado)', 'Você liga'], 32);
  const USR: Obj = {
    x: mix(950, 330, usrShift),
    y: mainY,
    w: usrW,
    h: 108,
    o: k(T.c4g - 0.2, 0.5),
  };
  USR.hot = Math.max(
    env(t, T.c4g, T.callId),
    env(t, T.alo - 0.1, T.track - 0.2),
    env(t, T.waLeg, T.bizLeg),
    env(t, T.accOk + 0.5, T.free - 0.3),
    env(t, T.free, T.paid - 0.2),
  );
  USR.hc = (t >= T.alo - 0.2 && t < T.pipes) ? RED : (t >= T.accOk ? GREEN : BLUE);

  /* ── 2. META RTC ── */
  const metaW = lw(['Meta RTC', 'Meta · ICE-lite', 'Calling API'], 32);
  const META: Obj = {
    x: 950,
    y: mainY,
    w: metaW,
    h: 108,
    o: k(T.callId - 0.2, 0.5),
  };
  META.hot = Math.max(
    env(t, T.callId, T.fw),
    env(t, T.t20 - 0.2, T.pipes - 0.3),
    env(t, T.iceLite, T.stun),
    env(t, T.api + 2.4, T.twoOpt + 0.5),
    env(t, T.conn, T.preAcc),
    env(t, T.shut, T.accOk),
  );
  META.hc = (t >= T.t20 - 0.2 && t < T.pipes) ? RED : (t >= T.shut ? GREEN : D.sand);

  /* ── 3. SEU SERVIDOR ── */
  const srvW = lw(['Seu Servidor', '10.0.1.14 (NAT)', 'ICE-controlling'], 32);
  const SRV: Obj = {
    x: 1560,
    y: mainY,
    w: srvW,
    h: 108,
    o: k(T.fw - 0.3, 0.5),
  };
  SRV.hot = Math.max(
    env(t, T.fw, T.direct - 0.2),
    env(t, T.offer, T.accDir),
    env(t, T.track, T.t20),
    env(t, T.privIp, T.iceLite),
    env(t, T.preAcc, T.shut),
    env(t, T.accOk, T.free - 0.2),
  );
  SRV.hc = (t >= T.track && t < T.pipes) ? RED : (t >= T.preAcc ? GREEN : BLUE);

  /* ── Parede NAT / Firewall (entre Meta e Servidor) ── */
  const fwVis = Math.max(
    env(t, T.fw, T.offer + 0.8),
    env(t, T.track + 1.0, T.pipes - 0.3),
    env(t, T.privIp, T.api - 0.3),
  );

  /* ── 4. CAIXA INFERIOR ESQUERDA / CENTRO (Status -> Opus -> TURN -> WebRTC -> Handshake -> Gratis) ── */
  const cardLabels = [
    'SDP Offer (só texto)',
    'accept direto · sem túnel',
    'Alô? ... 2 s cortados',
    '20 s sem mídia · FAILED',
    'Sinalização vs. Mídia',
    'Opus 48 kHz vs. 8 kHz',
    'TURN · Ponte Relay',
    'WebRTC · DTLS-SRTP',
    '1. Webhook connect + SDP',
    '2. addTrack() -> pre_accept',
    '3. Túnel ICE + DTLS ok',
    '4. accept -> Opus 48 kHz',
    'Você liga · Grátis ($0)',
  ];
  const cardCenterW = lw(cardLabels, 30, 30);
  const cardSplitW = lw(['WebRTC · DTLS-SRTP', 'Você liga · Grátis ($0)', 'TURN · Ponte Relay'], 30, 30);

  const isSplitNow = Math.max(0, toSplitD - toCenterE) + toSplitE;
  const cardX = mix(950, 620, Math.min(1, isSplitNow));
  const cardW = mix(cardCenterW, cardSplitW, Math.min(1, isSplitNow));
  const CARD: Obj = {
    x: cardX,
    y: 760,
    w: cardW,
    h: 112,
    o: k(T.offer - 0.2, 0.5),
  };
  CARD.hot = Math.max(
    env(t, T.offer, T.accDir - 0.2),
    env(t, T.alo - 0.1, T.pipes - 0.3),
    env(t, T.opus, T.privIp - 0.2),
    env(t, T.turn, T.api - 0.3),
    env(t, T.webrtc, T.sip - 0.2),
    env(t, T.preAcc, T.free - 0.2),
    env(t, T.free, T.paid - 0.2),
  );
  CARD.hc =
    (t >= T.alo - 0.2 && t < T.pipes) ? RED
    : (t >= T.opus && t < T.privIp) ? GREEN
    : (t >= T.turn && t < T.api) ? D.sand
    : (t >= T.webrtc && t < T.sip) ? BLUE
    : (t >= T.shut) ? GREEN
    : BLUE;

  /* ── 5. CAIXA INFERIOR DIREITA (STUN -> SIP/TLS -> recolhe -> IA liga / Pago) ── */
  const stunW = lw(['STUN · IP público'], 30, 30);
  const auxFullW = lw(['STUN · IP público', 'SIP / TLS · Asterisk', 'IA liga · Permissão / Pago'], 30, 30);
  const auxCurW = mix(stunW, auxFullW, Math.min(1, toSplitD));
  const auxStunOn = k(T.stun - 0.2, 0.5);
  const auxTuckE = X([[T.rep - 0.2, 0], [T.rep + 0.6, 1]]);
  const auxBackE = X([[T.paid - 0.3, 0], [T.paid + 0.5, 1]]);
  const auxVisible = auxStunOn * (1 - auxTuckE) + auxBackE;
  const auxX = mix(1560, 1280, Math.min(1, toSplitD));
  const AUX: Obj = {
    x: mix(SRV.x, t < T.rep ? auxX : 1280, Math.min(1, auxVisible)),
    y: mix(SRV.y, 760, Math.min(1, auxVisible)),
    w: mix(SRV.w * 0.7, auxCurW, Math.min(1, auxVisible)),
    h: 112,
    o: auxVisible > 0.02 ? Math.min(1, auxVisible) : 0,
  };
  AUX.hot = Math.max(
    env(t, T.stun, T.turn - 0.1),
    env(t, T.sip, T.rep - 0.3),
    env(t, T.paid, T.numa - 0.2),
  );
  AUX.hc = t >= T.paid - 0.2 ? AMBER : (t >= T.sip - 0.2 ? D.sand : BLUE);

  /* ── Barra de progresso do timeout de 20s (so durante b5 -> b6) ── */
  const t20BarO = env(t, T.track + 0.4, T.pipes - 0.4);
  const t20Pct = kf(t, [[T.track + 0.4, 0], [T.t20 + 0.6, 100]]);

  /* ── Sinais ao vivo em todos os fios (tela nunca fica parada > 1s) ── */
  const sigUsrMeta: Sig[] = [
    ...pulses(T.callId + 0.3, T.alo - 0.3, 1.15, BLUE, false),
    ...pulses(T.callId + 0.9, T.alo - 0.3, 1.15, D.sand, true),
    ...pulses(T.alo, T.pipes - 0.4, 1.2, RED, false),
    ...pulses(T.pipes, T.api - 0.3, 1.15, BLUE, false),
    ...pulses(T.pipes + 0.6, T.api - 0.3, 1.15, D.sand, true),
    ...pulses(T.twoOpt, T.rep - 0.4, 1.15, BLUE, false),
    ...pulses(T.twoOpt + 0.6, T.rep - 0.4, 1.15, D.sand, true),
    ...pulses(T.rep, T.accOk - 0.3, 1.35, BLUE, false),
    ...pulses(T.accOk, END - 0.3, 1.45, GREEN, false),
    ...pulses(T.accOk + 0.72, END - 0.3, 1.45, D.sand, true),
  ];

  const sigMetaSrv: Sig[] = [
    ...pulses(T.fw + 0.3, T.offer - 0.3, 1.15, BLUE, false),
    ...pulses(T.offer, T.accDir - 0.2, 1.15, BLUE, false),
    ...pulses(T.accDir, T.track - 0.2, 1.15, D.sand, true),
    ...pulses(T.track, T.pipes - 0.3, 1.15, RED, true),
    ...pulses(T.bizLeg, T.privIp - 0.3, 1.15, BLUE, false),
    ...pulses(T.bizLeg + 0.6, T.privIp - 0.3, 1.15, GREEN, true),
    ...pulses(T.privIp, T.api - 0.3, 1.2, RED, false),
    ...pulses(T.twoOpt + 0.2, T.rep - 0.3, 1.15, D.sand, true),
    ...pulses(T.conn, T.preAcc - 0.2, 1.15, BLUE, false),
    ...pulses(T.preAcc, T.shut - 0.2, 1.15, D.sand, true),
    ...pulses(T.shut, T.accOk - 0.2, 1.15, GREEN, false),
    ...pulses(T.shut + 0.6, T.accOk - 0.2, 1.35, GREEN, true),
    ...pulses(T.accOk + 0.38, END - 0.3, 1.45, GREEN, false),
    ...pulses(T.accOk + 1.10, END - 0.3, 1.45, D.sand, true),
  ];

  const sigSrvStun: Sig[] = [
    ...pulses(T.stun + 0.2, T.api - 0.4, 1.3, BLUE, false),
    ...pulses(T.stun + 0.85, T.api - 0.4, 1.3, D.sand, true),
  ];

  const sigTurn: Sig[] = [
    ...pulses(T.turn + 0.2, T.api - 0.4, 1.25, D.sand, false),
    ...pulses(T.turn + 0.85, T.api - 0.4, 1.25, D.sand, true),
  ];

  const stunWireDraw = k(T.stun, 0.4) * (1 - k(T.api - 0.3, 0.3));
  const turnWireDraw = k(T.turn, 0.4) * (1 - k(T.api - 0.3, 0.3));

  /* ── Icone dinamico da caixa CARD ── */
  const cardIcon =
    t >= T.free - 0.2 ? <PhoneIncoming size={30} color={GREEN} strokeWidth={1.8} />
    : t >= T.rep - 0.2 ? <ShieldCheck size={30} color={t >= T.shut ? GREEN : BLUE} strokeWidth={1.8} />
    : t >= T.twoOpt - 0.2 ? <Lock size={30} color={BLUE} strokeWidth={1.8} />
    : t >= T.turn - 0.2 ? <Waypoints size={30} color={D.sand} strokeWidth={1.8} />
    : t >= T.opus - 0.2 ? <AudioLines size={30} color={GREEN} strokeWidth={1.8} />
    : <FileText size={30} color={t >= T.alo - 0.2 && t < T.pipes ? RED : BLUE} strokeWidth={1.8} />;

  const auxIcon =
    t >= T.paid - 0.2 ? <PhoneOutgoing size={30} color={AMBER} strokeWidth={1.8} />
    : t >= T.twoOpt - 0.2 ? <PhoneCall size={30} color={D.sand} strokeWidth={1.8} />
    : <Compass size={30} color={BLUE} strokeWidth={1.8} />;

  /* ── Etiquetas das duas pernas (WhatsApp Leg / Business Leg) ── */
  const legsO = env(t, T.waLeg - 0.1, T.privIp - 0.3);

  return (
    <AbsoluteFill>
      {/* Fios principais (sempre sem cruzar caixas) */}
      <Wire a={USR} b={META} draw={k(T.callId, 0.5)} sigs={sigUsrMeta} />
      <Wire a={META} b={SRV} draw={k(T.fw, 0.5)} sigs={sigMetaSrv} />

      {/* Fios STUN (vertical SRV <-> AUX) e TURN (vertical META <-> CARD + SRV -> CARD) */}
      <CWire a={SRV} b={AUX} draw={stunWireDraw} sigs={sigSrvStun} />
      <CWire a={META} b={CARD} draw={turnWireDraw} sigs={sigTurn} />
      <CWire a={SRV} b={CARD} draw={turnWireDraw} sigs={sigTurn} />

      {/* Barreira visual NAT / Firewall entre Meta e Servidor */}
      {fwVis > 0.02 && (
        <svg style={{position: 'absolute', left: 0, top: 0, pointerEvents: 'none', opacity: fwVis}} width={W} height={1080}>
          <line x1={1255} y1={mainY - 105} x2={1255} y2={mainY + 105} stroke={RED} strokeWidth={3} strokeDasharray="10 8" />
          <text x={1255} y={mainY - 122} textAnchor="middle" fill={RED} fontFamily={MONO} fontSize={22} fontWeight={500}>
            NAT / Firewall
          </text>
        </svg>
      )}

      {/* Etiquetas limpas das duas pernas (so durante c2-c4) */}
      {legsO > 0.02 && (
        <>
          <div style={{position: 'absolute', left: 490, width: 300, top: mainY - 115, textAlign: 'center', opacity: legsO}}>
            <Glyphs text="WhatsApp Leg" at={T.waLeg} out={T.privIp - 0.4} size={26} mono color={BLUE} weight={500} />
          </div>
          <div style={{position: 'absolute', left: 1110, width: 300, top: mainY - 115, textAlign: 'center', opacity: legsO}}>
            <Glyphs text="Business Leg" at={T.bizLeg} out={T.privIp - 0.4} size={26} mono color={D.sand} weight={500} />
          </div>
        </>
      )}

      {/* 1. Celular */}
      <Box s={USR} name="USR">
        <Smartphone size={32} color={USR.hc ?? G.g1} strokeWidth={1.7} />
        <Roll
          size={32}
          steps={[
            [0, 'Celular 4G'],
            [T.alo, 'Alô? (cortado)'],
            [T.pipes, 'Celular 4G'],
            [T.free, 'Você liga'],
          ]}
          colorAt={[T.accOk, G.g1]}
        />
      </Box>

      {/* 2. Meta RTC */}
      <Box s={META} name="META">
        <Radio size={32} color={META.hc ?? D.sand} strokeWidth={1.7} />
        <Roll
          size={32}
          steps={[
            [0, 'Meta RTC'],
            [T.iceLite, 'Meta · ICE-lite'],
            [T.api + 2.4, 'Calling API'],
            [T.rep, 'Meta RTC'],
          ]}
        />
      </Box>

      {/* 3. Seu Servidor */}
      <Box s={SRV} name="SRV">
        <Server size={32} color={SRV.hc ?? BLUE} strokeWidth={1.7} />
        <Roll
          size={32}
          steps={[
            [0, 'Seu Servidor'],
            [T.privIp, '10.0.1.14 (NAT)'],
            [T.iceLite + 1.8, 'ICE-controlling'],
            [T.twoOpt, 'Seu Servidor'],
          ]}
        />
      </Box>

      {/* 4. Caixa inferior principal (morph continuo pelo video inteiro) */}
      <Box s={CARD} name="CARD">
        {cardIcon}
        <Roll
          size={30}
          steps={[
            [0, 'SDP Offer (só texto)'],
            [T.accDir, 'accept direto · sem túnel'],
            [T.alo, 'Alô? ... 2 s cortados'],
            [T.t20 - 0.3, '20 s sem mídia · FAILED'],
            [T.pipes, 'Sinalização vs. Mídia'],
            [T.sdpTxt, 'SDP Offer (só texto)'],
            [T.opus, 'Opus 48 kHz vs. 8 kHz'],
            [T.turn, 'TURN · Ponte Relay'],
            [T.twoOpt, 'WebRTC · DTLS-SRTP'],
            [T.conn, '1. Webhook connect + SDP'],
            [T.preAcc, '2. addTrack() -> pre_accept'],
            [T.shut, '3. Túnel ICE + DTLS ok'],
            [T.accOk, '4. accept -> Opus 48 kHz'],
            [T.free, 'Você liga · Grátis ($0)'],
          ]}
        />
      </Box>

      {/* Barra de timeout de 20s logo abaixo da CARD (sem sobrepor nada) */}
      {t20BarO > 0.02 && (
        <div style={{position: 'absolute', left: 950 - 220, top: 840, width: 440, opacity: t20BarO, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
          <div style={{width: 440, height: 10, borderRadius: 4, background: G.g5, overflow: 'hidden', border: `1px solid ${G.g4}`}}>
            <div style={{width: `${t20Pct}%`, height: '100%', background: RED}} />
          </div>
          <span style={{fontFamily: MONO, fontSize: 22, color: RED}}>
            {`Timeout de mídia: ${Math.min(20, Math.round(t20Pct * 0.2))} s / 20 s`}
          </span>
        </div>
      )}

      {/* 5. Caixa inferior direita (STUN -> SIP/TLS -> IA liga / Pago) */}
      {(AUX.o ?? 0) > 0.02 && (
        <Box s={AUX} name="AUX">
          {auxVisible > 0.65 && (
            <div style={{display: 'flex', alignItems: 'center', gap: 18, opacity: Math.min(1, (auxVisible - 0.65) / 0.3)}}>
              {auxIcon}
              <Roll
                size={30}
                steps={[
                  [0, 'STUN · IP público'],
                  [T.twoOpt, 'SIP / TLS · Asterisk'],
                  [T.paid - 0.2, 'IA liga · Permissão / Pago'],
                ]}
              />
            </div>
          )}
        </Box>
      )}

      {/* Titulo principal no topo (Roll continuo, sem fade) */}
      <div style={{position: 'absolute', left: 0, width: W, top: 112, textAlign: 'center', opacity: k(T.callId, 0.4)}}>
        <Roll
          size={50}
          steps={[
            [T.callId, 'Chamada 9841'],
            [T.offer, '1. Webhook sem áudio'],
            [T.alo, '2. Alô cortado'],
            [T.t20 - 0.3, '3. Timeout em 20 s'],
            [T.pipes, 'Dois canos separados'],
            [T.opus, 'Opus 48 kHz em UDP'],
            [T.privIp, 'NAT e Firewall: ICE, STUN e TURN'],
            [T.twoOpt, 'WebRTC vs. SIP sobre TLS'],
            [T.rep, 'Chamada 9841 do jeito certo'],
            [T.free, 'Regras de negócio da Meta'],
            [T.contract, 'O texto negocia o contrato,'],
            [T.beforeAlo, 'e o túnel fecha antes do alô.'],
          ]}
          colorAt={[T.beforeAlo, D.sand]}
        />
      </div>

      {/* Reveal central */}
      <Reveal at={T.api + 0.1} dur={2.3} term="Calling API" def="sinalização em texto, mídia em tempo real" />
    </AbsoluteFill>
  );
};

export const SCENES: Scene[] = [
  {from: 0, to: END, C: Main, cues: [...revealCues(T.api + 0.1)] as Cue[]},
];
export const DUR = END;
export const Stage = makeStage('current.mp3', SCENES);
export const Poster = makePoster('CAMADA 1', 'O Cano do WhatsApp', 'Calling API, WebRTC/Opus, SIP e regras da Meta');
