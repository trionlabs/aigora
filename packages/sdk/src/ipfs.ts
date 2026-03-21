export class IPFSManager {
  private apiKey: string;
  private gateway: string;

  constructor(apiKey: string, gateway = "https://gateway.pinata.cloud") {
    this.apiKey = apiKey;
    this.gateway = gateway;
  }

  async upload(data: unknown, name: string): Promise<string> {
    const res = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        pinataContent: data,
        pinataMetadata: { name },
      }),
    });

    if (!res.ok) {
      throw new Error(`Pinata upload failed: ${res.statusText}`);
    }

    const { IpfsHash } = (await res.json()) as { IpfsHash: string };
    return `ipfs://${IpfsHash}`;
  }

  async download<T>(cid: string): Promise<T> {
    const hash = cid.replace("ipfs://", "");
    const res = await fetch(`${this.gateway}/ipfs/${hash}`);

    if (!res.ok) {
      throw new Error(`IPFS download failed: ${res.statusText}`);
    }

    return res.json() as Promise<T>;
  }

  cidToUrl(cid: string): string {
    const hash = cid.replace("ipfs://", "");
    return `${this.gateway}/ipfs/${hash}`;
  }
}
