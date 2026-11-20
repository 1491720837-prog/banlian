export function constrainPip(stage, rect, headerHeight = 32) {
  const maximum = Math.max(
    0,
    Math.min(stage.width * 0.85, ((stage.height - headerHeight) * 16) / 9),
  );
  const minimum = Math.min(138, stage.width * 0.6, maximum);
  const width = Math.max(minimum, Math.min(maximum, rect.width));
  const height = Math.min(stage.height, (width * 9) / 16 + headerHeight);
  return {
    width,
    height,
    left: Math.max(0, Math.min(rect.left, stage.width - width)),
    top: Math.max(0, Math.min(rect.top, stage.height - height)),
  };
}
