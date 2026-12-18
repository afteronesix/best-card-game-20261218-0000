// Rendering: the whole table is DOM, so card text stays crisp at thumbnail
// size. renderTable redraws heroes, lanes, hands, intent and log from engine
// state; cardElement is shared by the title fan, hands and board.

import { CARD_BY_ID, SUITS } from './cards.js';
import { boardCards, courtFavor, defOf, effectivePower, scoreOf } from './engine.js';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

/** One readable card face. instance (board) overrides power/guard when given. */
export function cardElement(def, instance = null, options = {}) {
  const suit = SUITS[def.suit];
  const card = el('div', `card suit-${def.suit} kind-${def.kind}${options.className ? ` ${options.className}` : ''}`);
  card.style.setProperty('--suit', suit.hue);
  card.style.setProperty('--suit-deep', suit.deep);
  if (instance) card.dataset.uid = String(instance.uid);
  if (options.handIndex !== undefined) card.dataset.handIndex = String(options.handIndex);

  const cost = el('div', 'card-cost', String(def.cost));
  cost.title = `Costs ${def.cost} Aether`;
  card.appendChild(cost);
  card.appendChild(el('div', 'card-suit', suit.glyph));

  const art = el('div', 'card-art');
  art.appendChild(el('span', 'card-art-glyph', def.art));
  art.appendChild(el('span', 'card-art-suit', suit.name.toUpperCase()));
  card.appendChild(art);

  card.appendChild(el('div', 'card-name', def.name));
  const body = el('div', 'card-body');
  if (def.text) body.appendChild(el('div', 'card-text', def.text));
  body.appendChild(el('div', 'card-flavour', def.flavour));
  card.appendChild(body);

  if (def.kind === 'courtier') {
    const power = instance ? (options.effectivePower ?? instance.power) : def.power;
    const guard = instance ? instance.guard : def.guard;
    const stats = el('div', 'card-stats');
    const powerEl = el('span', 'stat stat-power', `⚔ ${power}`);
    if (instance && power > def.power) powerEl.classList.add('stat-up');
    const guardEl = el('span', 'stat stat-guard', `⛨ ${guard}`);
    if (instance && guard < instance.maxGuard) guardEl.classList.add('stat-hurt');
    if (instance && guard > def.guard) guardEl.classList.add('stat-up');
    stats.append(powerEl, guardEl);
    card.appendChild(stats);
  } else {
    card.appendChild(el('div', 'card-edict-tag', '✦ EDICT ✦'));
  }
  if (instance?.chained) card.appendChild(el('div', 'card-chain-badge', 'CHAINED +1/+1'));
  if (instance?.sick && !instance.exhausted) card.appendChild(el('div', 'card-sick', 'summoning…'));
  if (instance?.exhausted) card.classList.add('card-exhausted');
  return card;
}

export function cardBackElement(className = '') {
  const back = el('div', `card card-back ${className}`);
  back.appendChild(el('div', 'card-back-emblem', '♛'));
  back.appendChild(el('div', 'card-back-ring'));
  return back;
}

function heroElement(state, side, ui) {
  const me = state[side];
  const wrap = el('div', `hero hero-${side}`);
  wrap.id = `hero-${side}`;
  if (ui.targetHero === side) wrap.classList.add('hero-targetable');
  const portrait = el('div', 'hero-portrait', side === 'enemy' ? '♛' : '⚔');
  wrap.appendChild(portrait);
  const info = el('div', 'hero-info');
  info.appendChild(el('div', 'hero-name', me.name));
  const hp = el('div', 'hero-hp');
  hp.appendChild(el('span', 'hero-heart', '♥'));
  hp.appendChild(el('span', 'hero-hp-num', String(Math.max(0, me.hp))));
  hp.appendChild(el('span', 'hero-hp-max', `/ ${me.maxHp}`));
  info.appendChild(hp);
  const bar = el('div', 'hero-bar');
  const fill = el('div', 'hero-bar-fill');
  fill.style.width = `${Math.max(0, (me.hp / me.maxHp) * 100)}%`;
  bar.appendChild(fill);
  info.appendChild(bar);
  wrap.appendChild(info);
  const aether = el('div', 'aether');
  aether.title = 'Aether: spend it to play cards; it refills and grows each round.';
  for (let i = 0; i < me.maxAether; i += 1) {
    aether.appendChild(el('span', `aether-gem${i < me.aether ? ' aether-full' : ''}`, '◆'));
  }
  aether.appendChild(el('span', 'aether-num', `${me.aether}/${me.maxAether}`));
  wrap.appendChild(aether);
  return wrap;
}

function laneElement(state, side, lane, ui) {
  const cell = el('div', `lane lane-${side}`);
  cell.dataset.side = side;
  cell.dataset.lane = String(lane);
  const instance = state[side].board[lane];
  if (!instance) {
    cell.classList.add('lane-empty');
    cell.appendChild(el('span', 'lane-mark', ['I', 'II', 'III'][lane]));
    if (side === 'player' && ui.placingLane) cell.classList.add('lane-open');
    if (ui.cursorLane === lane && side === 'player') cell.classList.add('lane-cursor');
    return cell;
  }
  const def = defOf(instance);
  const card = cardElement(def, instance, { effectivePower: effectivePower(state, side, instance) });
  if (ui.selectedAttacker === instance.uid) card.classList.add('card-selected');
  if (ui.targetUids?.includes(instance.uid)) card.classList.add('card-targetable');
  if (ui.cursorUid === instance.uid) card.classList.add('card-cursor');
  if (side === 'player' && state.turn === 'player' && !instance.sick && !instance.exhausted && state.phase === 'play') {
    card.classList.add('card-ready');
  }
  if (ui.justPlayedUid === instance.uid) card.classList.add('card-arriving');
  cell.appendChild(card);
  return cell;
}

function pileElement(label, count, className) {
  const pile = el('div', `pile ${className}`);
  pile.appendChild(cardBackElement('pile-back'));
  pile.appendChild(el('div', 'pile-label', `${label} · ${count}`));
  return pile;
}

/** Redraw the full table from state. ui carries selection/targeting hints. */
export function renderTable(state, ui = {}) {
  const root = document.getElementById('table');
  root.replaceChildren();

  // Enemy row: hero, hand backs, deck.
  const enemyBar = el('div', 'bar bar-enemy');
  enemyBar.appendChild(heroElement(state, 'enemy', ui));
  const enemyHand = el('div', 'enemy-hand');
  state.enemy.hand.forEach((_, i) => {
    const back = cardBackElement('enemy-hand-card');
    back.style.transform = `rotate(${(i - (state.enemy.hand.length - 1) / 2) * 4}deg) translateY(${Math.abs(i - (state.enemy.hand.length - 1) / 2) * 3}px)`;
    enemyHand.appendChild(back);
  });
  enemyHand.appendChild(el('div', 'hand-count', `${state.enemy.hand.length} in hand`));
  enemyBar.appendChild(enemyHand);
  enemyBar.appendChild(pileElement('Her deck', state.enemy.deck.length, 'pile-enemy'));
  root.appendChild(enemyBar);

  // Enemy lanes.
  const enemyLanes = el('div', 'lanes lanes-enemy');
  const enemyFavor = courtFavor(state.enemy);
  if (enemyFavor) enemyLanes.appendChild(el('div', 'favor-banner', `Court Favor — ${SUITS[enemyFavor].name} +2 ⚔`));
  for (let lane = 0; lane < 3; lane += 1) enemyLanes.appendChild(laneElement(state, 'enemy', lane, ui));
  root.appendChild(enemyLanes);

  // Midline: intent, round, chain, score, end turn.
  const mid = el('div', 'midline');
  const intent = el('div', `intent intent-${state.intent?.mood || 'calm'}`);
  intent.appendChild(el('span', 'intent-icon', state.intent?.icon || '☾'));
  const intentText = el('span', 'intent-text');
  intentText.appendChild(el('strong', '', 'Her intent: '));
  intentText.appendChild(document.createTextNode(state.intent?.text || 'She waits.'));
  intent.appendChild(intentText);
  mid.appendChild(intent);
  const centre = el('div', 'mid-centre');
  centre.appendChild(el('div', 'round-badge', `ROUND ${Math.max(1, state.round)}`));
  if (state.chainCount >= 2) centre.appendChild(el('div', 'chain-badge', `COURT CHAIN ×${state.chainCount}`));
  else if (state.chainSuit) centre.appendChild(el('div', 'chain-hint', `Chain ${SUITS[state.chainSuit].name} again for +1 ◆`));
  centre.appendChild(el('div', 'score-badge', `Score ${scoreOf(state)}`));
  mid.appendChild(centre);
  const endBtn = el('button', 'end-turn', state.turn === 'player' && state.phase === 'play' ? 'End Turn ⏎' : 'Her turn…');
  endBtn.id = 'end-turn';
  endBtn.disabled = !(state.turn === 'player' && state.phase === 'play' && !ui.busy);
  mid.appendChild(endBtn);
  root.appendChild(mid);

  // Player lanes.
  const playerLanes = el('div', 'lanes lanes-player');
  const playerFavor = courtFavor(state.player);
  if (playerFavor) playerLanes.appendChild(el('div', 'favor-banner favor-player', `Court Favor — ${SUITS[playerFavor].name} +2 ⚔`));
  for (let lane = 0; lane < 3; lane += 1) playerLanes.appendChild(laneElement(state, 'player', lane, ui));
  root.appendChild(playerLanes);

  // Player row: hero, hand, deck.
  const playerBar = el('div', 'bar bar-player');
  playerBar.appendChild(heroElement(state, 'player', ui));
  const hand = el('div', 'player-hand');
  state.player.hand.forEach((defId, index) => {
    const def = CARD_BY_ID[defId];
    const card = cardElement(def, null, { handIndex: index });
    const offset = index - (state.player.hand.length - 1) / 2;
    card.style.setProperty('--fan', `${offset * 3.2}deg`);
    card.style.setProperty('--lift', `${Math.abs(offset) * 7}px`);
    if (def.cost > state.player.aether || state.turn !== 'player') card.classList.add('card-unaffordable');
    else card.classList.add('card-playable');
    if (ui.selectedHand === index) card.classList.add('card-selected');
    if (state.chainSuit === def.suit && state.turn === 'player') card.classList.add('card-chainable');
    card.appendChild(el('div', 'card-key', String(index + 1)));
    hand.appendChild(card);
  });
  if (state.player.hand.length === 0) hand.appendChild(el('div', 'hand-empty', 'Your hand is empty — end the turn to draw.'));
  playerBar.appendChild(hand);
  playerBar.appendChild(pileElement('Your deck', state.player.deck.length, 'pile-player'));
  root.appendChild(playerBar);

  // Chronicle log.
  const log = document.getElementById('chronicle');
  if (log) {
    log.replaceChildren(el('div', 'chronicle-title', '✦ Chronicle ✦'));
    for (const entry of state.log.slice(-9)) log.appendChild(el('div', `log-line log-${entry.kind}`, entry.text));
    log.scrollTop = log.scrollHeight;
  }
  const hint = document.getElementById('hint-bar');
  if (hint && ui.hint) hint.textContent = ui.hint;
}
