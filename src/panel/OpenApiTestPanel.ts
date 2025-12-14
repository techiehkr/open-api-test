import * as vscode from 'vscode';
import * as path from 'path';
import { RequestHistoryItem, AuthConfig, Collection, Environment } from './types';

export class OpenApiTestPanel {
  public static currentPanel: OpenApiTestPanel | undefined;
  private readonly panel: vscode.WebviewPanel;
  private readonly context: vscode.ExtensionContext;
  private ws: WebSocket | null = null;

  static create(context: vscode.ExtensionContext) {
    const column = vscode.window.activeTextEditor
      ? vscode.window.activeTextEditor.viewColumn
      : undefined;

    const panel = vscode.window.createWebviewPanel(
      'openApiTest',
      'API Client',
      column || vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          vscode.Uri.file(path.join(context.extensionPath, 'media'))
        ]
      }
    );

    OpenApiTestPanel.currentPanel = new OpenApiTestPanel(panel, context);
  }

  private constructor(
    panel: vscode.WebviewPanel,
    context: vscode.ExtensionContext
  ) {
    this.panel = panel;
    this.context = context;

    // Set up webview
    panel.webview.html = this.getHtml(panel.webview);

    // Handle messages from webview
    this.setupMessageHandlers();

    // Handle panel close
    panel.onDidDispose(() => {
      OpenApiTestPanel.currentPanel = undefined;
      if (this.ws) {
        this.ws.close();
        this.ws = null;
      }
    });
  }

  private setupMessageHandlers() {
    this.panel.webview.onDidReceiveMessage(async (message) => {
      try {
        switch (message.type) {
          case 'sendRequest':
            await this.handleSendRequest(message);
            break;
          case 'getHistory':
            await this.handleGetHistory();
            break;
          case 'saveToCollection':
            await this.handleSaveToCollection(message);
            break;
          case 'getCollections':
            await this.handleGetCollections();
            break;
          case 'getEnvironments':
            await this.handleGetEnvironments();
            break;
          case 'setActiveEnvironment':
            await this.handleSetActiveEnvironment(message);
            break;
          case 'saveEnvironment':
            await this.handleSaveEnvironment(message);
            break;
          case 'wsConnect':
            await this.handleWebSocketConnect(message);
            break;
          case 'wsSend':
            await this.handleWebSocketSend(message);
            break;
          case 'wsDisconnect':
            await this.handleWebSocketDisconnect();
            break;
          case 'generateCode':
            await this.handleGenerateCode(message);
            break;
        }
      } catch (error: any) {
        this.sendError(error.message);
      }
    });
  }

  private async handleSendRequest(message: any) {
    const startTime = Date.now();
    
    try {
      // Prepare headers
      const headers: Record<string, string> = {};

      // Parse headers if provided
      if (message.headers && typeof message.headers === 'object') {
        Object.assign(headers, message.headers);
      }

      // Handle authentication
      if (message.auth && message.auth.type !== 'none') {
        this.addAuthHeaders(headers, message.auth);
      }

      // Handle body content type
      if (message.body && !headers['Content-Type']) {
        try {
          JSON.parse(message.body);
          headers['Content-Type'] = 'application/json';
        } catch {
          // Not JSON, use text/plain
          headers['Content-Type'] = 'text/plain';
        }
      }

      // Build URL with query parameters
      let url = message.url;
      if (message.queryParams && typeof message.queryParams === 'object') {
        const urlObj = new URL(url);
        Object.entries(message.queryParams).forEach(([key, value]) => {
          if (value) {
            urlObj.searchParams.append(key, value as string);
          }
        });
        url = urlObj.toString();
      }

      // Prepare request options
      const options: RequestInit = {
        method: message.method,
        headers
      };

      // Add body for methods that support it
      if (message.body && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(message.method)) {
        options.body = message.body;
      }

      // Send request
      const response = await fetch(url, options);
      const text = await response.text();
      const duration = Date.now() - startTime;

      // Save to history
      const historyItem: RequestHistoryItem = {
        id: Date.now().toString(),
        method: message.method,
        url: message.url,
        headers: message.headers || {},
        body: message.body || '',
        auth: message.auth || { type: 'none' },
        queryParams: message.queryParams || {},
        timestamp: Date.now(),
        duration,
        status: response.status
      };

      const history = this.context.globalState.get<RequestHistoryItem[]>('history', []);
      history.unshift(historyItem);
      // Keep only last 100 items
      await this.context.globalState.update('history', history.slice(0, 100));

      // Send response back
      this.panel.webview.postMessage({
        type: 'response',
        status: response.status,
        body: text,
        duration,
        size: text.length
      });

    } catch (error: any) {
      this.sendError(error.message);
    }
  }

  private addAuthHeaders(headers: Record<string, string>, auth: AuthConfig) {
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
  }

  private async handleGetHistory() {
    const history = this.context.globalState.get<RequestHistoryItem[]>('history', []);
    this.panel.webview.postMessage({
      type: 'history',
      items: history
    });
  }

  private async handleSaveToCollection(message: any) {
    // Simplified collection saving
    const collections = this.context.globalState.get<Collection[]>('collections', []);
    const collection = collections.find(c => c.id === message.collectionId) || collections[0];
    
    if (collection) {
      collection.items.push({
        id: Date.now().toString(),
        name: message.name || 'New Request',
        request: message.request
      });
      await this.context.globalState.update('collections', collections);
    }
    
    this.panel.webview.postMessage({
      type: 'savedToCollection',
      success: true
    });
  }

  private async handleGetCollections() {
    const collections = this.context.globalState.get<Collection[]>('collections', []);
    // Add a default collection if none exists
    if (collections.length === 0) {
      collections.push({
        id: 'default',
        name: 'Default Collection',
        items: []
      });
    }
    this.panel.webview.postMessage({
      type: 'collections',
      collections
    });
  }

  private async handleGetEnvironments() {
    const environments = this.context.globalState.get<Environment[]>('environments', []);
    // Add a default environment if none exists
    if (environments.length === 0) {
      environments.push({
        id: 'default',
        name: 'Default Environment',
        variables: {},
        isActive: true
      });
    }
    const active = environments.find(e => e.isActive);
    this.panel.webview.postMessage({
      type: 'environments',
      environments,
      activeId: active?.id
    });
  }

  private async handleSetActiveEnvironment(message: any) {
    const environments = this.context.globalState.get<Environment[]>('environments', []);
    environments.forEach(env => {
      env.isActive = env.id === message.id;
    });
    await this.context.globalState.update('environments', environments);
    
    this.panel.webview.postMessage({
      type: 'environmentActivated',
      id: message.id
    });
  }

  private async handleSaveEnvironment(message: any) {
    const environments = this.context.globalState.get<Environment[]>('environments', []);
    const index = environments.findIndex(e => e.id === message.environment.id);
    if (index >= 0) {
      environments[index] = message.environment;
    } else {
      environments.push(message.environment);
    }
    await this.context.globalState.update('environments', environments);
    
    this.panel.webview.postMessage({
      type: 'environmentSaved',
      success: true
    });
  }

  private async handleWebSocketConnect(message: any) {
    try {
      if (this.ws) {
        this.ws.close();
      }

      this.ws = new WebSocket(message.url);
      
      this.ws.onopen = () => {
        this.panel.webview.postMessage({
          type: 'wsMessage',
          data: 'Connected to WebSocket',
          timestamp: Date.now()
        });
      };

      this.ws.onmessage = (event) => {
        this.panel.webview.postMessage({
          type: 'wsMessage',
          data: event.data,
          timestamp: Date.now()
        });
      };

      this.ws.onerror = (error) => {
        this.panel.webview.postMessage({
          type: 'wsMessage',
          data: `Error: ${error}`,
          timestamp: Date.now()
        });
      };

      this.ws.onclose = () => {
        this.panel.webview.postMessage({
          type: 'wsMessage',
          data: 'Disconnected from WebSocket',
          timestamp: Date.now()
        });
        this.ws = null;
      };

    } catch (error: any) {
      this.sendError(error.message);
    }
  }

  private async handleWebSocketSend(message: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(message.data);
      this.panel.webview.postMessage({
        type: 'wsMessage',
        data: `Sent: ${message.data}`,
        timestamp: Date.now()
      });
    } else {
      this.sendError('WebSocket is not connected');
    }
  }

  private async handleWebSocketDisconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private async handleGenerateCode(message: any) {
    const code = this.generateCodeSnippet(message);
    this.panel.webview.postMessage({
      type: 'codeGenerated',
      code
    });
  }

  private generateCodeSnippet(request: any): string {
    let code = '';
    
    switch (request.language) {
      case 'javascript':
        code = this.generateJavaScriptCode(request);
        break;
      case 'python':
        code = this.generatePythonCode(request);
        break;
      case 'curl':
        code = this.generateCurlCode(request);
        break;
      default:
        code = this.generateJavaScriptCode(request);
    }
    
    return code;
  }

  private generateJavaScriptCode(request: any): string {
    const headers = JSON.stringify(request.headers || {}, null, 2);
    return `
const fetch = require('node-fetch');

const options = {
  method: '${request.method}',
  headers: ${headers}
};

${request.body ? `options.body = ${JSON.stringify(request.body, null, 2)};` : ''}

fetch('${request.url}', options)
  .then(res => res.text())
  .then(data => console.log(data))
  .catch(err => console.error(err));
    `.trim();
  }

  private generatePythonCode(request: any): string {
    const headers = JSON.stringify(request.headers || {}, null, 2);
    return `
import requests

headers = ${headers}

response = requests.${request.method.toLowerCase()}(
  '${request.url}',
  headers=headers,
  ${request.body ? `data='''${request.body}''',` : ''}
)

print(response.text)
    `.trim();
  }

  private generateCurlCode(request: any): string {
    let curl = `curl -X ${request.method} '${request.url}'`;
    
    if (request.headers && typeof request.headers === 'object') {
      Object.entries(request.headers).forEach(([key, value]) => {
        curl += ` \\\n  -H '${key}: ${value}'`;
      });
    }
    
    if (request.body) {
      curl += ` \\\n  -d '${request.body}'`;
    }
    
    return curl;
  }

  private sendError(message: string) {
    this.panel.webview.postMessage({
      type: 'error',
      message
    });
  }

  private getHtml(webview: vscode.Webview) {
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(this.context.extensionPath, 'media', 'main.js'))
    );
    const styleUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(this.context.extensionPath, 'media', 'style.css'))
    );

    const nonce = this.getNonce();

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}'; connect-src *;">
  <link rel="stylesheet" href="${styleUri}">
  <title>API Client</title>
</head>
<body>
  <div class="app">
    <!-- Sidebar -->
    <div class="sidebar">
      <div class="sidebar-section">
        <h3>Collections</h3>
        <div id="collections"></div>
        <button id="newCollection" style="margin-top: 8px;">New Collection</button>
      </div>
      
      <div class="sidebar-section">
        <h3>History</h3>
        <div id="historyList"></div>
        <button id="loadHistory" style="margin-top: 8px;">Load History</button>
      </div>
      
      <div class="sidebar-section">
        <h3>Environments</h3>
        <div id="environments"></div>
        <button id="newEnvironment" style="margin-top: 8px;">New Environment</button>
      </div>
    </div>

    <!-- Main Content -->
    <div class="main-content">
      <!-- Request Builder -->
      <div class="request-builder">
        <div class="request-header">
          <select id="requestType" class="request-type">
            <option value="rest">REST</option>
            <option value="graphql">GraphQL</option>
            <option value="websocket">WebSocket</option>
          </select>
          
          <select id="method" class="method-select">
            <option value="GET">GET</option>
            <option value="POST">POST</option>
            <option value="PUT">PUT</option>
            <option value="DELETE">DELETE</option>
            <option value="PATCH">PATCH</option>
            <option value="HEAD">HEAD</option>
            <option value="OPTIONS">OPTIONS</option>
          </select>
          
          <input type="text" id="url" class="url-input" placeholder="https://api.example.com/endpoint">
          
          <button id="sendRequest" class="send-btn">Send</button>
          <button id="saveRequest" class="save-btn">Save</button>
          <button id="generateCode" class="code-btn">Code</button>
        </div>

        <!-- Tabs -->
        <div class="tabs">
          <button class="tab active" data-tab="params">Params</button>
          <button class="tab" data-tab="auth">Authorization</button>
          <button class="tab" data-tab="headers">Headers</button>
          <button class="tab" data-tab="body">Body</button>
          <button class="tab" data-tab="tests">Tests</button>
        </div>

        <!-- Tab Content -->
        <div class="tab-content">
          <!-- Params Tab -->
          <div id="params" class="tab-pane active">
            <div id="queryParams">
              <p>Query parameters will be added here</p>
            </div>
            <button onclick="addParamField()" style="margin-top: 8px;">Add Param</button>
          </div>

          <!-- Auth Tab -->
          <div id="auth" class="tab-pane">
            <select id="authType" class="auth-type">
              <option value="none">No Auth</option>
              <option value="bearer">Bearer Token</option>
              <option value="basic">Basic Auth</option>
              <option value="apiKey">API Key</option>
              <option value="oauth2">OAuth 2.0</option>
            </select>
            <div id="authConfig"></div>
          </div>

          <!-- Headers Tab -->
          <div id="headers" class="tab-pane">
            <div id="headersList">
              <p>Custom headers will be added here</p>
            </div>
            <button onclick="addHeaderField()" style="margin-top: 8px;">Add Header</button>
          </div>

          <!-- Body Tab -->
          <div id="body" class="tab-pane">
            <select id="bodyType" class="body-type">
              <option value="none">None</option>
              <option value="raw">Raw</option>
              <option value="json">JSON</option>
              <option value="form-data">Form Data</option>
              <option value="x-www-form-urlencoded">x-www-form-urlencoded</option>
              <option value="graphql">GraphQL</option>
            </select>
            <div id="bodyEditor"></div>
          </div>

          <!-- Tests Tab -->
          <div id="tests" class="tab-pane">
            <textarea id="testScript" class="body-textarea" placeholder="// Write tests in JavaScript
// Example:
// pm.test('Status code is 200', () => {
//   pm.response.to.have.status(200);
// });"></textarea>
          </div>
        </div>
      </div>

      <!-- Response Viewer -->
      <div class="response-viewer">
        <div class="response-tabs">
          <button class="response-tab active" data-response-tab="body">Body</button>
          <button class="response-tab" data-response-tab="headers">Headers</button>
          <button class="response-tab" data-response-tab="cookies">Cookies</button>
          <button class="response-tab" data-response-tab="tests">Tests</button>
        </div>
        <div class="response-content">
          <pre id="responseBody"></pre>
          <pre id="responseHeaders" style="display:none"></pre>
          <pre id="responseCookies" style="display:none"></pre>
          <pre id="responseTests" style="display:none"></pre>
        </div>
        <div class="response-info">
          <span id="responseStatus"></span>
          <span id="responseTime"></span>
          <span id="responseSize"></span>
        </div>
      </div>

      <!-- WebSocket Panel -->
      <div id="websocketPanel" class="websocket-panel" style="display:none">
        <div class="ws-controls">
          <input type="text" id="wsUrl" placeholder="ws://localhost:8080">
          <button id="wsConnect">Connect</button>
          <button id="wsDisconnect">Disconnect</button>
          <span class="status-indicator disconnected"></span>
        </div>
        <div class="ws-messages">
          <div id="wsMessages"></div>
          <div class="ws-send">
            <input type="text" id="wsMessage" placeholder="Enter message">
            <button id="wsSend">Send</button>
          </div>
        </div>
      </div>
    </div>
  </div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }

  private getNonce() {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
      text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
  }
}