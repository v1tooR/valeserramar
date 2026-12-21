export const splashTiming = {
  assetLimit: 650,
  minimum: 1200,
  maximum: 2500,
  logo: 500,
  logoBlend: 160,
  sunDelay: 180,
  sunDuration: 320,
  titleDelay: 300,
  sloganDelay: 420,
  textDuration: 500,
  landscapeDelay: 400,
  landscapeDuration: 800,
  mountainsDelay: 400,
  mountainsDuration: 580,
  hillsDelay: 430,
  hillsDuration: 700,
  seaDelay: 470,
  seaDuration: 730,
  idleDelay: 800,
  waveDuration: 960,
  glowDuration: 230,
  exit: 350,
  reducedExit: 300,
} as const;

export function splashDeadline(preparationMs: number, reduced: boolean) {
  const exit = reduced ? splashTiming.reducedExit : splashTiming.exit;
  return Math.max(0, splashTiming.maximum - preparationMs - exit);
}

export function canExitSplash(
  ms: number,
  deadline: number,
  ready: boolean,
  reduced: boolean,
) {
  "worklet";
  return (
    deadline >= 0 &&
    (ms >= deadline || (ready && (reduced || ms >= splashTiming.minimum)))
  );
}
