// The success sector begins at 12 o'clock and grows clockwise, matching CSS conic-gradient.
export function upgradeWheelAngle(chance) {
  if (!Number.isFinite(chance) || chance < 0 || chance > 75) throw new RangeError('Chance must be between 0 and 75');
  return chance * 3.6;
}

// The disk and sector stay fixed; this is the arrow's clockwise terminal angle.
export function upgradeWheelRotation(chance, success, turns = 5) {
  const sector = upgradeWheelAngle(chance);
  if (success && chance <= 0) throw new RangeError('A zero chance cannot succeed');
  if (!Number.isSafeInteger(turns) || turns < 0) throw new RangeError('Turns must be a non-negative integer');
  const hitAngle = success ? sector / 2 : sector + (360 - sector) / 2;
  return turns * 360 + hitAngle;
}
