// Geometry constants for the pressurized module interior.
// All in scene units. Module is oriented along Z (long axis).

export const HULL_R = 1.6
export const HULL_LEN = 6

export const RACK_W = 0.35
export const RACK_H = 1.6
export const RACK_D = 0.4
export const SERVERS_PER_RACK = 8

// Layout: 2 rows × 6 racks, facing inward across a central aisle.
export const RACK_ROWS = 2
export const RACK_COLS = 6
export const RACK_ASSEMBLED_X = 0.55 // ± from center
export const RACK_EXPLODED_X = 2.7
export const RACK_Z_SPACING = 0.7
export const RACK_Z_START = -((RACK_COLS - 1) / 2) * RACK_Z_SPACING

// Cold plates sit behind each rack (outside the row).
export const COLDPLATE_T = 0.04
export const COLDPLATE_ASSEMBLED_X = RACK_ASSEMBLED_X + RACK_W / 2 + COLDPLATE_T
export const COLDPLATE_EXPLODED_X = RACK_EXPLODED_X + RACK_W / 2 + 0.2

// Floor supply manifold + ceiling return manifold along Z.
export const MANIFOLD_R = 0.05
export const MANIFOLD_ASSEMBLED_Y = HULL_R - 0.35
export const MANIFOLD_EXPLODED_Y = HULL_R + 1.4

// Pump at -Z end, chiller at +Z end, PDU offset from pump.
export const PUMP_ASSEMBLED_Z = -HULL_LEN / 2 + 0.4
export const PUMP_EXPLODED_Z = -HULL_LEN / 2 - 1.6
export const PUMP_HALF_DEPTH = 0.18 // pump body half-depth along Z
export const CHILLER_ASSEMBLED_Z = HULL_LEN / 2 - 0.4
export const CHILLER_EXPLODED_Z = HULL_LEN / 2 + 1.6
export const CHILLER_HALF_DEPTH = 0.3 // chiller box half-depth along Z
export const CHILLER_HALF_HEIGHT = 0.35 // chiller box half-height along Y
// Manifolds run between the pump's outer -Z face and the chiller's inner -Z
// face. Endpoints align with the bodies they connect to in assembled state,
// so loop connectors only need to grow during the explode animation.
export const MANIFOLD_START_Z = PUMP_ASSEMBLED_Z - PUMP_HALF_DEPTH
export const MANIFOLD_END_Z = CHILLER_ASSEMBLED_Z - CHILLER_HALF_DEPTH
export const PDU_ASSEMBLED = { x: 0.9, y: -HULL_R + 0.35, z: -HULL_LEN / 2 + 0.4 }
export const PDU_EXPLODED = { x: 2.4, y: -2.6, z: -HULL_LEN / 2 - 1.6 }

// Branch pipes: each rack has a cold L (floor → plate inlet at bottom) and a
// hot L (plate outlet at top → ceiling). The L is built as a horizontal leg
// from the manifold center out to the cold plate's X, plus a vertical leg
// from the manifold Y to the plate's top/bottom edge.
export const BRANCH_R = 0.022
// Distance from rack column center to the plate-side end of the branch's
// vertical leg. The vertical leg sits flush with the outboard face of the
// cold plate.
// We don't precompute the X of the plate here — the branch reads it live
// from the lerped explode progress so it tracks rack motion.

// IT + power equipment ------------------------------------------------------

// Top-of-rack switch — thin horizontal box capping each rack.
export const TOR_W = RACK_W * 1.02
export const TOR_H = 0.06
export const TOR_D = RACK_D * 1.02
// Vertical offset above the rack top edge (assembled vs exploded).
export const TOR_Y_OFFSET_ASSEMBLED = RACK_H / 2 + TOR_H / 2 + 0.005
export const TOR_Y_OFFSET_EXPLODED = RACK_H / 2 + TOR_H / 2 + 0.45

// Battery pack — long flat module on the floor, centered under the supply
// manifold. Splits into a single continuous block; exploded view drops it
// further toward -Y for a "removed" feel.
export const BATTERY_W = 0.7   // along X
export const BATTERY_H = 0.18  // along Y
export const BATTERY_LEN = 3.6 // along Z
export const BATTERY_ASSEMBLED_Y = -HULL_R + 0.18
export const BATTERY_EXPLODED_Y = -HULL_R - 0.9

// Downlink modem mini-rack — small rack between the +Z-most rack column and
// the chiller. Sits on the starboard side (+X) of the aisle.
export const DOWNLINK_W = 0.28
export const DOWNLINK_H = 0.95
export const DOWNLINK_D = 0.32
export const DOWNLINK_ASSEMBLED = { x: 0.6, y: -0.2, z: HULL_LEN / 2 - 1.05 }
export const DOWNLINK_EXPLODED = { x: 2.3, y: -0.2, z: HULL_LEN / 2 - 1.05 }
