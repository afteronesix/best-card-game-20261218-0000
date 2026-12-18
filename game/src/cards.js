// The Ashfall Court card pool: four suits of the burned palace, told apart by
// colour, shape and temper. Every card is an original courtier, beast or edict
// of the court; decks are built from this pool by buildDeck below.

export const SUITS = {
  ember: { name: 'Ember', glyph: '♨', shape: 'flame', hue: '#ff7a3c', deep: '#7a1e08', motto: 'Burn first, bow never.' },
  tide: { name: 'Tide', glyph: '≈', shape: 'wave', hue: '#39b6ff', deep: '#083a5e', motto: 'The drowned keep every secret.' },
  thorn: { name: 'Thorn', glyph: '❦', shape: 'briar', hue: '#58d977', deep: '#14532a', motto: 'Every garden here has teeth.' },
  gild: { name: 'Gild', glyph: '✦', shape: 'star', hue: '#ffc93c', deep: '#6e4a05', motto: 'Gold remembers who held it.' },
};

export const KEYWORDS = {
  swift: 'Swift — may attack the turn it is played.',
  guard: 'Guard — enemies must attack Guards before your hero.',
  pierce: 'Pierce — excess damage strikes the enemy hero.',
  lifedrain: 'Lifedrain — damage it deals heals your hero.',
  thorns: 'Thorns — attackers take 1 extra damage.',
};

// kind: 'courtier' fights on a lane; 'edict' is a one-shot spell.
// onPlay: spark (hit weakest enemy), mend, draw, rally, burn, aether.
export const CARDS = [
  // ---- Ember: fast, fragile, face damage ----
  { id: 'cinder-sprite', name: 'Cinder Sprite', suit: 'ember', kind: 'courtier', cost: 1, power: 2, guard: 1, keywords: ['swift'], text: 'Swift', art: '✧', flavour: 'It giggles as the curtains catch.' },
  { id: 'ashfall-knight', name: 'Ashfall Knight', suit: 'ember', kind: 'courtier', cost: 3, power: 4, guard: 3, keywords: [], text: '', art: '♞', flavour: 'His oath outlived his kingdom.' },
  { id: 'ember-duelist', name: 'Ember Duelist', suit: 'ember', kind: 'courtier', cost: 2, power: 3, guard: 2, keywords: ['pierce'], text: 'Pierce', art: '⚔', flavour: 'She fences with a lit fuse.' },
  { id: 'pyre-herald', name: 'Pyre Herald', suit: 'ember', kind: 'courtier', cost: 4, power: 4, guard: 4, keywords: [], onPlay: 'spark', onPlayAmount: 2, text: 'Arrival: deal 2 to the weakest enemy.', art: '♜', flavour: 'He announces fires before they start.' },
  { id: 'cinder-dragon', name: 'Cinder Dragon', suit: 'ember', kind: 'courtier', cost: 7, power: 8, guard: 6, keywords: ['pierce'], onPlay: 'burn', onPlayAmount: 3, text: 'Pierce. Arrival: deal 3 to the enemy hero.', art: '♛', flavour: 'The court keeps it fed and far away.' },
  { id: 'ember-bolt', name: 'Ember Bolt', suit: 'ember', kind: 'edict', cost: 2, target: 'enemyCard', effect: 'damage', amount: 4, text: 'Deal 4 damage to an enemy courtier.', art: 'ϟ', flavour: 'A short letter, delivered hot.' },
  { id: 'wildfire-edict', name: 'Wildfire Edict', suit: 'ember', kind: 'edict', cost: 5, target: 'none', effect: 'sweep', amount: 3, text: 'Deal 3 damage to every enemy courtier.', art: '♨', flavour: 'Signed in ash, sealed in smoke.' },

  // ---- Tide: draw, heal, sturdy blockers ----
  { id: 'drowned-bell', name: 'Drowned Bell', suit: 'tide', kind: 'courtier', cost: 2, power: 1, guard: 5, keywords: ['guard'], text: 'Guard', art: '♩', flavour: 'It tolls for ships that never left.' },
  { id: 'tidecaller', name: 'Tidecaller of Vess', suit: 'tide', kind: 'courtier', cost: 3, power: 2, guard: 4, keywords: [], onPlay: 'draw', onPlayAmount: 1, text: 'Arrival: draw a card.', art: '☾', flavour: 'She negotiates with the moon.' },
  { id: 'saltwater-saint', name: 'Saltwater Saint', suit: 'tide', kind: 'courtier', cost: 4, power: 3, guard: 5, keywords: ['lifedrain'], text: 'Lifedrain', art: '✚', flavour: 'Her tears close wounds, sting eyes.' },
  { id: 'undertow-wraith', name: 'Undertow Wraith', suit: 'tide', kind: 'courtier', cost: 5, power: 5, guard: 5, keywords: ['swift'], text: 'Swift', art: '☁', flavour: 'The current wears a face tonight.' },
  { id: 'leviathan-heir', name: 'Leviathan Heir', suit: 'tide', kind: 'courtier', cost: 8, power: 7, guard: 9, keywords: ['guard'], onPlay: 'mend', onPlayAmount: 5, text: 'Guard. Arrival: heal your hero for 5.', art: '♆', flavour: 'Small, for a leviathan. Patient, too.' },
  { id: 'tide-surge', name: 'Tide Surge', suit: 'tide', kind: 'edict', cost: 3, target: 'none', effect: 'surge', amount: 2, text: 'Draw 2 cards and heal your hero for 3.', art: '≈', flavour: 'The sea returns what it borrowed.' },
  { id: 'drown-the-weak', name: 'Drown the Weak', suit: 'tide', kind: 'edict', cost: 4, target: 'enemyCard', effect: 'damage', amount: 6, text: 'Deal 6 damage to an enemy courtier.', art: '♒', flavour: 'The deep is not cruel. It is thorough.' },

  // ---- Thorn: growth, thorns, rally ----
  { id: 'briar-cub', name: 'Briar Cub', suit: 'thorn', kind: 'courtier', cost: 1, power: 1, guard: 3, keywords: ['thorns'], text: 'Thorns', art: '❧', flavour: 'Hug at your own risk.' },
  { id: 'thorn-revenant', name: 'Thorn Revenant', suit: 'thorn', kind: 'courtier', cost: 3, power: 3, guard: 4, keywords: ['thorns'], text: 'Thorns', art: '♟', flavour: 'Buried in the garden. Grew back.' },
  { id: 'garden-warden', name: 'Garden Warden', suit: 'thorn', kind: 'courtier', cost: 4, power: 3, guard: 6, keywords: ['guard', 'thorns'], text: 'Guard · Thorns', art: '♜', flavour: 'Prunes hedges and intruders alike.' },
  { id: 'bloom-herald', name: 'Bloom Herald', suit: 'thorn', kind: 'courtier', cost: 3, power: 2, guard: 3, keywords: [], onPlay: 'rally', onPlayAmount: 1, text: 'Arrival: your other courtiers gain +1/+1.', art: '❀', flavour: 'Spring, arriving with an army.' },
  { id: 'elderbriar', name: 'Elderbriar', suit: 'thorn', kind: 'courtier', cost: 6, power: 6, guard: 8, keywords: ['thorns'], onPlay: 'mend', onPlayAmount: 4, text: 'Thorns. Arrival: heal your hero for 4.', art: '♣', flavour: 'Older than the palace. Angrier, too.' },
  { id: 'snare-of-roots', name: 'Snare of Roots', suit: 'thorn', kind: 'edict', cost: 2, target: 'enemyCard', effect: 'damage', amount: 3, text: 'Deal 3 damage to an enemy courtier and draw a card.', art: '⚘', flavour: 'The floor here is on our side.', bonusDraw: 1 },
  { id: 'overgrowth', name: 'Overgrowth', suit: 'thorn', kind: 'edict', cost: 4, target: 'none', effect: 'rallyAll', amount: 2, text: 'Your courtiers gain +2/+2.', art: '❦', flavour: 'By morning, the throne room was a forest.' },

  // ---- Gild: aether, value, finishers ----
  { id: 'gilded-moth', name: 'Gilded Moth', suit: 'gild', kind: 'courtier', cost: 1, power: 1, guard: 2, keywords: [], onPlay: 'aether', onPlayAmount: 1, text: 'Arrival: gain 1 Aether this turn.', art: '✦', flavour: 'It eats candlelight and secrets.' },
  { id: 'coin-countess', name: 'Coin Countess', suit: 'gild', kind: 'courtier', cost: 3, power: 3, guard: 3, keywords: [], onPlay: 'draw', onPlayAmount: 1, text: 'Arrival: draw a card.', art: '♕', flavour: 'Every coin in court answers to her.' },
  { id: 'vault-golem', name: 'Vault Golem', suit: 'gild', kind: 'courtier', cost: 5, power: 4, guard: 8, keywords: ['guard'], text: 'Guard', art: '♖', flavour: 'The vault door learned to walk.' },
  { id: 'gilded-lancer', name: 'Gilded Lancer', suit: 'gild', kind: 'courtier', cost: 4, power: 5, guard: 3, keywords: ['swift'], text: 'Swift', art: '♞', flavour: 'Paid by the charge, tipped by the kill.' },
  { id: 'the-ashen-queen', name: 'The Ashen Queen', suit: 'gild', kind: 'courtier', cost: 9, power: 9, guard: 9, keywords: ['pierce', 'lifedrain'], text: 'Pierce · Lifedrain', art: '♛', flavour: 'She ruled the fire. Then she ruled the ash.' },
  { id: 'gilded-edict', name: 'Gilded Edict', suit: 'gild', kind: 'edict', cost: 1, target: 'none', effect: 'aetherDraw', amount: 2, text: 'Gain 2 Aether this turn and draw a card.', art: '✧', flavour: 'A signature worth more than the paper.' },
  { id: 'midas-verdict', name: 'Midas Verdict', suit: 'gild', kind: 'edict', cost: 6, target: 'enemyCard', effect: 'damage', amount: 9, text: 'Deal 9 damage to an enemy courtier.', art: '⚖', flavour: 'Guilty. Gilded. Gone.' },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((card) => [card.id, card]));

/** Deterministic RNG so a seed always deals the same duel (screenshots, replays). */
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * A 30-card deck. The player drafts a balanced court (every suit, two copies
 * of the cheap cards); the Duchess leans Ember/Gild and the Ashen Queen swaps
 * in extra finishers, so each difficulty really plays a different deck.
 */
export function buildDeck(rng, flavour = 'player') {
  const ids = [];
  for (const card of CARDS) {
    let copies = card.cost <= 3 ? 2 : 1;
    if (flavour === 'duchess' && (card.suit === 'ember' || card.suit === 'gild')) copies += card.cost <= 4 ? 1 : 0;
    if (flavour === 'queen' && card.cost >= 6) copies += 1;
    if (flavour === 'squire' && card.cost >= 7) copies = 0;
    for (let i = 0; i < copies; i += 1) ids.push(card.id);
  }
  return shuffle(ids, rng).slice(0, 30);
}
