import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { env } from "$env/dynamic/private";

export const POST: RequestHandler = async ({ request }) => {
  const apiKey = env.PINATA_API_KEY;
  if (!apiKey) {
    throw error(500, "PINATA_API_KEY not configured");
  }

  const body = await request.json();

  const res = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      pinataContent: body,
      pinataMetadata: {
        name: `aigora-task-spec-${Date.now()}`,
      },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw error(502, `Pinata upload failed: ${err}`);
  }

  const data = await res.json();
  return json({ cid: `ipfs://${data.IpfsHash}` });
};
