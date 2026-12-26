export function fullscreenIsActive(isNativeTarget: boolean, isFallback: boolean): boolean {
  return isNativeTarget || isFallback;
}

export function fullscreenButtonLabel(active: boolean, label: string): string {
  return active ? `Minimise ${label}` : `View ${label} fullscreen`;
}
