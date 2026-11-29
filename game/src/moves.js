// The move table: every attack both fighters own, with the numbers that
// make the match-up readable — startup, active and recovery frames, reach
// in pixels measured from the fighter's front edge, damage, knockback and
// hit-stop. Air moves and Surge live here too, so the outline shows the
// whole kit at a glance. Low swings hug the ground and must be blocked
// crouching; everything else is blocked standing or crouching.
//
// height: 'mid' is blocked standing or crouching; 'low' only crouching.
// kind: 'strike' is a melee swing, 'surge' spawns a projectile.

export const SURGE_PROJECTILE = {
  ember: { kind: 'fireball', speed: 760, width: 92, height: 64, yOff: -215 },
  frost: { kind: 'icewave', speed: 540, width: 110, height: 88, yOff: -60 },
};

export const MOVES = {
  ember: {
    jab: {
      id: 'jab', label: 'Ember Jab', kind: 'strike', height: 'mid',
      damage: 5, reach: 135, startup: 4, active: 3, recovery: 8,
      knock: 95, hitstop: 3, meterGain: 8,
    },
    heavy: {
      id: 'heavy', label: 'Dawn Cleave', kind: 'strike', height: 'mid',
      damage: 13, reach: 200, startup: 14, active: 4, recovery: 18,
      knock: 290, hitstop: 6, meterGain: 20,
    },
    low: {
      id: 'low', label: 'Low Sweep', kind: 'strike', height: 'low',
      damage: 8, reach: 155, startup: 7, active: 3, recovery: 12,
      knock: 170, hitstop: 4, meterGain: 12,
    },
    airJab: {
      id: 'airJab', label: 'Sky Jab', kind: 'strike', height: 'mid', air: true,
      damage: 6, reach: 135, startup: 3, active: 6, recovery: 6,
      knock: 85, hitstop: 3, meterGain: 8,
    },
    airHeavy: {
      id: 'airHeavy', label: 'Falling Cleave', kind: 'strike', height: 'mid', air: true,
      damage: 14, reach: 185, startup: 8, active: 8, recovery: 10,
      knock: 330, hitstop: 6, meterGain: 18,
    },
    surge: {
      id: 'surge', label: 'Fireball Surge', kind: 'surge', height: 'mid',
      damage: 16, reach: 0, startup: 12, active: 1, recovery: 20,
      knock: 220, hitstop: 5, meterGain: 0,
    },
  },
  frost: {
    jab: {
      id: 'jab', label: 'Frost Jab', kind: 'strike', height: 'mid',
      damage: 7, reach: 150, startup: 6, active: 3, recovery: 10,
      knock: 115, hitstop: 3, meterGain: 9,
    },
    heavy: {
      id: 'heavy', label: 'Glacier Slam', kind: 'strike', height: 'mid',
      damage: 16, reach: 225, startup: 18, active: 4, recovery: 22,
      knock: 350, hitstop: 6, meterGain: 22,
    },
    low: {
      id: 'low', label: 'Ice Trip', kind: 'strike', height: 'low',
      damage: 10, reach: 165, startup: 9, active: 3, recovery: 14,
      knock: 190, hitstop: 4, meterGain: 13,
    },
    airJab: {
      id: 'airJab', label: 'Sky Maul', kind: 'strike', height: 'mid', air: true,
      damage: 8, reach: 150, startup: 4, active: 6, recovery: 6,
      knock: 105, hitstop: 3, meterGain: 9,
    },
    airHeavy: {
      id: 'airHeavy', label: 'Avalanche Drop', kind: 'strike', height: 'mid', air: true,
      damage: 17, reach: 200, startup: 10, active: 8, recovery: 10,
      knock: 380, hitstop: 6, meterGain: 20,
    },
    surge: {
      id: 'surge', label: 'Ice Wave Surge', kind: 'surge', height: 'mid',
      damage: 18, reach: 0, startup: 16, active: 1, recovery: 24,
      knock: 260, hitstop: 5, meterGain: 0,
    },
  },
};

/** Look a move up by fighter id and move id. */
export function moveOf(fighterId, moveId) {
  return MOVES[fighterId][moveId];
}
