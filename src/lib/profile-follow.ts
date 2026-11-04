export function followAction(viewerId: string | undefined, targetId: string) {
  if (!viewerId) return "login";
  return viewerId === targetId ? "self" : "allowed";
}

export function followCountDelta(previous: boolean, next: boolean) {
  return Number(next) - Number(previous);
}