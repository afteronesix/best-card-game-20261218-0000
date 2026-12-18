// Ashfall Court boot and interaction: title → mulligan → duel → verdict.
// Mouse and keyboard both drive the same selection model: pick a hand card
// (then a lane or target) or pick a ready courtier (then what it attacks).

import { DUCHESS_LINES, planAttack, planSummons, readIntent } from './ai.js';
import { CARD_BY_ID, SUITS, shuffle } from './cards.js';
import {
  DIFFICULTIES, attack, beginDuel, boardCards, castEdict, createGame, defOf,
  endTurn, legalTargets, playCourtier, scoreOf,
} from './engine.js';
import { emberBurst, floatText, isMuted, setMuted, shakeTable, sfx, startAshfall } from './effects.js';
import { cardElement, renderTable } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
let difficulty = 'duchess';
let state = createGame({ seed: Number(params.get('seed')) || (Date.now() % 100000), difficulty });
let ui = { hint: 'Choose a card from your hand, or click a glowing courtier to attack.' };
let busy = false;
let cursorLane = 0;
let duelGeneration = 0; // bumped on restart so a pending enemy turn dies with its duel

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function refresh() {
  ui.busy = busy;
  renderTable(state, ui);
  $('end-turn').addEventListener('click', onEndTurn);
}

function setHint(text) { ui.hint = text; refresh(); }

function clearSelection() {
  ui.selectedHand = undefined;
  ui.selectedAttacker = undefined;
  ui.targetUids = undefined;
  ui.targetHero = undefined;
  ui.cursorUid = undefined;
  ui.placingLane = false;
  ui.cursorLane = undefined;
}

/* ---------------- title screen ---------------- */

function buildTitle() {
  const fan = $('title-fan');
  fan.replaceChildren();
  for (const id of ['cinder-dragon', 'leviathan-heir', 'elderbriar', 'the-ashen-queen']) {
    fan.appendChild(cardElement(CARD_BY_ID[id]));
  }
  const mottoes = $('suit-mottoes');
  mottoes.replaceChildren();
  for (const suit of Object.values(SUITS)) {
    const span = document.createElement('span');
    span.textContent = `${suit.glyph} ${suit.name} — ${suit.motto}`;
    span.style.color = suit.hue;
    mottoes.appendChild(span);
  }
  const row = $('difficulty-row');
  row.replaceChildren();
  for (const [key, info] of Object.entries(DIFFICULTIES)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `difficulty-btn${key === difficulty ? ' chosen' : ''}`;
    btn.innerHTML = `<strong>${info.hero}</strong><span>${info.hp} life · ${info.blurb}</span>`;
    btn.addEventListener('click', () => { difficulty = key; sfx.select(); buildTitle(); });
    row.appendChild(btn);
  }
}

function showTitle() {
  buildTitle();
  $('title-screen').hidden = false;
  $('mulligan-screen').hidden = true;
  $('end-screen').hidden = true;
}

function startDuel() {
  duelGeneration += 1;
  state = createGame({ seed: Number(params.get('seed')) || Math.floor(Math.random() * 100000), difficulty });
  clearSelection();
  busy = false;
  $('title-screen').hidden = true;
  $('end-screen').hidden = true;
  showMulligan();
  refresh();
}

function showMulligan() {
  const hand = $('mulligan-hand');
  hand.replaceChildren();
  for (const id of state.player.hand) hand.appendChild(cardElement(CARD_BY_ID[id]));
  $('mulligan-line').textContent =
    `${state.enemy.name} (${state.enemy.hp} life) watches you count your cards. Keep this hand, or burn it and draw five fresh?`;
  $('mulligan-screen').hidden = false;
}

function keepHand(redraw) {
  if (redraw) {
    // Burn the hand back into the deck and shuffle, so the five fresh cards
    // really are fresh — not the same five popped off the top again.
    state.player.deck = shuffle([...state.player.deck, ...state.player.hand], state.rng);
    state.player.hand = [];
    for (let i = 0; i < 5; i += 1) state.player.hand.push(state.player.deck.pop());
    sfx.draw();
  }
  $('mulligan-screen').hidden = true;
  beginDuel(state);
  state.intent = readIntent(state);
  ui.hint = 'Your move: click a glowing hand card, then a lane. Chain one suit for +1 ◆.';
  sfx.play();
  refresh();
}

/* ---------------- player actions ---------------- */

function selectHandCard(index) {
  if (busy || state.turn !== 'player' || state.phase !== 'play') return;
  const def = CARD_BY_ID[state.player.hand[index]];
  if (!def) return;
  if (def.cost > state.player.aether) {
    setHint(`${def.name} costs ${def.cost} ◆ — you hold ${state.player.aether}. Chain a suit or wait a round.`);
    return;
  }
  clearSelection();
  ui.selectedHand = index;
  sfx.select();
  if (def.kind === 'courtier') {
    if (boardCards(state.player).length >= 3) { setHint('All three lanes are held. Attack, or cast an edict.'); clearSelection(); refresh(); return; }
    ui.placingLane = true;
    ui.cursorLane = cursorLane;
    setHint(`Place ${def.name} (${def.power}/${def.guard}) — click a glowing lane${state.chainSuit === def.suit ? ' · CHAIN! +1/+1 and +1 ◆' : ''}.`);
  } else if (def.target === 'enemyCard') {
    const targets = boardCards(state.enemy);
    if (!targets.length) { setHint(`${def.name} needs an enemy courtier — her lanes are empty.`); clearSelection(); refresh(); return; }
    ui.targetUids = targets.map((card) => card.uid);
    ui.cursorUid = ui.targetUids[0];
    setHint(`Cast ${def.name} — click the enemy courtier it strikes, or ←/→ + Enter.`);
  } else if (def.effect === 'sweep' && boardCards(state.enemy).length === 0) {
    setHint(`${def.name} would burn empty lanes — hold it until she commits a court.`);
    clearSelection(); refresh(); return;
  } else if (def.effect === 'rallyAll' && boardCards(state.player).length === 0) {
    setHint(`${def.name} needs a court to rally — play a courtier first.`);
    clearSelection(); refresh(); return;
  } else {
    castSelectedEdict(null);
  }
  refresh();
}

function castSelectedEdict(targetUid) {
  const index = ui.selectedHand;
  const def = CARD_BY_ID[state.player.hand[index]];
  const chained = state.chainSuit === def.suit;
  if (castEdict(state, 'player', index, targetUid)) {
    sfx.spell();
    if (chained) sfx.chain();
    shakeTable(def.effect === 'sweep');
    clearSelection();
    afterPlayerAction(`${def.name} is cast. ${state.player.aether} ◆ remains.`);
  }
}

function placeSelected(lane) {
  const index = ui.selectedHand;
  const def = CARD_BY_ID[state.player.hand[index]];
  const chained = state.chainSuit === def.suit;
  const instance = playCourtier(state, 'player', index, lane);
  if (!instance) return;
  ui.justPlayedUid = instance.uid;
  sfx.play();
  if (chained) {
    sfx.chain();
    refresh();
    floatText(document.querySelector(`[data-uid="${instance.uid}"]`), 'CHAIN +1 ◆', 'chain');
    emberBurst(document.querySelector(`[data-uid="${instance.uid}"]`), SUITS[def.suit].hue);
  }
  clearSelection();
  afterPlayerAction(`${def.name} takes lane ${lane + 1}. ${state.player.aether} ◆ remains — attack with a glowing courtier, or end the turn.`);
  ui.justPlayedUid = undefined;
}

function selectAttacker(uid) {
  if (busy || state.turn !== 'player' || state.phase !== 'play') return;
  const attacker = boardCards(state.player).find((card) => card.uid === uid);
  if (!attacker || attacker.sick || attacker.exhausted) return;
  clearSelection();
  ui.selectedAttacker = uid;
  const legal = legalTargets(state, 'player', attacker);
  ui.targetUids = legal.cards.map((card) => card.uid);
  ui.targetHero = legal.hero ? 'enemy' : undefined;
  ui.cursorUid = legal.hero ? 'hero' : ui.targetUids[0];
  sfx.select();
  setHint(legal.hero
    ? `${defOf(attacker).name} can strike her hero through the open lane — or clash with a courtier.`
    : `${defOf(attacker).name} must answer her court first — click a red-ringed target.`);
  refresh();
}

function strikeWithSelected(targetUid) {
  const attackerUid = ui.selectedAttacker;
  const before = state.enemy.hp;
  if (!attack(state, 'player', attackerUid, targetUid)) return;
  sfx.hit();
  if (state.enemy.hp < before) {
    sfx.heroHit();
    shakeTable(true);
    refresh();
    floatText($('hero-enemy'), `-${before - state.enemy.hp}`, 'damage');
    emberBurst($('hero-enemy'), '#ff7a3c', 22);
  }
  clearSelection();
  afterPlayerAction('The clash echoes off the ash. Another courtier, another card, or end the turn.');
}

function afterPlayerAction(hint) {
  if (state.winner) { showEnd(); refresh(); return; }
  state.intent = readIntent(state); // killing her threat changes what she means to do
  ui.hint = hint;
  refresh();
}

async function onEndTurn() {
  if (busy || state.turn !== 'player' || state.phase !== 'play') return;
  const generation = duelGeneration;
  clearSelection();
  busy = true;
  endTurn(state);
  sfx.turn();
  ui.hint = `${state.enemy.name} considers her hand…`;
  refresh();
  await wait(650);
  if (generation !== duelGeneration) return; // restarted mid-turn: this duel is gone
  await enemyTurn(generation);
  if (generation !== duelGeneration) return;
  busy = false;
  if (state.winner) { showEnd(); refresh(); return; }
  state.intent = readIntent(state);
  ui.hint = `Round ${state.round}: ${state.player.aether} ◆ to spend. Her intent is on the midline — answer it.`;
  sfx.turn();
  refresh();
}

/* ---------------- the Duchess plays ---------------- */

async function enemyTurn(generation) {
  // Summons and edicts, one readable step at a time.
  for (const step of planSummons(state)) {
    if (state.winner || generation !== duelGeneration) return;
    const index = state.enemy.hand.indexOf(step.defId);
    if (index < 0) continue;
    if (step.type === 'summon') {
      const instance = playCourtier(state, 'enemy', index, step.lane);
      if (instance) {
        ui.justPlayedUid = instance.uid;
        sfx.play();
        refresh();
        emberBurst(document.querySelector(`[data-uid="${instance.uid}"]`), SUITS[defOf(instance).suit].hue, 10);
        ui.justPlayedUid = undefined;
      }
    } else if (castEdict(state, 'enemy', index, step.targetUid)) {
      sfx.spell();
      shakeTable(step.defId === 'wildfire-edict');
      refresh();
    }
    await wait(620);
  }
  // Attacks, re-planned after each clash.
  for (let guard = 0; guard < 6 && !state.winner && generation === duelGeneration; guard += 1) {
    const plan = planAttack(state);
    if (!plan) break;
    const before = state.player.hp;
    if (!attack(state, 'enemy', plan.attackerUid, plan.targetUid)) break;
    sfx.hit();
    if (state.player.hp < before) {
      sfx.heroHit();
      shakeTable(true);
      refresh();
      floatText($('hero-player'), `-${before - state.player.hp}`, 'damage');
    } else {
      refresh();
    }
    await wait(620);
  }
  if (!state.winner && generation === duelGeneration) endTurn(state);
}

/* ---------------- verdict ---------------- */

function showEnd() {
  const won = state.winner === 'player';
  const box = $('end-box');
  box.className = `end-box ${won ? 'end-win' : 'end-lose'}`;
  const stats = [
    [scoreOf(state), 'Score'],
    [state.round, 'Rounds'],
    [state.player.damageDealt, 'Damage dealt'],
    [state.bestChain ? `×${state.bestChain}` : '—', 'Best chain'],
    [`${Math.max(0, state.player.hp)} ♥`, 'Life left'],
  ];
  box.innerHTML = `
    <div class="end-verdict">${won ? 'VICTORY' : 'DEFEAT'}</div>
    <p class="end-quote">${won ? DUCHESS_LINES.lose : DUCHESS_LINES.win}</p>
    <div class="end-stats">${stats.map(([value, label]) => `<div class="end-stat"><b>${value}</b><span>${label}</span></div>`).join('')}</div>
    <button id="btn-again" class="big-btn" type="button">${won ? 'Defend the throne' : 'Challenge her again'}</button>
    <button id="btn-to-title" class="ghost-btn" type="button">Back to title</button>`;
  $('end-screen').hidden = false;
  if (won) { sfx.win(); emberBurst(box, '#ffc93c', 42); } else sfx.lose();
  $('btn-again').addEventListener('click', startDuel);
  $('btn-to-title').addEventListener('click', () => { $('end-screen').hidden = true; showTitle(); });
}

/* ---------------- input ---------------- */

$('table').addEventListener('click', (event) => {
  if (busy) return;
  const handCard = event.target.closest('[data-hand-index]');
  if (handCard) { selectHandCard(Number(handCard.dataset.handIndex)); return; }
  const lane = event.target.closest('.lane-player.lane-empty');
  if (lane && ui.placingLane) { placeSelected(Number(lane.dataset.lane)); return; }
  const hero = event.target.closest('#hero-enemy');
  if (hero && ui.selectedAttacker && ui.targetHero === 'enemy') { strikeWithSelected(null); return; }
  const boardCard = event.target.closest('[data-uid]');
  if (boardCard) {
    const uid = Number(boardCard.dataset.uid);
    if (ui.selectedAttacker && ui.targetUids?.includes(uid)) { strikeWithSelected(uid); return; }
    if (ui.selectedHand !== undefined && ui.targetUids?.includes(uid)) { castSelectedEdict(uid); return; }
    selectAttacker(uid);
  }
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (!$('help-screen').hidden) {
    if (key === 'h' || key === 'escape' || key === 'enter') $('help-screen').hidden = true;
    return; // nothing leaks through to the table behind the help
  }
  if (key === 'h') { $('help-screen').hidden = false; return; }
  if (key === 'm') { setMuted(!isMuted()); setHint(isMuted() ? 'Sound off.' : 'Sound on.'); return; }
  if (key === 'r' && $('title-screen').hidden) { startDuel(); return; }
  if (!$('title-screen').hidden && (key === 'enter' || key === ' ')) { startDuel(); return; }
  if (!$('mulligan-screen').hidden && key === 'enter') { keepHand(false); return; }
  if (busy || state.phase !== 'play' || state.turn !== 'player') return;
  if (/^[1-8]$/.test(key)) { selectHandCard(Number(key) - 1); return; }
  if (key === 'escape') { clearSelection(); setHint('Selection cleared.'); refresh(); return; }
  if (key === ' ') { event.preventDefault(); onEndTurn(); return; }
  if (key === 'arrowleft' || key === 'arrowright') {
    const step = key === 'arrowright' ? 1 : -1;
    if (ui.placingLane) {
      cursorLane = (cursorLane + step + 3) % 3;
      ui.cursorLane = cursorLane;
      refresh();
    } else if (ui.targetUids?.length || ui.targetHero) {
      // Cycle the keyboard cursor through every legal target, hero included.
      const options = [...(ui.targetUids || []), ...(ui.targetHero ? ['hero'] : [])];
      const at = Math.max(0, options.indexOf(ui.cursorUid));
      ui.cursorUid = options[(at + step + options.length) % options.length];
      refresh();
    }
    return;
  }
  if (key === 'enter') {
    if (ui.placingLane) {
      const lane = state.player.board[cursorLane] ? state.player.board.findIndex((card) => !card) : cursorLane;
      if (lane >= 0) placeSelected(lane);
    } else if (ui.selectedAttacker && ui.cursorUid === 'hero') strikeWithSelected(null);
    else if (ui.selectedAttacker && ui.cursorUid !== undefined) strikeWithSelected(ui.cursorUid);
    else if (ui.selectedHand !== undefined && ui.cursorUid !== undefined) castSelectedEdict(ui.cursorUid);
  }
});

$('btn-start').addEventListener('click', startDuel);
$('btn-keep').addEventListener('click', () => keepHand(false));
$('btn-redraw').addEventListener('click', () => keepHand(true));
$('btn-help').addEventListener('click', () => { $('help-screen').hidden = false; });
$('btn-title-help').addEventListener('click', () => { $('help-screen').hidden = false; });
$('btn-close-help').addEventListener('click', () => { $('help-screen').hidden = true; });
$('btn-mute').addEventListener('click', () => { setMuted(!isMuted()); setHint(isMuted() ? 'Sound off.' : 'Sound on.'); });
$('btn-restart').addEventListener('click', () => { if ($('title-screen').hidden) startDuel(); });

/* ---------------- boot ---------------- */

startAshfall($('ashfall'));
if (shotName) {
  const staged = stageShot(shotName, state);
  ui = { ...ui, ...staged };
  if (staged.screen === 'title') showTitle();
  else {
    $('title-screen').hidden = true;
    if (staged.screen === 'end') showEnd();
  }
  refresh();
} else {
  showTitle();
  refresh();
}
