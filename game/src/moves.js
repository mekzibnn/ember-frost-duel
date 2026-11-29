// Move tables: one entry per attack, per fighter. Every number a judge can
// feel — startup, active, recovery, reach, damage, knockback, hit-stop —
// lives here and nowhere else, so the two fighters really do play
// differently: Ember chains quick light hits, Frost swings slow and far.
//
// Times are in frames at 60 fps. Reach is pixels from the attacker's front
// edge. Height is 'mid' (blocked standing) or 'low' (blocked crouching only).

export const MOVES = {
  ember: {
    jab: {
      key: 'jab',
      name: 'Ember Jab',
      damage: 5,
      reach: 82,
      startup: 4,
      active: 3,
      recovery: 7,
      knockback: 2.5,
      hitstop: 3,
      height: 'mid',
      sfx: 'jab',
      chainInto: 'jab',
      meterOnHit: 12,
    },
    heavy: {
      key: 'heavy',
      name: 'Dawn Slash',
      damage: 12,
      reach: 122,
      startup: 14,
      active: 4,
      recovery: 18,
      knockback: 8,
      hitstop: 5,
      height: 'mid',
      sfx: 'heavy',
      chainInto: null,
      meterOnHit: 16,
    },
    low: {
      key: 'low',
      name: 'Ember Sweep',
      damage: 8,
      reach: 96,
      startup: 8,
      active: 3,
      recovery: 12,
      knockback: 5,
      hitstop: 3,
      height: 'low',
      sfx: 'jab',
      chainInto: null,
      meterOnHit: 12,
    },
    surge: {
      key: 'surge',
      name: 'Fireball',
      damage: 14,
      reach: 0,
      startup: 10,
      active: 2,
      recovery: 16,
      knockback: 6,
      hitstop: 4,
      height: 'mid',
      sfx: 'surgeFire',
      chainInto: null,
      meterOnHit: 0,
      projectile: 'fireball',
    },
  },
  frost: {
    jab: {
      key: 'jab',
      name: 'Frost Jab',
      damage: 7,
      reach: 96,
      startup: 6,
      active: 3,
      recovery: 9,
      knockback: 3,
      hitstop: 3,
      height: 'mid',
      sfx: 'jab',
      chainInto: 'jab',
      meterOnHit: 12,
    },
    heavy: {
      key: 'heavy',
      name: 'Glacier Slam',
      damage: 18,
      reach: 148,
      startup: 18,
      active: 4,
      recovery: 22,
      knockback: 11,
      hitstop: 5,
      height: 'mid',
      sfx: 'heavy',
      chainInto: null,
      meterOnHit: 16,
    },
    low: {
      key: 'low',
      name: 'Frost Stomp',
      damage: 11,
      reach: 112,
      startup: 10,
      active: 3,
      recovery: 14,
      knockback: 6,
      hitstop: 3,
      height: 'low',
      sfx: 'jab',
      chainInto: null,
      meterOnHit: 12,
    },
    surge: {
      key: 'surge',
      name: 'Ice Wave',
      damage: 20,
      reach: 0,
      startup: 26,
      active: 2,
      recovery: 20,
      knockback: 9,
      hitstop: 5,
      height: 'low',
      sfx: 'surgeIce',
      chainInto: null,
      meterOnHit: 0,
      projectile: 'icewave',
    },
  },
};

// The two Surge projectiles: speed in px/frame, size, and how long they
// live if they never hit anything.
export const PROJECTILES = {
  fireball: {
    speed: 9,
    radius: 20,
    life: 110,
    yOffset: 0.62, // fraction of the thrower's height above the ground
  },
  icewave: {
    speed: 6.5,
    radius: 26,
    life: 150,
    yOffset: 0.12,
  },
};

// How many frames of block-stun a blocked hit causes, by the move's weight.
export function blockstunFor(move) {
  return move.key === 'heavy' ? 14 : move.key === 'surge' ? 16 : 9;
}

// How many frames the attacker is frozen in hit-stop handled by world;
// heavy hits also shake the screen, handled in render from move.hitstop.
export function isHeavy(move) {
  return move.key === 'heavy' || move.key === 'surge';
}
