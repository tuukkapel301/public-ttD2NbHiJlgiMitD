const HEARTBEAT_TIMEOUT = 2 * 60 * 1000; // 2 min

const lastSeen = new Map<string, number>();

export function beat(username: string) {
  lastSeen.set(username, Date.now());
}

export function isAlive(username: string) {
  const ts = lastSeen.get(username);
  if (!ts) return false;
  return Date.now() - ts < HEARTBEAT_TIMEOUT;
}

export function getIdleUsers() {
  const now = Date.now();
  return [...lastSeen.entries()]
    .filter(([_, ts]) => now - ts > HEARTBEAT_TIMEOUT)
    .map(([username]) => username);
}

export function clearUser(username: string) {
  lastSeen.delete(username);
}
