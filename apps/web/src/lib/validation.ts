/** Shared validation helpers */

export const ETH_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;

export function isValidAddress(addr: string): boolean {
  return ETH_ADDRESS_RE.test(addr);
}
