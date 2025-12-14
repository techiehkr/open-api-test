// src/services/RequestService.ts
import { RequestConfig, AuthConfig } from '../panel/types';

export class RequestService {
  async send(request: RequestConfig & { bodyType: string }) {
    const url = this.buildUrl(request.url, request.queryParams);
    
    // Prepare headers
    const headers = new Headers();
    Object.entries(request.headers).forEach(([key, value]) => {
      headers.append(key, value);
    });

    // Add auth headers
    const authHeaders = this.getAuthHeaders(request.auth);
    Object.entries(authHeaders).forEach(([key, value]) => {
      headers.append(key, value);
    });

    // Prepare body
    let body: any = null;
    if (['POST', 'PUT', 'PATCH'].includes(request.method)) {
      body = this.prepareBody(request.body, request.bodyType, headers);
    }

    const startTime = Date.now();
    const response = await fetch(url, {
      method: request.method,
      headers,
      body,
      credentials: 'include'
    });

    const duration = Date.now() - startTime;
    const responseBody = await response.text();
    const size = new Blob([responseBody]).size;

    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    const cookies = this.extractCookies(response);

    return {
      status: response.status,
      headers: responseHeaders,
      body: responseBody,
      duration,
      size,
      cookies
    };
  }

  private buildUrl(url: string, params: Record<string, string>): string {
    const urlObj = new URL(url);
    Object.entries(params).forEach(([key, value]) => {
      if (value) {
        urlObj.searchParams.append(key, value);
      }
    });
    return urlObj.toString();
  }

  private getAuthHeaders(auth: AuthConfig): Record<string, string> {
    const headers: Record<string, string> = {};

    switch (auth.type) {
      case 'bearer':
        if (auth.token) {
          headers['Authorization'] = `Bearer ${auth.token}`;
        }
        break;
      case 'basic':
        if (auth.username && auth.password) {
          const encoded = Buffer.from(`${auth.username}:${auth.password}`).toString('base64');
          headers['Authorization'] = `Basic ${encoded}`;
        }
        break;
      case 'apiKey':
        if (auth.apiKey && auth.apiKeyName) {
          if (auth.apiKeyLocation === 'header') {
            headers[auth.apiKeyName] = auth.apiKey;
          }
        }
        break;
      case 'oauth2':
        if (auth.accessToken) {
          headers['Authorization'] = `Bearer ${auth.accessToken}`;
        }
        break;
    }

    return headers;
  }

  private prepareBody(
    body: string,
    bodyType: string,
    headers: Headers
  ): any {
    if (!body || bodyType === 'none') {
      return null;
    }

    switch (bodyType) {
      case 'raw':
        if (!headers.has('Content-Type')) {
          headers.append('Content-Type', 'text/plain');
        }
        return body;

      case 'json':
        if (!headers.has('Content-Type')) {
          headers.append('Content-Type', 'application/json');
        }
        try {
          JSON.parse(body);
          return body;
        } catch {
          return JSON.stringify({ data: body });
        }

      case 'form-data':
        const formData = new FormData();
        try {
          const data = JSON.parse(body);
          Object.entries(data).forEach(([key, value]) => {
            formData.append(key, value as string);
          });
        } catch {
          // If not JSON, treat as key-value pairs
          body.split('&').forEach(pair => {
            const [key, value] = pair.split('=');
            if (key && value) {
              formData.append(key, decodeURIComponent(value));
            }
          });
        }
        return formData;

      case 'x-www-form-urlencoded':
        if (!headers.has('Content-Type')) {
          headers.append('Content-Type', 'application/x-www-form-urlencoded');
        }
        return body;

      case 'graphql':
        if (!headers.has('Content-Type')) {
          headers.append('Content-Type', 'application/json');
        }
        try {
          const parsed = JSON.parse(body);
          return JSON.stringify({
            query: parsed.query,
            variables: parsed.variables || {}
          });
        } catch {
          return JSON.stringify({ query: body });
        }

      default:
        return body;
    }
  }

  private extractCookies(response: Response): Record<string, string> {
    const cookies: Record<string, string> = {};
    const cookieHeader = response.headers.get('set-cookie');
    
    if (cookieHeader) {
      cookieHeader.split(';').forEach(cookie => {
        const [name, value] = cookie.split('=');
        if (name && value) {
          cookies[name.trim()] = value.trim();
        }
      });
    }
    
    return cookies;
  }

  generateCodeSnippet(
    request: RequestConfig,
    language: string = 'javascript'
  ): string {
    switch (language) {
      case 'javascript':
        return this.generateJSCode(request);
      case 'python':
        return this.generatePythonCode(request);
      case 'curl':
        return this.generateCurlCode(request);
      default:
        return this.generateJSCode(request);
    }
  }

  private generateJSCode(request: RequestConfig): string {
    const headers = JSON.stringify(request.headers, null, 2);
    return `
const fetch = require('node-fetch');

const options = {
  method: '${request.method}',
  headers: ${headers}
};

${request.body ? `options.body = ${JSON.stringify(request.body)};` : ''}

fetch('${request.url}', options)
  .then(res => res.text())
  .then(console.log)
  .catch(console.error);
    `.trim();
  }

  private generatePythonCode(request: RequestConfig): string {
    return `
import requests

headers = ${JSON.stringify(request.headers, null, 2)}

response = requests.${request.method.toLowerCase()}(
  '${request.url}',
  headers=headers,
  ${request.body ? `data='${request.body}',` : ''}
)

print(response.text)
    `.trim();
  }

  private generateCurlCode(request: RequestConfig): string {
    let curl = `curl -X ${request.method} '${request.url}'`;
    
    Object.entries(request.headers).forEach(([key, value]) => {
      curl += ` \\\n  -H '${key}: ${value}'`;
    });
    
    if (request.body) {
      curl += ` \\\n  -d '${request.body}'`;
    }
    
    return curl;
  }
}