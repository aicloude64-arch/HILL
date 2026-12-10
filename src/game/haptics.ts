export type HapticPatternKind = 'land' | 'flip' | 'nitro' | 'powerup' | 'shield' | 'crash' | 'spring';

export function triggerHaptic(enabled: boolean, kind: HapticPatternKind): void {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    switch (kind) {
      case 'land':
        navigator.vibrate(14);
        break;
      case 'spring':
        navigator.vibrate([12, 18, 20]);
        break;
      case 'flip':
        navigator.vibrate([18, 22, 24]);
        break;
      case 'nitro':
        navigator.vibrate([25, 16, 32]);
        break;
      case 'powerup':
        navigator.vibrate([14, 14, 18]);
        break;
      case 'shield':
        navigator.vibrate([28, 18, 40]);
        break;
      case 'crash':
        navigator.vibrate([45, 25, 65]);
        break;
    }
  } catch {
    // Ignore restricted browsers without vibration permission
  }
}
