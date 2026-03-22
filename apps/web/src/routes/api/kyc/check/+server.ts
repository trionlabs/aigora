import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { getKYCStatus } from "$lib/server/contracts";

export const GET: RequestHandler = async ({ url }) => {
  const address = url.searchParams.get("address");
  if (!address || !address.startsWith("0x")) {
    return json({ error: "address query parameter required" }, { status: 400 });
  }

  const { verified } = await getKYCStatus(address);
  return json({ verified });
};
