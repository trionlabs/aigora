export type EndpointType = 'x402' | 'a2a' | 'mcp' | 'rest';

export interface Endpoint {
  type: EndpointType;
  url: string;
  price?: string;
  description?: string;
}

export interface ProfileData {
  name: string;
  description: string;
  skills: string[];
  endpoints: Endpoint[];
}
