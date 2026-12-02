// Serverless Local-Network P2P Dominoes over WebRTC DataChannel (2-4 players)
// Uses an ultra-compact SDP codec (~130-200 chars vs ~2000 chars) so QR codes scan instantaneously on mobile cameras.

const SETUP_TO_SHORT = { actpass: 'p', active: 'a', passive: 'v' };
const SHORT_TO_SETUP = { p: 'actpass', a: 'active', v: 'passive' };

function candidateRank(ip, typ) {
  const isV4 = /^\d+\.\d+\.\d+\.\d+$/.test(ip);
  const isMdns = ip.endsWith('.local');
  if (typ === 'h' && isV4) return 0; // Best: direct LAN IPv4
  if (typ === 's' && isV4) return 1; // STUN reflexive IPv4
  if (typ === 'h' && isMdns) return 2; // LAN mDNS host
  if (typ === 'h') return 3; // IPv6 host
  return 4;
}

export function encodeSignal(desc) {
  const sdp = String(desc?.sdp || '');
  const ufrag = sdp.match(/^a=ice-ufrag:([^\r\n]+)/m)?.[1]?.trim() || '';
  const pwd = sdp.match(/^a=ice-pwd:([^\r\n]+)/m)?.[1]?.trim() || '';
  const fpRaw = sdp.match(/^a=fingerprint:sha-256 ([^\r\n]+)/m)?.[1]?.trim() || '';
  const fp = fpRaw.replace(/:/g, '').toLowerCase();
  const mid = sdp.match(/^a=mid:([^\r\n]+)/m)?.[1]?.trim() || '0';
  const setupFull = sdp.match(/^a=setup:([^\r\n]+)/m)?.[1]?.trim() || (desc.type === 'offer' ? 'actpass' : 'active');
  const setup = SETUP_TO_SHORT[setupFull] || (desc.type === 'offer' ? 'p' : 'a');

  if (!ufrag || !pwd || fp.length !== 64) {
    // Fallback to raw base64 only if SDP structure is unexpected
    const payload = JSON.stringify({ t: desc.type, s: sdp });
    return btoa(unescape(encodeURIComponent(payload)));
  }

  // Extract unique UDP ICE candidates (skip TCP and duplicates)
  const candMap = new Map();
  const candRegex = /^a=candidate:\S+\s+1\s+udp\s+\d+\s+(\S+)\s+(\d+)\s+typ\s+(host|srflx)/gim;
  let m;
  while ((m = candRegex.exec(sdp)) !== null) {
    const ip = m[1];
    const port = Number(m[2]);
    const typ = m[3].toLowerCase() === 'srflx' ? 's' : 'h';
    if (!port || ip === '0.0.0.0' || ip === '::') continue;
    const key = `${ip};${port}`;
    if (!candMap.has(key)) {
      candMap.set(key, { ip, port, typ, rank: candidateRank(ip, typ) });
    }
  }

  const bestCands = Array.from(candMap.values())
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 4)
    .map((c) => `${c.ip};${c.port};${c.typ}`)
    .join(',');

  const typeChar = desc.type === 'offer' ? 'o' : 'a';
  return `B2|${typeChar}|${ufrag}|${pwd}|${fp}|${mid}|${setup}|${bestCands}`;
}

export function decodeSignal(raw) {
  const clean = String(raw || '').trim();
  if (!clean) throw new Error('Empty code');

  if (clean.startsWith('B2|')) {
    const parts = clean.split('|');
    if (parts.length < 8) throw new Error('Invalid code');
    const [, typeChar, ufrag, pwd, fpHex, mid, setupShort, candsStr] = parts;
    if ((typeChar !== 'o' && typeChar !== 'a') || !ufrag || !pwd || fpHex.length !== 64) {
      throw new Error('Invalid code');
    }
    const type = typeChar === 'o' ? 'offer' : 'answer';
    const setup = SHORT_TO_SETUP[setupShort] || (type === 'offer' ? 'actpass' : 'active');
    const fpColon = fpHex.toUpperCase().match(/.{1,2}/g).join(':');

    const candLines = (candsStr || '')
      .split(',')
      .filter(Boolean)
      .map((entry, idx) => {
        const [ip, port, typ] = entry.split(';');
        if (!ip || !port) return null;
        const prio = typ === 's' ? 1694498815 - idx : 2122260223 - idx;
        const suffix = typ === 's' ? 'srflx raddr 0.0.0.0 rport 0' : 'host';
        return `a=candidate:${idx + 1} 1 udp ${prio} ${ip} ${port} typ ${suffix}`;
      })
      .filter(Boolean);

    const lines = [
      'v=0',
      'o=- 1 2 IN IP4 127.0.0.1',
      's=-',
      't=0 0',
      `a=group:BUNDLE ${mid || '0'}`,
      'a=extmap-allow-mixed',
      'a=msid-semantic: WMS',
      'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
      'c=IN IP4 0.0.0.0',
      `a=ice-ufrag:${ufrag}`,
      `a=ice-pwd:${pwd}`,
      'a=ice-options:trickle',
      `a=fingerprint:sha-256 ${fpColon}`,
      `a=setup:${setup}`,
      `a=mid:${mid || '0'}`,
      'a=sctp-port:5000',
      'a=max-message-size:262144',
      ...candLines,
      'a=end-of-candidates',
    ];

    return { type, sdp: `${lines.join('\r\n')}\r\n` };
  }

  // Legacy Base64 JSON fallback
  const parsed = JSON.parse(decodeURIComponent(escape(atob(clean))));
  if (!parsed?.t || !parsed?.s) throw new Error('Invalid code');
  return { type: parsed.t, sdp: parsed.s };
}

function waitForIceComplete(pc, maxTimeoutMs = 2600, graceAfterCandidateMs = 750) {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') {
      resolve();
      return;
    }
    let done = false;
    let graceTimer = null;
    const finish = () => {
      if (done) return;
      done = true;
      pc.removeEventListener('icegatheringstatechange', onState);
      pc.removeEventListener('icecandidate', onCand);
      clearTimeout(maxTimer);
      if (graceTimer) clearTimeout(graceTimer);
      resolve();
    };
    const onState = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    const onCand = (ev) => {
      if (!ev.candidate) {
        finish();
        return;
      }
      // Once we get a candidate, start a short grace timer so unreachable STUN
      // servers never stall offline Hotspot/Wi-Fi pairing.
      if (!graceTimer && ev.candidate.candidate && ev.candidate.candidate.includes(' udp ')) {
        graceTimer = setTimeout(finish, graceAfterCandidateMs);
      }
    };
    const maxTimer = setTimeout(finish, maxTimeoutMs);
    pc.addEventListener('icegatheringstatechange', onState);
    pc.addEventListener('icecandidate', onCand);
  });
}

function createRtcPeerConfig() {
  return {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
  };
}

export async function createLocalHostPeer({ onOpen, onMessage, onClose }) {
  const pc = new RTCPeerConnection(createRtcPeerConfig());
  const dc = pc.createDataChannel('domino', { ordered: true });
  let closed = false;
  const emitClose = () => {
    if (closed) return;
    closed = true;
    onClose?.();
  };

  dc.onopen = () => onOpen?.();
  dc.onclose = () => emitClose();
  dc.onmessage = (ev) => {
    try {
      onMessage?.(JSON.parse(ev.data));
    } catch (_) {}
  };

  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
      emitClose();
    }
  };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await waitForIceComplete(pc);

  const offerCode = encodeSignal(pc.localDescription);

  return {
    offerCode,
    async acceptAnswer(answerCode) {
      const desc = decodeSignal(answerCode);
      if (desc.type !== 'answer') {
        throw new Error('wrong_type_answer');
      }
      await pc.setRemoteDescription(new RTCSessionDescription(desc));
    },
    send(obj) {
      if (dc.readyState === 'open') {
        dc.send(JSON.stringify(obj));
      }
    },
    close() {
      closed = true;
      try { dc.close(); } catch (_) {}
      try { pc.close(); } catch (_) {}
    },
  };
}

export async function createLocalJoinPeer(offerCode, { onOpen, onMessage, onClose }) {
  const remoteDesc = decodeSignal(offerCode);
  if (remoteDesc.type !== 'offer') {
    throw new Error('wrong_type_offer');
  }

  const pc = new RTCPeerConnection(createRtcPeerConfig());
  let dc = null;
  let closed = false;
  const emitClose = () => {
    if (closed) return;
    closed = true;
    onClose?.();
  };

  pc.ondatachannel = (ev) => {
    dc = ev.channel;
    dc.onopen = () => onOpen?.();
    dc.onclose = () => emitClose();
    dc.onmessage = (msg) => {
      try {
        onMessage?.(JSON.parse(msg.data));
      } catch (_) {}
    };
  };

  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
      emitClose();
    }
  };

  await pc.setRemoteDescription(new RTCSessionDescription(remoteDesc));
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  await waitForIceComplete(pc);

  const answerCode = encodeSignal(pc.localDescription);

  return {
    answerCode,
    send(obj) {
      if (dc && dc.readyState === 'open') {
        dc.send(JSON.stringify(obj));
      }
    },
    close() {
      closed = true;
      try { if (dc) dc.close(); } catch (_) {}
      try { pc.close(); } catch (_) {}
    },
  };
}

// --- Authoritative Host Game Engine for 2-4 Local P2P Players ---

function createShuffledDeck(excludeDoubleZero = false) {
  const deck = [];
  for (let i = 0; i <= 6; i++) {
    for (let j = i; j <= 6; j++) {
      if (excludeDoubleZero && i === 0 && j === 0) continue;
      deck.push([i, j]);
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function canPlayOn(tile, room) {
  if (!room.board.length) return { left: true, right: true };
  return {
    left: tile[0] === room.leftVal || tile[1] === room.leftVal,
    right: tile[0] === room.rightVal || tile[1] === room.rightVal,
  };
}

function hasMove(hand, room) {
  return hand.some((t) => {
    const c = canPlayOn(t, room);
    return c.left || c.right;
  });
}

function pipSum(hand) {
  return hand.reduce((s, [a, b]) => s + a + b, 0);
}

export function createLocalRoomState(playerIds = ['host', 'guest1'], prevScores = null, options = {}) {
  const scoringMode = options?.scoringMode === 'rounds5' ? 'rounds5' : 'points101';
  const targetScore = scoringMode === 'rounds5' ? 5 : 101;
  const openHand = Boolean(options?.openHand);
  const lastRoundWinner = options?.lastRoundWinner || null;

  const isThree = playerIds.length === 3;
  const deck = createShuffledDeck(isThree);
  const perPlayer = isThree ? 9 : 7;

  const hands = {};
  const scores = {};
  playerIds.forEach((id, idx) => {
    hands[id] = deck.slice(idx * perPlayer, (idx + 1) * perPlayer);
    scores[id] = prevScores?.[id] || 0;
  });
  const pile = deck.slice(playerIds.length * perPlayer);

  let turn = playerIds[0];
  const startedByLastWinner = Boolean(lastRoundWinner && playerIds.includes(lastRoundWinner));
  if (startedByLastWinner) {
    turn = lastRoundWinner;
  } else {
    let bestD = -1;
    for (const id of playerIds) {
      for (const [a, b] of hands[id]) {
        if (a === b && a > bestD) { bestD = a; turn = id; }
      }
    }
    if (bestD === -1) {
      let bestS = -1;
      for (const id of playerIds) {
        for (const [a, b] of hands[id]) {
          if (a + b > bestS) { bestS = a + b; turn = id; }
        }
      }
    }
  }

  return {
    status: 'playing',
    scoringMode,
    targetScore,
    openHand,
    matchOver: false,
    matchWinner: null,
    lastRoundPoints: 0,
    playerIds: [...playerIds],
    hands,
    pile,
    board: [],
    startIdx: 0,
    leftVal: null,
    rightVal: null,
    turn,
    startedByLastWinner,
    lastWinner: lastRoundWinner || null,
    consecutivePasses: 0,
    winner: null,
    endReason: null,
    scores,
    lastReaction: null,
  };
}

function applyLocalRoundWin(next, winnerId, reason) {
  next.status = 'ended';
  next.endReason = reason;
  next.winner = winnerId;
  if (winnerId) {
    next.lastWinner = winnerId;
  }

  if (!winnerId) {
    next.lastRoundPoints = 0;
    return;
  }

  let pts = 1;
  if (next.scoringMode === 'points101') {
    if (reason === 'domino') {
      pts = next.playerIds.reduce((sum, pid) => {
        if (pid === winnerId) return sum;
        return sum + pipSum(next.hands[pid] || []);
      }, 0);
    } else {
      const winnerPips = pipSum(next.hands[winnerId] || []);
      pts = next.playerIds.reduce((sum, pid) => {
        if (pid === winnerId) return sum;
        return sum + Math.max(0, pipSum(next.hands[pid] || []) - winnerPips);
      }, 0);
    }
  }

  next.lastRoundPoints = pts;
  next.scores[winnerId] = (next.scores[winnerId] || 0) + pts;
  const target = next.targetScore || (next.scoringMode === 'rounds5' ? 5 : 101);
  if (next.scores[winnerId] >= target) {
    next.matchOver = true;
    next.matchWinner = winnerId;
  }
}

function nextTurn(room, actor) {
  const idx = room.playerIds.indexOf(actor);
  if (idx === -1) return room.playerIds[0];
  return room.playerIds[(idx + 1) % room.playerIds.length];
}

function labelForLocalId(id) {
  if (id === 'host') return 'Host';
  const num = id.replace('guest', '');
  return `Player ${Number(num) + 1 || 2}`;
}

export function applyLocalAction(room, actor, payload) {
  if (!room) return room;
  const handsCopy = {};
  for (const id of room.playerIds) {
    handsCopy[id] = [...(room.hands[id] || [])];
  }
  const next = {
    ...room,
    hands: handsCopy,
    pile: [...room.pile],
    board: [...room.board],
    scores: { ...room.scores },
  };

  if (payload.action === 'react') {
    next.lastReaction = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: actor,
      name: labelForLocalId(actor),
      emoji: payload.emoji || '👏',
      at: Date.now(),
    };
    return next;
  }

  if (payload.action === 'rematch') {
    if (!payload.resetScores && next.status === 'playing') {
      return room;
    }
    const shouldReset = Boolean(payload.resetScores || next.matchOver);
    return createLocalRoomState(room.playerIds, shouldReset ? null : next.scores, {
      scoringMode: room.scoringMode,
      openHand: room.openHand,
      lastRoundWinner: shouldReset ? null : (room.winner || room.lastWinner || null),
    });
  }

  if (next.status !== 'playing' || next.turn !== actor) return room;

  const hand = next.hands[actor];

  if (payload.action === 'play') {
    const idx = Number(payload.tileIndex);
    if (idx < 0 || idx >= hand.length) return room;
    const tile = hand[idx];
    const fit = canPlayOn(tile, next);
    let side = payload.side;
    if (next.board.length === 0) side = 'left';
    else if (side !== 'left' && side !== 'right') {
      if (fit.left && !fit.right) side = 'left';
      else if (fit.right && !fit.left) side = 'right';
      else return room;
    }
    if (next.board.length > 0 && !fit[side]) return room;

    hand.splice(idx, 1);
    if (next.board.length === 0) {
      next.board.push([tile[0], tile[1]]);
      next.startIdx = 0;
      next.leftVal = tile[0];
      next.rightVal = tile[1];
    } else if (side === 'left') {
      const oriented = tile[1] === next.leftVal ? [tile[0], tile[1]] : [tile[1], tile[0]];
      next.board.unshift(oriented);
      next.startIdx += 1;
      next.leftVal = oriented[0];
    } else {
      const oriented = tile[0] === next.rightVal ? [tile[0], tile[1]] : [tile[1], tile[0]];
      next.board.push(oriented);
      next.rightVal = oriented[1];
    }
    next.consecutivePasses = 0;
    if (hand.length === 0) {
      applyLocalRoundWin(next, actor, 'domino');
    } else {
      next.turn = nextTurn(next, actor);
    }
    return next;
  }

  if (payload.action === 'draw') {
    if (!next.pile.length || hasMove(hand, next)) return room;
    hand.push(next.pile.pop());
    return next;
  }

  if (payload.action === 'pass') {
    if (next.pile.length > 0 || hasMove(hand, next)) return room;
    next.consecutivePasses += 1;
    if (next.consecutivePasses >= next.playerIds.length) {
      let minPips = Infinity;
      let winners = [];
      for (const pid of next.playerIds) {
        const s = pipSum(next.hands[pid] || []);
        if (s < minPips) {
          minPips = s;
          winners = [pid];
        } else if (s === minPips) {
          winners.push(pid);
        }
      }
      applyLocalRoundWin(next, winners.length === 1 ? winners[0] : null, 'blocked');
    } else {
      next.turn = nextTurn(next, actor);
    }
    return next;
  }

  return room;
}

export function sanitizeLocalRoom(room, roleId) {
  if (!room) return null;
  const others = room.playerIds.filter((id) => id !== roleId);
  const oppId = others[0] || roleId;
  const myHand = room.hands[roleId] || [];
  const oppHand = room.hands[oppId] || [];
  const canMove = hasMove(myHand, room);

  const revealHands = Boolean(room.openHand || room.status === 'ended');

  return {
    status: room.status,
    isHost: roleId === 'host',
    scoringMode: room.scoringMode || 'points101',
    targetScore: room.targetScore || 101,
    openHand: Boolean(room.openHand),
    matchOver: Boolean(room.matchOver),
    matchWinnerUserId: room.matchWinner || null,
    matchWinnerName: room.matchWinner ? (room.matchWinner === roleId ? 'You' : labelForLocalId(room.matchWinner)) : '',
    lastRoundPoints: room.lastRoundPoints || 0,
    playerCount: room.playerIds.length,
    players: room.playerIds.map((id) => ({
      id,
      name: id === roleId ? 'You' : labelForLocalId(id),
      score: room.scores[id] || 0,
      tileCount: (room.hands[id] || []).length,
      hand: revealHands || id === roleId ? (room.hands[id] || []) : null,
    })),
    board: room.board,
    startIdx: room.startIdx,
    leftVal: room.leftVal,
    rightVal: room.rightVal,
    pileCount: room.pile.length,
    turnUserId: room.turn,
    turnName: room.turn === roleId ? 'You' : labelForLocalId(room.turn),
    startedByLastWinner: Boolean(room.startedByLastWinner),
    isMyTurn: room.status === 'playing' && room.turn === roleId,
    winnerUserId: room.winner,
    winnerName: room.winner ? (room.winner === roleId ? 'You' : labelForLocalId(room.winner)) : '',
    endReason: room.endReason,
    myId: roleId,
    myName: 'You',
    myScore: room.scores[roleId] || 0,
    myHand,
    opponentName: labelForLocalId(oppId),
    opponentScore: room.scores[oppId] || 0,
    opponentCount: oppHand.length,
    opponentHand: revealHands ? oppHand : null,
    canPass: room.status === 'playing' && room.turn === roleId && room.pile.length === 0 && !canMove,
    canDraw: room.status === 'playing' && room.turn === roleId && room.pile.length > 0 && !canMove,
    lastReaction: room.lastReaction || null,
  };
}
