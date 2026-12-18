// Ashfall Court rules engine: pure state transitions, no DOM. The renderer
// and the Duchess both drive the duel through these functions, so what the
// screenshots show is exactly what a player can do.
//
// The duel: two heroes, three lanes each. Play courtiers into lanes with
// Aether, attack enemy courtiers (damage is simultaneous) or strike the hero
// through an open lane. Playing two cards of one suit in a turn chains:
// +1 Aether and the chained card arrives +1/+1. Holding all three lanes in
// one suit grants Court Favor, +2 Power to each.

import { CARD_BY_ID, buildDeck, makeRng } from './cards.js';

export const LANES = 3;
export const HAND_LIMIT = 8;

export const DIFFICULTIES = {
  squire: { label: 'Squire', hero: 'Pell the Squire', hp: 26, deck: 'squire', blurb: 'A nervous page with a borrowed deck.' },
  duchess: { label: 'Duchess', hero: 'The Cinder Duchess', hp: 30, deck: 'duchess', blurb: 'She has burned better courts than yours.' },
  queen: { label: 'Ashen Queen', hero: 'The Ashen Queen', hp: 34, deck: 'queen', blurb: 'The fire itself, wearing a crown.' },
};

let nextUid = 1;

export function makeInstance(defId) {
  const def = CARD_BY_ID[defId];
  return {
    uid: nextUid++,
    defId,
    power: def.power || 0,
    guard: def.guard || 0,
    maxGuard: def.guard || 0,
    sick: !def.keywords?.includes('swift'),
    exhausted: false,
    chained: false,
  };
}

function makeSide(name, hp, deckIds) {
  return {
    name, hp, maxHp: hp, aether: 0, maxAether: 0,
    hand: [], deck: [...deckIds], board: [null, null, null],
    fatigue: 0, played: 0, damageDealt: 0,
  };
}

export function createGame({ seed = 1, difficulty = 'duchess' } = {}) {
  const rng = makeRng(seed);
  const foe = DIFFICULTIES[difficulty] || DIFFICULTIES.duchess;
  const state = {
    seed, difficulty, rng,
    round: 0, turn: 'player', phase: 'mulligan',
    player: makeSide('You', 30, buildDeck(rng, 'player')),
    enemy: makeSide(foe.hero, foe.hp, buildDeck(rng, foe.deck)),
    chainSuit: null, chainCount: 0, bestChain: 0,
    log: [], winner: null, intent: null, lastEvent: null,
  };
  for (let i = 0; i < 5; i += 1) { drawCard(state, 'player'); drawCard(state, 'enemy'); }
  pushLog(state, `The court assembles. ${foe.hero} takes her seat across the ash.`);
  return state;
}

export function pushLog(state, text, kind = 'info') {
  state.log.push({ text, kind });
  if (state.log.length > 40) state.log.shift();
  state.lastEvent = text;
}

export function otherSide(side) { return side === 'player' ? 'enemy' : 'player'; }
/** Chronicle grammar: "You play", but "The Cinder Duchess plays". */
export function verb(side, base) { return side === 'player' ? base : `${base}s`; }
export function defOf(instance) { return CARD_BY_ID[instance.defId]; }
export function boardCards(sideState) { return sideState.board.filter(Boolean); }

export function drawCard(state, side) {
  const me = state[side];
  if (me.deck.length === 0) {
    me.fatigue += 1;
    damageHero(state, side, me.fatigue, 'fatigue');
    pushLog(state, `${me.name} ${verb(side, 'draw')} on an empty deck — fatigue ${me.fatigue}.`, 'bad');
    return null;
  }
  const id = me.deck.pop();
  if (me.hand.length >= HAND_LIMIT) {
    pushLog(state, `${CARD_BY_ID[id].name} burns away — hand full.`, 'bad');
    return null;
  }
  me.hand.push(id);
  return id;
}

export function startTurn(state, side) {
  const me = state[side];
  state.turn = side;
  state.chainSuit = null;
  state.chainCount = 0;
  // The Duchess moves second, so she runs one Aether ahead — first-move
  // advantage is real in a lane game, and she is meant to threaten.
  const secondPlayerBonus = side === 'enemy' && state.difficulty !== 'squire' ? 1 : 0;
  me.maxAether = Math.min(10, 2 + state.round + secondPlayerBonus);
  me.aether = me.maxAether;
  for (const card of boardCards(me)) { card.sick = false; card.exhausted = false; }
  drawCard(state, side);
}

export function beginDuel(state) {
  state.phase = 'play';
  state.round = 1;
  startTurn(state, 'player');
  pushLog(state, 'Round 1 — your move. Chain one suit to gain Aether.', 'good');
}

export function canAfford(state, side, defId) {
  return CARD_BY_ID[defId].cost <= state[side].aether;
}

/** Court Favor: all three lanes held by one suit. Returns the suit or null. */
export function courtFavor(sideState) {
  const cards = boardCards(sideState);
  if (cards.length < LANES) return null;
  const suit = defOf(cards[0]).suit;
  return cards.every((card) => defOf(card).suit === suit) ? suit : null;
}

export function effectivePower(state, side, instance) {
  const favor = courtFavor(state[side]);
  return instance.power + (favor && defOf(instance).suit === favor ? 2 : 0);
}

function applyChain(state, side, def) {
  if (state.chainSuit === def.suit) {
    state.chainCount += 1;
    state.bestChain = Math.max(state.bestChain, state.chainCount);
    state[side].aether += 1;
    pushLog(state, `Court Chain ×${state.chainCount} — ${def.suit} answers ${def.suit}: +1 Aether, +1/+1.`, 'chain');
    return true;
  }
  state.chainSuit = def.suit;
  state.chainCount = 1;
  return false;
}

function arrivalEffect(state, side, instance) {
  const def = defOf(instance);
  const foeSide = otherSide(side);
  const amount = def.onPlayAmount || 0;
  switch (def.onPlay) {
    case 'spark': {
      const targets = boardCards(state[foeSide]).sort((a, b) => a.guard - b.guard);
      if (targets[0]) { damageCard(state, foeSide, targets[0], amount); pushLog(state, `${def.name} sparks ${defOf(targets[0]).name} for ${amount}.`); }
      break;
    }
    case 'mend': healHero(state, side, amount); pushLog(state, `${def.name} mends ${state[side].name} for ${amount}.`, 'good'); break;
    case 'draw': drawCard(state, side); pushLog(state, `${def.name} draws a card.`); break;
    case 'rally':
      for (const ally of boardCards(state[side])) if (ally !== instance) { ally.power += amount; ally.guard += amount; ally.maxGuard += amount; }
      pushLog(state, `${def.name} rallies the court: allies +${amount}/+${amount}.`, 'good');
      break;
    case 'burn': damageHero(state, foeSide, amount, def.name); break;
    case 'aether': state[side].aether += amount; pushLog(state, `${def.name} kindles +${amount} Aether.`, 'chain'); break;
    default: break;
  }
}

/** Play a courtier from hand into a lane. Returns the instance or null. */
export function playCourtier(state, side, handIndex, lane) {
  const me = state[side];
  const defId = me.hand[handIndex];
  if (!defId || me.board[lane]) return null;
  const def = CARD_BY_ID[defId];
  if (def.kind !== 'courtier' || def.cost > me.aether) return null;
  me.hand.splice(handIndex, 1);
  me.aether -= def.cost;
  me.played += 1;
  const instance = makeInstance(defId);
  if (applyChain(state, side, def)) {
    instance.power += 1; instance.guard += 1; instance.maxGuard += 1; instance.chained = true;
  }
  me.board[lane] = instance;
  pushLog(state, `${me.name} ${verb(side, 'play')} ${def.name} (${def.cost}◆ ${instance.power}/${instance.guard}) to lane ${lane + 1}.`);
  arrivalEffect(state, side, instance);
  checkWinner(state);
  return instance;
}

/** Cast an edict from hand. targetUid names an enemy courtier when required. */
export function castEdict(state, side, handIndex, targetUid = null) {
  const me = state[side];
  const foeSide = otherSide(side);
  const defId = me.hand[handIndex];
  if (!defId) return false;
  const def = CARD_BY_ID[defId];
  if (def.kind !== 'edict' || def.cost > me.aether) return false;
  let target = null;
  if (def.target === 'enemyCard') {
    target = boardCards(state[foeSide]).find((card) => card.uid === targetUid) || null;
    if (!target) return false;
  }
  me.hand.splice(handIndex, 1);
  me.aether -= def.cost;
  me.played += 1;
  applyChain(state, side, def);
  pushLog(state, `${me.name} ${verb(side, 'cast')} ${def.name}.`, 'spell');
  switch (def.effect) {
    case 'damage':
      damageCard(state, foeSide, target, def.amount);
      if (def.bonusDraw) drawCard(state, side);
      break;
    case 'sweep':
      for (const card of [...boardCards(state[foeSide])]) damageCard(state, foeSide, card, def.amount);
      break;
    case 'surge':
      drawCard(state, side); drawCard(state, side); healHero(state, side, 3);
      break;
    case 'rallyAll':
      for (const ally of boardCards(me)) { ally.power += def.amount; ally.guard += def.amount; ally.maxGuard += def.amount; }
      break;
    case 'aetherDraw':
      me.aether += def.amount; drawCard(state, side);
      break;
    default: break;
  }
  checkWinner(state);
  return true;
}

export function damageCard(state, side, instance, amount) {
  instance.guard -= amount;
  state.lastHit = { uid: instance.uid, amount };
  if (instance.guard <= 0) {
    const lane = state[side].board.indexOf(instance);
    if (lane >= 0) state[side].board[lane] = null;
    pushLog(state, `${defOf(instance).name} falls to ash.`, 'bad');
    return true; // died
  }
  return false;
}

export function damageHero(state, side, amount, source = '') {
  const me = state[side];
  me.hp -= amount;
  state[otherSide(side)].damageDealt += amount;
  pushLog(state, `${me.name} ${verb(side, 'take')} ${amount} damage${source ? ` from ${source}` : ''} — ${Math.max(0, me.hp)} life left.`, side === 'player' ? 'bad' : 'good');
  checkWinner(state);
}

export function healHero(state, side, amount) {
  const me = state[side];
  me.hp = Math.min(me.maxHp, me.hp + amount);
}

export function readyAttackers(state, side) {
  return boardCards(state[side]).filter((card) => !card.sick && !card.exhausted);
}

/**
 * Legal targets for an attacker: Guards must be answered first; the hero can
 * be struck only through the attacker's own open lane (or by Pierce excess).
 */
export function legalTargets(state, side, attacker) {
  const foeSide = otherSide(side);
  const foes = boardCards(state[foeSide]);
  const guards = foes.filter((card) => defOf(card).keywords?.includes('guard'));
  const lane = state[side].board.indexOf(attacker);
  const laneOpen = !state[foeSide].board[lane];
  return {
    cards: guards.length ? guards : foes,
    hero: guards.length === 0 && laneOpen,
    lane,
  };
}

/** Attack an enemy courtier (targetUid) or the hero (targetUid null). */
export function attack(state, side, attackerUid, targetUid) {
  const foeSide = otherSide(side);
  const attacker = boardCards(state[side]).find((card) => card.uid === attackerUid);
  if (!attacker || attacker.sick || attacker.exhausted || state.winner) return false;
  const legal = legalTargets(state, side, attacker);
  const power = effectivePower(state, side, attacker);
  attacker.exhausted = true;
  if (targetUid === null) {
    if (!legal.hero) { attacker.exhausted = false; return false; }
    pushLog(state, `${defOf(attacker).name} strikes ${state[foeSide].name} for ${power}!`, 'hit');
    damageHero(state, foeSide, power, defOf(attacker).name);
    if (defOf(attacker).keywords?.includes('lifedrain')) healHero(state, side, power);
    return true;
  }
  const target = legal.cards.find((card) => card.uid === targetUid);
  if (!target) { attacker.exhausted = false; return false; }
  const targetPower = effectivePower(state, foeSide, target);
  const excess = power - target.guard;
  pushLog(state, `${defOf(attacker).name} (${power}) clashes with ${defOf(target).name} (${targetPower}).`, 'hit');
  const died = damageCard(state, foeSide, target, power);
  let back = targetPower;
  if (defOf(target).keywords?.includes('thorns')) back += 1;
  damageCard(state, side, attacker, back);
  if (defOf(attacker).keywords?.includes('lifedrain')) healHero(state, side, power);
  if (died && excess > 0 && defOf(attacker).keywords?.includes('pierce')) {
    pushLog(state, `Pierce carries ${excess} through to ${state[foeSide].name}.`, 'hit');
    damageHero(state, foeSide, excess, defOf(attacker).name);
  }
  checkWinner(state);
  return true;
}

export function endTurn(state) {
  if (state.winner) return;
  if (state.turn === 'player') {
    startTurn(state, 'enemy');
    pushLog(state, `${state.enemy.name} rises. Round ${state.round}.`);
  } else {
    state.round += 1;
    startTurn(state, 'player');
    pushLog(state, `Round ${state.round} — your move.`, 'good');
  }
}

export function checkWinner(state) {
  if (state.winner) return state.winner;
  if (state.enemy.hp <= 0) state.winner = 'player';
  else if (state.player.hp <= 0) state.winner = 'enemy';
  if (state.winner) {
    state.phase = 'over';
    pushLog(state, state.winner === 'player' ? 'The Ashen Court is yours.' : 'The court burns. The Duchess keeps her throne.', state.winner === 'player' ? 'good' : 'bad');
  }
  return state.winner;
}

export function scoreOf(state) {
  return state.player.damageDealt * 10 + state.player.played * 5 + state.bestChain * 25
    + Math.max(0, state.player.hp) * 2 + (state.winner === 'player' ? 300 : 0);
}
