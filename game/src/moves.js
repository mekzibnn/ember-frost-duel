// Move tables for both fighters. Every attack is data: name, damage,
// reach (px from fighter center), frame data, knockback, hitstop and
// the block height it tests ('high' = standing block only, 'mid' =
// either block, 'low' = crouch block only).

export const MOVES = {
  ember: {
    jab: {
      name: 'Ember Slash', dmg: 5, reach: 108, startup: 4, active: 3,
      recovery: 9, hitstop: 3, knock: 3, meter: 8, height: 'mid',
      kind: 'jab', arc: 1.9,
    },
    jab2: {
      name: 'Ember Slash II', dmg: 5, reach: 112, startup: 4, active: 3,
      recovery: 10, hitstop: 3, knock: 3, meter: 8, height: 'mid',
      kind: 'jab', arc: 2.1,
    },
    heavy: {
      name: 'Crimson Cleave', dmg: 13, reach: 138, startup: 12, active: 4,
      recovery: 18, hitstop: 6, knock: 9, meter: 12, height: 'high',
      kind: 'heavy', arc: 2.6,
    },
    low: {
      name: 'Low Sweep', dmg: 7, reach: 106, startup: 7, active: 4,
      recovery: 12, hitstop: 4, knock: 5, meter: 8, height: 'low',
      kind: 'low', arc: 1.4,
    },
    airJab: {
      name: 'Sky Slash', dmg: 6, reach: 104, startup: 3, active: 5,
      recovery: 8, hitstop: 3, knock: 3, meter: 8, height: 'mid',
      kind: 'air', arc: 1.8,
    },
    airHeavy: {
      name: 'Falling Cleave', dmg: 14, reach: 132, startup: 6, active: 5,
      recovery: 14, hitstop: 6, knock: 10, meter: 12, height: 'high',
      kind: 'air', arc: 2.8,
    },
  },
  frost: {
    jab: {
      name: 'Frost Jab', dmg: 8, reach: 122, startup: 6, active: 3,
      recovery: 11, hitstop: 3, knock: 4, meter: 8, height: 'mid',
      kind: 'jab', arc: 1.7,
    },
    jab2: {
      name: 'Frost Jab II', dmg: 8, reach: 126, startup: 6, active: 3,
      recovery: 12, hitstop: 3, knock: 4, meter: 8, height: 'mid',
      kind: 'jab', arc: 1.9,
    },
    heavy: {
      name: 'Glacier Slam', dmg: 18, reach: 158, startup: 16, active: 5,
      recovery: 22, hitstop: 6, knock: 12, meter: 12, height: 'high',
      kind: 'heavy', arc: 2.4,
    },
    low: {
      name: 'Ice Trip', dmg: 10, reach: 118, startup: 9, active: 4,
      recovery: 14, hitstop: 4, knock: 6, meter: 8, height: 'low',
      kind: 'low', arc: 1.3,
    },
    airJab: {
      name: 'Sky Maul', dmg: 9, reach: 116, startup: 5, active: 5,
      recovery: 10, hitstop: 3, knock: 4, meter: 8, height: 'mid',
      kind: 'air', arc: 1.7,
    },
    airHeavy: {
      name: 'Avalanche Drop', dmg: 20, reach: 150, startup: 9, active: 5,
      recovery: 18, hitstop: 6, knock: 13, meter: 12, height: 'high',
      kind: 'air', arc: 2.6,
    },
  },
};

// Surge projectiles. Ember throws a flaming fireball; Frost sends a
// ground ice wave. Both are blockable (fireball = mid, ice wave = low).
export const SURGE = {
  ember: { name: 'Inferno Orb', dmg: 16, speed: 9.5, radius: 30, height: 'mid' },
  frost: { name: 'Glacier Wave', dmg: 18, speed: 7.5, radius: 34, height: 'low' },
};
