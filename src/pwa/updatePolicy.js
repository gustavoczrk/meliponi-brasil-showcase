export function soleUpdateClient(clients, sourceId) {
  return Boolean(sourceId && clients.length === 1 && clients[0].id === sourceId);
}
