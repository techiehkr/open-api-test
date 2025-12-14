export interface RequestHistoryItem {
  id: string;
  name?: string;
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string;
  auth: AuthConfig;
  queryParams: Record<string, string>;
  timestamp: number;
  duration?: number;
  status?: number;
}

export interface AuthConfig {
  type: 'none' | 'bearer' | 'basic' | 'oauth2' | 'oauth1' | 'apiKey';
  token?: string;
  username?: string;
  password?: string;
  clientId?: string;
  clientSecret?: string;
  accessToken?: string;
  refreshToken?: string;
  tokenUrl?: string;
  apiKey?: string;
  apiKeyLocation?: 'header' | 'query';
  apiKeyName?: string;
  consumerKey?: string;
  consumerSecret?: string;
  accessTokenSecret?: string;
  nonce?: string;
  timestamp?: string;
  signatureMethod?: 'HMAC-SHA1' | 'RSA-SHA1' | 'PLAINTEXT';
}

export interface Environment {
  id: string;
  name: string;
  variables: Record<string, string>;
  isActive?: boolean;
}

export interface Collection {
  id: string;
  name: string;
  description?: string;
  items: CollectionItem[];
  variables?: Record<string, string>;
}

export interface CollectionItem {
  id: string;
  name: string;
  description?: string;
  request: RequestConfig;
  responses?: ResponseItem[];
  tests?: TestItem[];
}

export interface RequestConfig {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string;
  auth: AuthConfig;
  queryParams: Record<string, string>;
  bodyType?: 'none' | 'raw' | 'form-data' | 'x-www-form-urlencoded' | 'graphql' | 'binary';
}

export interface ResponseItem {
  id: string;
  status: number;
  headers: Record<string, string>;
  body: string;
  duration: number;
  timestamp: number;
  size: number;
}

export interface TestItem {
  name: string;
  script: string;
  result?: boolean;
}

export interface WebSocketMessage {
  type: 'connect' | 'disconnect' | 'send' | 'receive';
  data: any;
  timestamp: number;
}