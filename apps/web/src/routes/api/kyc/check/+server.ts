import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { getKYCStatus } from "$lib/server/contracts";
import { isRateLimited } from "$lib/server/rate-limit";

export const GET: RequestHandler = async ({ url, getClientAddress }) => {
  if (isRateLimited(getClientAddress(), 30)) {
    return json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const address = url.searchParams.get("address");
  if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
    return json({ error: "Valid Ethereum address required" }, { status: 400 });
  }

  const { verified, kycLevel } = await getKYCStatus(address);
  // Testnet: level 1 sufficient (mock passports can't do OFAC)
  // Mainnet: level 2 required (18+ & OFAC clean)
  const IS_MAINNET = process.env.CELO_MAINNET === 'true';
  const requiredLevel = IS_MAINNET ? 2 : 1;
  return json({ verified, kycLevel, requiredLevel });
};
