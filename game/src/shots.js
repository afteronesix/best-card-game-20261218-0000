// Screenshot scenes behind ?shot=title|table|win|loss. Each scene is a real
// duel state built through the engine's own pieces (instances, chains,
// intent, log), so the frame is what the game itself renders mid-duel.

import { readIntent } from './ai.js';
import { beginDuel, makeInstance, pushLog } from './engine.js';

function place(state, side, lane, defId, tweak = {}) {
  const instance = makeInstance(defId);
  Object.assign(instance, { sick: false, exhausted: false }, tweak);
  state[side].board[lane] = instance;
  return instance;
}

function richMidDuel(state) {
  beginDuel(state);
  state.round = 6;
  state.player.hp = 21;
  state.enemy.hp = 17;
  state.player.maxAether = 8;
  state.player.aether = 4;
  state.enemy.maxAether = 8;
  state.enemy.aether = 0;
  state.player.deck = state.player.deck.slice(0, 14);
  state.enemy.deck = state.enemy.deck.slice(0, 13);

  const knight = place(state, 'player', 0, 'ashfall-knight', { guard: 2 });
  place(state, 'player', 1, 'ember-duelist', { power: 4, guard: 3, maxGuard: 3, chained: true });
  place(state, 'enemy', 0, 'pyre-herald');
  const bell = place(state, 'enemy', 1, 'drowned-bell', { guard: 3 });
  place(state, 'enemy', 2, 'gilded-lancer');

  state.player.hand = ['cinder-sprite', 'cinder-dragon', 'tide-surge', 'ember-bolt', 'thorn-revenant', 'gilded-moth'];
  state.enemy.hand = ['wildfire-edict', 'vault-golem', 'coin-countess', 'briar-cub', 'ember-bolt'];
  state.chainSuit = 'ember';
  state.chainCount = 2;
  state.bestChain = 2;
  state.player.played = 9;
  state.enemy.played = 10;
  state.player.damageDealt = 13;
  state.enemy.damageDealt = 9;

  state.log = [];
  pushLog(state, 'Round 5 — your move.', 'good');
  pushLog(state, 'You plays Ashfall Knight (3◆ 4/3) to lane 1.');
  pushLog(state, 'The Cinder Duchess casts Ember Bolt.', 'spell');
  pushLog(state, 'Pyre Herald clashes with Ashfall Knight — both survive, scarred.', 'hit');
  pushLog(state, 'Drowned Bell (Guard) blocks lane 2. Her hero is safe behind it.');
  pushLog(state, 'The Cinder Duchess plays Gilded Lancer (4◆ 5/3) to lane 3.');
  pushLog(state, 'Gilded Lancer strikes You for 5! You takes 5 damage — 21 life left.', 'bad');
  pushLog(state, 'You plays Ember Duelist (2◆ 4/3) to lane 2.');
  pushLog(state, 'Court Chain ×2 — ember answers ember: +1 Aether, +1/+1.', 'chain');
  pushLog(state, 'Round 6 — your move.', 'good');
  state.intent = readIntent(state);
  return { knight, bell };
}

/** Stage a named scene; returns the ui hints renderTable should show. */
export function stageShot(name, state) {
  if (name === 'title') return { screen: 'title' };
  const { knight, bell } = richMidDuel(state);
  if (name === 'win' || name === 'loss') {
    state.winner = name === 'win' ? 'player' : 'enemy';
    state.phase = 'over';
    if (name === 'win') {
      state.enemy.hp = 0;
      state.player.damageDealt = 30;
      pushLog(state, 'Cinder Dragon strikes The Cinder Duchess for 8!', 'hit');
      pushLog(state, 'The Ashen Court is yours.', 'good');
    } else {
      state.player.hp = 0;
      pushLog(state, 'The Ashen Queen strikes You for 9!', 'bad');
      pushLog(state, 'The court burns. The Duchess keeps her throne.', 'bad');
    }
    return { screen: 'end' };
  }
  return {
    screen: 'table',
    selectedAttacker: knight.uid,
    targetUids: [bell.uid],
    hint: 'Ashfall Knight is ready — the Drowned Bell (Guard) must be answered first, or chain Cinder Sprite into lane III for +1 ◆.',
  };
}
