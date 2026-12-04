/** The browser preview answers requests in a worker; there is no listening server. */
export function createServer(): never { throw new Error('The browser preview has no listening server.'); }
export default { createServer };
