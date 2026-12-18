// The Cinder Duchess's brain. She plans a whole turn as a list of readable
// actions (the UI plays them back one by one), and telegraphs her intent at
// the start of the player's turn so her choices can be read and countered:
// guard the lane she means to strike, kill the courtier she means to rally,
// or race her before the edict she is holding lands.

import { CARD_BY_ID } from './cards.js';
import {
  boardCards, canAfford, defOf, effectivePower, legalTargets, readyAttackers,
} from './engine.js';

function cardValue(def) {
  if (def.kind === 'edict') return def.cost * 1.6 + (def.amount || 0);
  let value = def.power * 1.2 + def.guard;
  if (def.keywords?.includes('swift')) value += 1.5;
  if (def.keywords?.includes('guard')) value += 1.5;
  if (def.keywords?.includes('pierce')) value += 1;
  if (def.onPlay) value += 2;
  return value;
}

/** What the Duchess is about to do, in words the player can act on. */
export function readIntent(state) {
  const enemy = state.enemy;
  const player = state.player;
  const ready = readyAttackers(state, 'enemy');
  const faceDamage = ready.reduce((sum, card) => {
    const legal = legalTargets(state, 'enemy', card);
    return sum + (legal.hero ? effectivePower(state, 'enemy', card) : 0);
  }, 0);
  if (faceDamage >= player.hp && faceDamage > 0) {
    return { icon: '☠', text: `Lethal next turn — ${faceDamage} damage is coming through open lanes. Block or heal!`, mood: 'lethal' };
  }
  const heldEdict = enemy.hand.map((id) => CARD_BY_ID[id]).find((def) => def.kind === 'edict' && def.cost <= enemy.maxAether + 1);
  const bigThreat = boardCards(player).sort((a, b) => effectivePower(state, 'player', b) - effectivePower(state, 'player', a))[0];
  if (heldEdict && bigThreat && heldEdict.target === 'enemyCard') {
    return { icon: 'ϟ', text: `She fingers an edict — ${defOf(bigThreat).name} is marked. Trade it away or protect it.`, mood: 'edict' };
  }
  if (faceDamage >= 6) {
    return { icon: '⚔', text: `${faceDamage} damage threatens your hero through open lanes. Fill a lane or find a Guard.`, mood: 'attack' };
  }
  const affordable = enemy.hand.map((id) => CARD_BY_ID[id]).filter((def) => def.cost <= enemy.maxAether + 1);
  const biggest = affordable.sort((a, b) => cardValue(b) - cardValue(a))[0];
  if (biggest && biggest.cost >= 5) {
    return { icon: '♛', text: `Something heavy stirs in her hand — a ${biggest.cost}◆ ${biggest.suit} card is coming.`, mood: 'summon' };
  }
  if (boardCards(enemy).length === 0) {
    return { icon: '♨', text: 'Her lanes stand empty. Press the attack before she rebuilds.', mood: 'open' };
  }
  return { icon: '☾', text: 'She watches, patient as ash. Develop your court and chain a suit.', mood: 'calm' };
}

/**
 * Plan the enemy turn against the live state. The planner only *chooses*;
 * main.js executes each step through the engine with a pause, re-planning
 * attacks after summons so Swift courtiers join in.
 */
export function planSummons(state) {
  const enemy = state.enemy;
  const steps = [];
  const hand = enemy.hand.map((id, index) => ({ id, index, def: CARD_BY_ID[id] }));
  let aether = enemy.aether;
  // Edicts first when they kill something that matters.
  for (const entry of hand) {
    if (entry.def.kind !== 'edict' || entry.def.cost > aether) continue;
    if (entry.def.target === 'enemyCard') {
      const killable = boardCards(state.player)
        .filter((card) => card.guard <= entry.def.amount)
        .sort((a, b) => effectivePower(state, 'player', b) - effectivePower(state, 'player', a))[0];
      const worthIt = killable && (effectivePower(state, 'player', killable) >= 4 || state.difficulty === 'queen');
      if (worthIt) { steps.push({ type: 'edict', defId: entry.id, targetUid: killable.uid }); aether -= entry.def.cost; }
    } else if (entry.def.effect === 'sweep' && boardCards(state.player).length >= 2) {
      steps.push({ type: 'edict', defId: entry.id, targetUid: null }); aether -= entry.def.cost;
    } else if (entry.def.effect === 'rallyAll' && boardCards(enemy).length >= 2) {
      steps.push({ type: 'edict', defId: entry.id, targetUid: null }); aether -= entry.def.cost;
    } else if (entry.def.effect === 'surge' && enemy.hand.length <= 3) {
      steps.push({ type: 'edict', defId: entry.id, targetUid: null }); aether -= entry.def.cost;
    } else if (entry.def.effect === 'aetherDraw') {
      steps.push({ type: 'edict', defId: entry.id, targetUid: null }); aether -= entry.def.cost;
    }
  }
  // Then courtiers, best value first, preferring a suit chain and open lanes
  // opposite the player's weakest lane.
  const courtiers = hand
    .filter((entry) => entry.def.kind === 'courtier')
    .sort((a, b) => (aether >= 7
      ? cardValue(b.def) - cardValue(a.def)
      : cardValue(b.def) / Math.max(1, b.def.cost) - cardValue(a.def) / Math.max(1, a.def.cost)));
  let chainSuit = state.chainSuit;
  const lanesTaken = new Set(boardCards(enemy).map((card) => enemy.board.indexOf(card)));
  for (const entry of courtiers) {
    if (lanesTaken.size >= 3) break;
    const chained = chainSuit === entry.def.suit;
    if (entry.def.cost > aether) continue;
    if (state.difficulty === 'squire' && entry.def.cost >= 6 && state.round < 6) continue;
    const openLanes = [0, 1, 2].filter((lane) => !lanesTaken.has(lane));
    // Block the lane whose attacker threatens her hero most; only hunt an
    // open lane for face damage when nothing big is coming through.
    const threat = (lane) => {
      const card = state.player.board[lane];
      return card && !card.sick ? effectivePower(state, 'player', card) : 0;
    };
    const lane = openLanes.sort((a, b) => threat(b) - threat(a))[0];
    steps.push({ type: 'summon', defId: entry.id, lane });
    lanesTaken.add(lane);
    aether -= entry.def.cost;
    if (chained) aether += 1;
    chainSuit = entry.def.suit;
    if (entry.def.onPlay === 'aether') aether += entry.def.onPlayAmount || 0;
  }
  return steps;
}

/** Choose one attack at a time so the board state stays truthful. */
export function planAttack(state) {
  const ready = readyAttackers(state, 'enemy')
    .sort((a, b) => effectivePower(state, 'enemy', b) - effectivePower(state, 'enemy', a));
  for (const attacker of ready) {
    const legal = legalTargets(state, 'enemy', attacker);
    const power = effectivePower(state, 'enemy', attacker);
    if (legal.hero && power >= state.player.hp) return { attackerUid: attacker.uid, targetUid: null };
    // Favourable trade: kill a bigger courtier and survive, or trade up.
    const trades = legal.cards
      .map((target) => ({
        target,
        kills: power >= target.guard,
        survives: effectivePower(state, 'player', target) < attacker.guard,
        value: effectivePower(state, 'player', target) + target.guard,
      }))
      .filter((trade) => trade.kills && (trade.survives || trade.value >= power + attacker.guard))
      .sort((a, b) => b.value - a.value);
    if (trades[0]) return { attackerUid: attacker.uid, targetUid: trades[0].target.uid };
    if (legal.hero && (state.difficulty !== 'squire' || power >= 3)) {
      return { attackerUid: attacker.uid, targetUid: null };
    }
    if (legal.cards.length && !legal.hero) {
      const weakest = [...legal.cards].sort((a, b) => a.guard - b.guard)[0];
      if (power >= weakest.guard || state.difficulty !== 'squire') {
        return { attackerUid: attacker.uid, targetUid: weakest.uid };
      }
    }
    if (legal.hero) return { attackerUid: attacker.uid, targetUid: null };
  }
  return null;
}

export const DUCHESS_LINES = {
  start: ['“Sit. The ash is still warm.”', '“Another courtier for the pyre.”', '“I have burned better hands than yours.”'],
  hurt: ['“You singe the hem of my gown. Noted.”', '“Bold. The fire approves.”'],
  winning: ['“Kneel, and I shall make it quick.”', '“Your court is mostly smoke now.”'],
  losing: ['“Impossible. The ash obeys me.”', '“You fight like the old queen…”'],
  win: '“Ashes to ashes. Court adjourned.”',
  lose: '“Take the throne, then. It is heavier than it looks.”',
};
