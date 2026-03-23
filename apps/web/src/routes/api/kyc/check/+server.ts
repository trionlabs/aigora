import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { getKYCStatus } from "$lib/server/contracts";
import { isRateLimited } from "$lib/server/rate-limit";
import { SELF_CONFIG } from "$lib/network";
import { isValidAddress } from "$lib/validation";

export const GET: RequestHandler = async ({ url, getClientAddress }) => {
  if (isRateLimited(getClientAddress(), 30)) {
    return json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const address = url.searchParams.get("address");
  if (!address || !isValidAddress(address)) {
    return json({ error: "Valid Ethereum address required" }, { status: 400 });
  }

  const { verified, kycLevel } = await getKYCStatus(address);
  return json({ verified, kycLevel, requiredLevel: SELF_CONFIG.kycRequiredLevel });
};
