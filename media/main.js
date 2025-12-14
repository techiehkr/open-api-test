// media/main.js - Enhanced Professional Version
const vscode = acquireVsCodeApi();

// State management
let state = {
  collections: [],
  history: [],
  environments: [],
  activeEnvironment: null,
  currentRequest: {
    method: 'GET',
    url: '',
    headers: {},
    body: '',
    auth: { type: 'none' },
    queryParams: {},
    bodyType: 'raw',
    tests: '',
    preRequestScript: ''
  },
  wsConnected: false,
  wsMessages: [],
  currentCollection: null,
  response: null,
  requestName: 'New Request'
};

// DOM Elements
const elements = {};
let activeTab = 'params';
let activeResponseTab = 'body';

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  initializeUI();
  loadData();
  setupEventListeners();
  setupContextMenus();
});

function initializeUI() {
  // Get all elements
  elements.requestName = document.getElementById('requestName');
  elements.requestType = document.getElementById('requestType');
  elements.method = document.getElementById('method');
  elements.url = document.getElementById('url');
  elements.sendRequest = document.getElementById('sendRequest');
  elements.saveRequest = document.getElementById('saveRequest');
  elements.generateCode = document.getElementById('generateCode');
  elements.authType = document.getElementById('authType');
  elements.authConfig = document.getElementById('authConfig');
  elements.bodyType = document.getElementById('bodyType');
  elements.bodyEditor = document.getElementById('bodyEditor');
  elements.responseBody = document.getElementById('responseBody');
  elements.responseStatus = document.getElementById('responseStatus');
  elements.responseTime = document.getElementById('responseTime');
  elements.responseSize = document.getElementById('responseSize');
  elements.collectionsList = document.getElementById('collectionsList');
  elements.historyList = document.getElementById('historyList');
  elements.environmentsList = document.getElementById('environmentsList');
  elements.newCollectionBtn = document.getElementById('newCollection');
  elements.loadHistoryBtn = document.getElementById('loadHistory');
  elements.newEnvironmentBtn = document.getElementById('newEnvironment');
  
  // Initialize UI components
  initializeTabs();
  initializeAuthUI();
  initializeBodyUI();
  initializeParamsUI();
  initializeHeadersUI();
  initializePreRequestScript();
  
  // Set up keyboard shortcuts
  setupKeyboardShortcuts();
}

function setupEventListeners() {
  // Request name
  if (elements.requestName) {
    elements.requestName.addEventListener('change', () => {
      state.requestName = elements.requestName.value;
    });
  }

  // Request type change
  if (elements.requestType) {
    elements.requestType.addEventListener('change', () => {
      const type = elements.requestType.value;
      const websocketPanel = document.getElementById('websocketPanel');
      if (websocketPanel) {
        if (type === 'websocket') {
          websocketPanel.style.display = 'block';
          elements.sendRequest.textContent = 'Connect';
        } else {
          websocketPanel.style.display = 'none';
          elements.sendRequest.textContent = 'Send';
        }
      }
    });
  }

  // Send request
  if (elements.sendRequest) {
    elements.sendRequest.addEventListener('click', sendRequest);
  }

  // Save request
  if (elements.saveRequest) {
    elements.saveRequest.addEventListener('click', saveRequest);
  }

  // Generate code
  if (elements.generateCode) {
    elements.generateCode.addEventListener('click', generateCode);
  }

  // Auth type change
  if (elements.authType) {
    elements.authType.addEventListener('change', () => {
      const type = elements.authType.value;
      state.currentRequest.auth.type = type;
      updateAuthUI(type);
    });
  }

  // Body type change
  if (elements.bodyType) {
    elements.bodyType.addEventListener('change', () => {
      state.currentRequest.bodyType = elements.bodyType.value;
      updateBodyUI();
    });
  }

  // New Collection button
  if (elements.newCollectionBtn) {
    elements.newCollectionBtn.addEventListener('click', createNewCollection);
  }

  // Load History button
  if (elements.loadHistoryBtn) {
    elements.loadHistoryBtn.addEventListener('click', loadHistory);
  }

  // New Environment button
  if (elements.newEnvironmentBtn) {
    elements.newEnvironmentBtn.addEventListener('click', createNewEnvironment);
  }

  // WebSocket buttons
  const wsConnect = document.getElementById('wsConnect');
  const wsDisconnect = document.getElementById('wsDisconnect');
  const wsSend = document.getElementById('wsSend');
  
  if (wsConnect) {
    wsConnect.addEventListener('click', connectWebSocket);
  }
  if (wsDisconnect) {
    wsDisconnect.addEventListener('click', disconnectWebSocket);
  }
  if (wsSend) {
    wsSend.addEventListener('click', sendWebSocketMessage);
  }

  // URL input - add Enter key support
  if (elements.url) {
    elements.url.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        sendRequest();
      }
    });
  }
}

function setupKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + Enter to send request
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      sendRequest();
    }
    
    // Ctrl/Cmd + S to save request
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      saveRequest();
    }
    
    // Ctrl/Cmd + G to generate code
    if ((e.ctrlKey || e.metaKey) && e.key === 'g') {
      e.preventDefault();
      generateCode();
    }
  });
}

function initializeTabs() {
  // Request tabs
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const tabId = tab.dataset.tab;
      activeTab = tabId;
      
      // Update tab UI
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      
      tab.classList.add('active');
      const pane = document.getElementById(tabId);
      if (pane) {
        pane.classList.add('active');
      }
    });
  });

  // Response tabs
  document.querySelectorAll('.response-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const tabId = tab.dataset.responseTab;
      activeResponseTab = tabId;
      
      // Update tab UI
      document.querySelectorAll('.response-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      // Show corresponding content
      updateResponseView(tabId);
    });
  });
}

function updateResponseView(tabId) {
  const responseBody = document.getElementById('responseBody');
  const responseHeaders = document.getElementById('responseHeaders');
  const responseCookies = document.getElementById('responseCookies');
  const responseTests = document.getElementById('responseTests');
  
  if (!responseBody) return;
  
  // Hide all
  responseBody.style.display = 'none';
  if (responseHeaders) responseHeaders.style.display = 'none';
  if (responseCookies) responseCookies.style.display = 'none';
  if (responseTests) responseTests.style.display = 'none';
  
  // Show selected
  switch(tabId) {
    case 'body':
      responseBody.style.display = 'block';
      if (state.response) {
        displayResponseBody(state.response);
      }
      break;
    case 'headers':
      if (responseHeaders) {
        responseHeaders.style.display = 'block';
        if (state.response && state.response.headers) {
          responseHeaders.textContent = formatHeaders(state.response.headers);
        }
      }
      break;
    case 'cookies':
      if (responseCookies) {
        responseCookies.style.display = 'block';
        if (state.response && state.response.cookies) {
          responseCookies.textContent = JSON.stringify(state.response.cookies, null, 2);
        }
      }
      break;
    case 'tests':
      if (responseTests) {
        responseTests.style.display = 'block';
        // Show test results
      }
      break;
  }
}

function formatHeaders(headers) {
  if (!headers) return 'No headers';
  if (typeof headers === 'string') return headers;
  
  return Object.entries(headers)
    .map(([key, value]) => `${key}: ${value}`)
    .join('\n');
}

function initializeAuthUI() {
  if (elements.authType && elements.authConfig) {
    updateAuthUI(elements.authType.value);
  }
}

function updateAuthUI(type) {
  if (!elements.authConfig) return;
  
  let html = '';
  
  switch (type) {
    case 'none':
      html = '<div class="empty-state"><div class="empty-state-text">No authentication required</div></div>';
      break;
    case 'bearer':
      html = `
        <div class="form-section">
          <div class="form-section-title">Bearer Token</div>
          <input type="password" 
                 id="bearerToken" 
                 class="form-control"
                 placeholder="Enter bearer token"
                 value="${state.currentRequest.auth.token || ''}"
                 autocomplete="off">
          <div class="form-hint" style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">
            Will be sent as: Authorization: Bearer &lt;token&gt;
          </div>
        </div>
      `;
      break;
    case 'basic':
      html = `
        <div class="form-section">
          <div class="form-section-title">Basic Authentication</div>
          <input type="text" 
                 id="basicUser" 
                 class="form-control"
                 placeholder="Username"
                 value="${state.currentRequest.auth.username || ''}"
                 style="margin-bottom: 8px;">
          <input type="password" 
                 id="basicPass" 
                 class="form-control"
                 placeholder="Password"
                 value="${state.currentRequest.auth.password || ''}"
                 autocomplete="off">
        </div>
      `;
      break;
    case 'apiKey':
      html = `
        <div class="form-section">
          <div class="form-section-title">API Key</div>
          <input type="text" 
                 id="apiKeyName" 
                 class="form-control"
                 placeholder="Key name (e.g., X-API-Key)"
                 value="${state.currentRequest.auth.apiKeyName || ''}"
                 style="margin-bottom: 8px;">
          <input type="text" 
                 id="apiKeyValue" 
                 class="form-control"
                 placeholder="Key value"
                 value="${state.currentRequest.auth.apiKey || ''}"
                 autocomplete="off"
                 style="margin-bottom: 8px;">
          <select id="apiKeyLocation" class="form-control">
            <option value="header" ${state.currentRequest.auth.apiKeyLocation === 'header' ? 'selected' : ''}>
              Send in Header
            </option>
            <option value="query" ${state.currentRequest.auth.apiKeyLocation === 'query' ? 'selected' : ''}>
              Send as Query Parameter
            </option>
          </select>
        </div>
      `;
      break;
    case 'oauth2':
      html = `
        <div class="form-section">
          <div class="form-section-title">OAuth 2.0</div>
          <select id="oauth2GrantType" class="form-control" style="margin-bottom: 8px;">
            <option value="client_credentials">Client Credentials</option>
            <option value="authorization_code">Authorization Code</option>
            <option value="password">Password</option>
            <option value="implicit">Implicit</option>
          </select>
          <input type="text" 
                 id="oauth2ClientId" 
                 class="form-control"
                 placeholder="Client ID"
                 value="${state.currentRequest.auth.clientId || ''}"
                 style="margin-bottom: 8px;">
          <input type="password" 
                 id="oauth2ClientSecret" 
                 class="form-control"
                 placeholder="Client Secret"
                 value="${state.currentRequest.auth.clientSecret || ''}"
                 autocomplete="off"
                 style="margin-bottom: 8px;">
          <input type="text" 
                 id="oauth2TokenUrl" 
                 class="form-control"
                 placeholder="Token URL"
                 value="${state.currentRequest.auth.tokenUrl || ''}"
                 style="margin-bottom: 8px;">
          <input type="password" 
                 id="oauth2AccessToken" 
                 class="form-control"
                 placeholder="Access Token"
                 value="${state.currentRequest.auth.accessToken || ''}"
                 autocomplete="off">
          <button id="getOAuthToken" class="btn btn-outline btn-sm" style="margin-top: 8px;">
            Get Access Token
          </button>
        </div>
      `;
      break;
    case 'oauth1':
      html = `
        <div class="form-section">
          <div class="form-section-title">OAuth 1.0</div>
          <input type="text" 
                 id="oauth1ConsumerKey" 
                 class="form-control"
                 placeholder="Consumer Key"
                 value="${state.currentRequest.auth.consumerKey || ''}"
                 style="margin-bottom: 8px;">
          <input type="password" 
                 id="oauth1ConsumerSecret" 
                 class="form-control"
                 placeholder="Consumer Secret"
                 value="${state.currentRequest.auth.consumerSecret || ''}"
                 autocomplete="off"
                 style="margin-bottom: 8px;">
          <input type="password" 
                 id="oauth1AccessToken" 
                 class="form-control"
                 placeholder="Access Token"
                 value="${state.currentRequest.auth.accessToken || ''}"
                 autocomplete="off"
                 style="margin-bottom: 8px;">
          <input type="password" 
                 id="oauth1AccessTokenSecret" 
                 class="form-control"
                 placeholder="Access Token Secret"
                 value="${state.currentRequest.auth.accessTokenSecret || ''}"
                 autocomplete="off">
        </div>
      `;
      break;
  }
  
  elements.authConfig.innerHTML = html;
  
  // Add event listeners for OAuth button
  const oauthButton = document.getElementById('getOAuthToken');
  if (oauthButton) {
    oauthButton.addEventListener('click', getOAuthToken);
  }
}

function getOAuthToken() {
  const clientId = document.getElementById('oauth2ClientId')?.value;
  const clientSecret = document.getElementById('oauth2ClientSecret')?.value;
  const tokenUrl = document.getElementById('oauth2TokenUrl')?.value;
  
  if (!clientId || !clientSecret || !tokenUrl) {
    showToast('Please fill in all required fields', 'error');
    return;
  }
  
  vscode.postMessage({
    type: 'getOAuthToken',
    clientId,
    clientSecret,
    tokenUrl
  });
}

function initializeBodyUI() {
  if (elements.bodyType && elements.bodyEditor) {
    updateBodyUI();
  }
}

function updateBodyUI() {
  if (!elements.bodyEditor) return;
  
  const type = elements.bodyType.value;
  let html = '';

  switch (type) {
    case 'none':
      html = '<div class="empty-state"><div class="empty-state-text">No body required for this request</div></div>';
      break;
    case 'raw':
      html = `
        <div class="form-section">
          <div class="form-section-title">Raw Text</div>
          <textarea id="bodyTextarea" class="body-textarea" placeholder="Enter request body">${state.currentRequest.body}</textarea>
          <div class="form-hint" style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">
            Content-Type will be set to text/plain
          </div>
        </div>
      `;
      break;
    case 'json':
      html = `
        <div class="form-section">
          <div class="form-section-title">JSON</div>
          <textarea id="bodyTextarea" class="body-textarea" placeholder='{
  "key": "value"
}'>${state.currentRequest.body}</textarea>
          <div class="form-actions" style="margin-top: 8px;">
            <button id="formatJson" class="btn btn-outline btn-sm">Format JSON</button>
            <button id="minifyJson" class="btn btn-outline btn-sm">Minify</button>
          </div>
          <div class="form-hint" style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">
            Content-Type will be set to application/json
          </div>
        </div>
      `;
      break;
    case 'form-data':
      html = `
        <div class="form-section">
          <div class="form-section-title">Form Data</div>
          <div id="formDataList" class="key-value-pairs">
            ${generateFormDataFields()}
          </div>
          <button onclick="addFormField()" class="btn btn-outline btn-sm" style="margin-top: 8px;">
            Add Field
          </button>
        </div>
      `;
      break;
    case 'x-www-form-urlencoded':
      html = `
        <div class="form-section">
          <div class="form-section-title">x-www-form-urlencoded</div>
          <div id="urlEncodedList" class="key-value-pairs">
            ${generateUrlEncodedFields()}
          </div>
          <button onclick="addUrlEncodedField()" class="btn btn-outline btn-sm" style="margin-top: 8px;">
            Add Field
          </button>
        </div>
      `;
      break;
    case 'graphql':
      html = `
        <div class="form-section">
          <div class="form-section-title">GraphQL</div>
          <div class="form-section-title" style="font-size: 11px; margin-bottom: 4px;">Query</div>
          <textarea id="graphqlQuery" class="body-textarea" placeholder="query {
  user(id: 1) {
    name
    email
  }
}" style="height: 120px;">${state.currentRequest.graphqlQuery || ''}</textarea>
          <div class="form-section-title" style="font-size: 11px; margin: 8px 0 4px;">Variables</div>
          <textarea id="graphqlVariables" class="body-textarea" placeholder='{
  "id": 1
}' style="height: 80px;">${state.currentRequest.graphqlVariables || ''}</textarea>
          <div class="form-hint" style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">
            Will be sent as JSON with "query" and "variables" fields
          </div>
        </div>
      `;
      break;
    case 'binary':
      html = `
        <div class="form-section">
          <div class="form-section-title">Binary File</div>
          <div style="border: 2px dashed var(--border-color); border-radius: 4px; padding: 24px; text-align: center;">
            <input type="file" id="binaryFile" style="display: none;">
            <div style="margin-bottom: 12px; color: var(--text-muted);">
              <svg class="icon icon-lg" style="stroke: var(--text-muted);">
                <use xlink:href="#icon-upload"></use>
              </svg>
            </div>
            <div style="margin-bottom: 12px;">Drag & drop a file or</div>
            <button onclick="document.getElementById('binaryFile').click()" class="btn btn-outline">
              Choose File
            </button>
            <div id="selectedFile" style="margin-top: 12px; font-size: 12px; color: var(--text-muted);"></div>
          </div>
        </div>
      `;
      break;
  }
  
  elements.bodyEditor.innerHTML = html;
  
  // Add event listeners for JSON buttons
  const formatButton = document.getElementById('formatJson');
  const minifyButton = document.getElementById('minifyJson');
  
  if (formatButton) {
    formatButton.addEventListener('click', formatJSON);
  }
  if (minifyButton) {
    minifyButton.addEventListener('click', minifyJSON);
  }
}

function generateFormDataFields() {
  if (!state.currentRequest.formData) {
    return '<div class="empty-state"><div class="empty-state-text">No form data fields</div></div>';
  }
  
  return Object.entries(state.currentRequest.formData)
    .map(([key, value]) => `
      <div class="key-value-row">
        <input type="text" class="key-value-input key" value="${key}" placeholder="Key">
        <input type="text" class="key-value-input" value="${value}" placeholder="Value">
        <div class="key-value-actions">
          <button onclick="removeFormField('${key}')" class="btn btn-icon btn-sm">
            <svg class="icon icon-sm">
              <use xlink:href="#icon-trash"></use>
            </svg>
          </button>
        </div>
      </div>
    `).join('');
}

function generateUrlEncodedFields() {
  if (!state.currentRequest.urlEncoded) {
    return '<div class="empty-state"><div class="empty-state-text">No URL encoded fields</div></div>';
  }
  
  return Object.entries(state.currentRequest.urlEncoded)
    .map(([key, value]) => `
      <div class="key-value-row">
        <input type="text" class="key-value-input key" value="${key}" placeholder="Key">
        <input type="text" class="key-value-input" value="${value}" placeholder="Value">
        <div class="key-value-actions">
          <button onclick="removeUrlEncodedField('${key}')" class="btn btn-icon btn-sm">
            <svg class="icon icon-sm">
              <use xlink:href="#icon-trash"></use>
            </svg>
          </button>
        </div>
      </div>
    `).join('');
}

function initializeParamsUI() {
  const paramsContainer = document.getElementById('queryParams');
  if (!paramsContainer) return;
  
  paramsContainer.innerHTML = `
    <div class="form-section">
      <div class="form-section-title">Query Parameters</div>
      <div id="paramsList" class="key-value-pairs">
        ${generateParamsFields()}
      </div>
      <button onclick="addParamField()" class="btn btn-outline btn-sm" style="margin-top: 8px;">
        Add Parameter
      </button>
    </div>
  `;
}

function generateParamsFields() {
  if (!state.currentRequest.queryParams || Object.keys(state.currentRequest.queryParams).length === 0) {
    return '<div class="empty-state"><div class="empty-state-text">No query parameters</div></div>';
  }
  
  return Object.entries(state.currentRequest.queryParams)
    .map(([key, value]) => `
      <div class="key-value-row">
        <input type="text" class="key-value-input key" value="${key}" placeholder="Key" oninput="updateQueryParam('${key}', this.value, 'key')">
        <input type="text" class="key-value-input" value="${value}" placeholder="Value" oninput="updateQueryParam('${key}', this.value, 'value')">
        <div class="key-value-actions">
          <button onclick="removeParamField('${key}')" class="btn btn-icon btn-sm">
            <svg class="icon icon-sm">
              <use xlink:href="#icon-trash"></use>
            </svg>
          </button>
        </div>
      </div>
    `).join('');
}

function initializeHeadersUI() {
  const headersContainer = document.getElementById('headersList');
  if (!headersContainer) return;
  
  headersContainer.innerHTML = `
    <div class="form-section">
      <div class="form-section-title">Headers</div>
      <div id="headersKeyValueList" class="key-value-pairs">
        ${generateHeadersFields()}
      </div>
      <button onclick="addHeaderField()" class="btn btn-outline btn-sm" style="margin-top: 8px;">
        Add Header
      </button>
    </div>
  `;
}

function generateHeadersFields() {
  if (!state.currentRequest.headers || Object.keys(state.currentRequest.headers).length === 0) {
    return '<div class="empty-state"><div class="empty-state-text">No custom headers</div></div>';
  }
  
  return Object.entries(state.currentRequest.headers)
    .map(([key, value]) => `
      <div class="key-value-row">
        <input type="text" class="key-value-input key" value="${key}" placeholder="Header name" oninput="updateHeader('${key}', this.value, 'key')">
        <input type="text" class="key-value-input" value="${value}" placeholder="Header value" oninput="updateHeader('${key}', this.value, 'value')">
        <div class="key-value-actions">
          <button onclick="removeHeader('${key}')" class="btn btn-icon btn-sm">
            <svg class="icon icon-sm">
              <use xlink:href="#icon-trash"></use>
            </svg>
          </button>
        </div>
      </div>
    `).join('');
}

function initializePreRequestScript() {
  const preRequestScript = document.getElementById('preRequestScript');
  if (preRequestScript) {
    preRequestScript.value = state.currentRequest.preRequestScript || '';
    preRequestScript.addEventListener('input', () => {
      state.currentRequest.preRequestScript = preRequestScript.value;
    });
  }
}

function setupContextMenus() {
  // Add context menu for history items
  document.addEventListener('contextmenu', (e) => {
    const historyItem = e.target.closest('.history-item');
    if (historyItem) {
      e.preventDefault();
      showContextMenu(e.pageX, e.pageY, [
        { label: 'Load Request', action: () => loadFromHistory(historyItem.dataset.id) },
        { label: 'Duplicate', action: () => duplicateHistoryItem(historyItem.dataset.id) },
        { type: 'divider' },
        { label: 'Delete', action: () => deleteHistoryItem(historyItem.dataset.id) }
      ]);
    }
  });

  // Close context menu on click elsewhere
  document.addEventListener('click', () => {
    const contextMenu = document.querySelector('.context-menu');
    if (contextMenu) {
      contextMenu.remove();
    }
  });
}

function showContextMenu(x, y, items) {
  const contextMenu = document.createElement('div');
  contextMenu.className = 'context-menu';
  contextMenu.style.left = x + 'px';
  contextMenu.style.top = y + 'px';
  
  items.forEach(item => {
    if (item.type === 'divider') {
      const divider = document.createElement('div');
      divider.className = 'context-menu-divider';
      contextMenu.appendChild(divider);
    } else {
      const menuItem = document.createElement('div');
      menuItem.className = 'context-menu-item';
      menuItem.textContent = item.label;
      menuItem.addEventListener('click', item.action);
      contextMenu.appendChild(menuItem);
    }
  });
  
  document.body.appendChild(contextMenu);
}

function loadData() {
  vscode.postMessage({ type: 'getHistory' });
  vscode.postMessage({ type: 'getCollections' });
  vscode.postMessage({ type: 'getEnvironments' });
}

async function sendRequest() {
  // Update state from UI
  updateCurrentRequest();

  // Show loading state
  setLoadingState(true);

  // Execute pre-request script if exists
  if (state.currentRequest.preRequestScript) {
    try {
      executePreRequestScript(state.currentRequest.preRequestScript);
    } catch (error) {
      showToast(`Pre-request script error: ${error.message}`, 'error');
    }
  }

  // Send to extension
  vscode.postMessage({
    type: 'sendRequest',
    name: state.requestName,
    ...state.currentRequest
  });
}

function setLoadingState(loading) {
  const sendButton = document.getElementById('sendRequest');
  const responseBody = document.getElementById('responseBody');
  
  if (loading) {
    sendButton.classList.add('loading');
    sendButton.disabled = true;
    if (responseBody) {
      responseBody.textContent = 'Sending request...';
      responseBody.classList.add('loading');
    }
  } else {
    sendButton.classList.remove('loading');
    sendButton.disabled = false;
    if (responseBody) {
      responseBody.classList.remove('loading');
    }
  }
}

function updateCurrentRequest() {
  // Get basic request data
  state.currentRequest.method = elements.method ? elements.method.value : 'GET';
  state.currentRequest.url = elements.url ? elements.url.value : '';
  state.currentRequest.bodyType = elements.bodyType ? elements.bodyType.value : 'raw';
  
  // Get body based on type
  state.currentRequest.body = getBodyFromUI();
  
  // Get authentication
  state.currentRequest.auth = getAuthFromUI();
  
  // Get headers from key-value pairs
  state.currentRequest.headers = getHeadersFromUI();
  
  // Get query parameters
  state.currentRequest.queryParams = getParamsFromUI();
  
  // Get form data if applicable
  if (state.currentRequest.bodyType === 'form-data') {
    state.currentRequest.formData = getFormDataFromUI();
  }
  
  if (state.currentRequest.bodyType === 'x-www-form-urlencoded') {
    state.currentRequest.urlEncoded = getUrlEncodedFromUI();
  }
  
  if (state.currentRequest.bodyType === 'graphql') {
    const query = document.getElementById('graphqlQuery')?.value || '';
    const variables = document.getElementById('graphqlVariables')?.value || '';
    state.currentRequest.graphqlQuery = query;
    state.currentRequest.graphqlVariables = variables;
    state.currentRequest.body = JSON.stringify({
      query,
      variables: variables ? JSON.parse(variables) : {}
    });
  }
}

function getBodyFromUI() {
  const bodyTextarea = document.getElementById('bodyTextarea');
  return bodyTextarea ? bodyTextarea.value : '';
}

function getAuthFromUI() {
  const type = elements.authType ? elements.authType.value : 'none';
  const auth = { type };

  switch (type) {
    case 'bearer':
      const bearerToken = document.getElementById('bearerToken');
      auth.token = bearerToken ? bearerToken.value : '';
      break;
    case 'basic':
      const basicUser = document.getElementById('basicUser');
      const basicPass = document.getElementById('basicPass');
      auth.username = basicUser ? basicUser.value : '';
      auth.password = basicPass ? basicPass.value : '';
      break;
    case 'apiKey':
      const apiKeyName = document.getElementById('apiKeyName');
      const apiKeyValue = document.getElementById('apiKeyValue');
      const apiKeyLocation = document.getElementById('apiKeyLocation');
      auth.apiKeyName = apiKeyName ? apiKeyName.value : '';
      auth.apiKey = apiKeyValue ? apiKeyValue.value : '';
      auth.apiKeyLocation = apiKeyLocation ? apiKeyLocation.value : 'header';
      break;
    case 'oauth2':
      const oauth2ClientId = document.getElementById('oauth2ClientId');
      const oauth2ClientSecret = document.getElementById('oauth2ClientSecret');
      const oauth2TokenUrl = document.getElementById('oauth2TokenUrl');
      const oauth2AccessToken = document.getElementById('oauth2AccessToken');
      auth.clientId = oauth2ClientId ? oauth2ClientId.value : '';
      auth.clientSecret = oauth2ClientSecret ? oauth2ClientSecret.value : '';
      auth.tokenUrl = oauth2TokenUrl ? oauth2TokenUrl.value : '';
      auth.accessToken = oauth2AccessToken ? oauth2AccessToken.value : '';
      break;
    case 'oauth1':
      const oauth1ConsumerKey = document.getElementById('oauth1ConsumerKey');
      const oauth1ConsumerSecret = document.getElementById('oauth1ConsumerSecret');
      const oauth1AccessToken = document.getElementById('oauth1AccessToken');
      const oauth1AccessTokenSecret = document.getElementById('oauth1AccessTokenSecret');
      auth.consumerKey = oauth1ConsumerKey ? oauth1ConsumerKey.value : '';
      auth.consumerSecret = oauth1ConsumerSecret ? oauth1ConsumerSecret.value : '';
      auth.accessToken = oauth1AccessToken ? oauth1AccessToken.value : '';
      auth.accessTokenSecret = oauth1AccessTokenSecret ? oauth1AccessTokenSecret.value : '';
      break;
  }

  return auth;
}

function getHeadersFromUI() {
  const headers = {};
  const headerRows = document.querySelectorAll('#headersKeyValueList .key-value-row');
  
  headerRows.forEach(row => {
    const keyInput = row.querySelector('.key');
    const valueInput = row.querySelector('.key-value-input:not(.key)');
    
    if (keyInput && valueInput && keyInput.value.trim()) {
      headers[keyInput.value.trim()] = valueInput.value;
    }
  });
  
  return headers;
}

function getParamsFromUI() {
  const params = {};
  const paramRows = document.querySelectorAll('#paramsList .key-value-row');
  
  paramRows.forEach(row => {
    const keyInput = row.querySelector('.key');
    const valueInput = row.querySelector('.key-value-input:not(.key)');
    
    if (keyInput && valueInput && keyInput.value.trim()) {
      params[keyInput.value.trim()] = valueInput.value;
    }
  });
  
  return params;
}

function getFormDataFromUI() {
  const formData = {};
  const formRows = document.querySelectorAll('#formDataList .key-value-row');
  
  formRows.forEach(row => {
    const keyInput = row.querySelector('.key');
    const valueInput = row.querySelector('.key-value-input:not(.key)');
    
    if (keyInput && valueInput && keyInput.value.trim()) {
      formData[keyInput.value.trim()] = valueInput.value;
    }
  });
  
  return formData;
}

function getUrlEncodedFromUI() {
  const urlEncoded = {};
  const urlRows = document.querySelectorAll('#urlEncodedList .key-value-row');
  
  urlRows.forEach(row => {
    const keyInput = row.querySelector('.key');
    const valueInput = row.querySelector('.key-value-input:not(.key)');
    
    if (keyInput && valueInput && keyInput.value.trim()) {
      urlEncoded[keyInput.value.trim()] = valueInput.value;
    }
  });
  
  return urlEncoded;
}

function saveRequest() {
  const collectionSelect = document.getElementById('collectionSelect');
  let collectionId = collectionSelect ? collectionSelect.value : null;
  
  if (!collectionId) {
    // Prompt to select or create collection
    showCollectionDialog();
    return;
  }
  
  vscode.postMessage({
    type: 'saveToCollection',
    collectionId,
    name: state.requestName,
    request: state.currentRequest
  });
}

function showCollectionDialog() {
  const dialog = document.createElement('div');
  dialog.className = 'dialog';
  dialog.innerHTML = `
    <div class="dialog-content">
      <div class="dialog-header">Save Request</div>
      <div class="dialog-body">
        <div class="form-section">
          <div class="form-section-title">Select Collection</div>
          <select id="saveCollectionSelect" class="form-control">
            <option value="">-- Select Collection --</option>
            ${state.collections.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-section" style="margin-top: 12px;">
          <div class="form-section-title">Or Create New Collection</div>
          <input type="text" id="newCollectionName" class="form-control" placeholder="New collection name">
        </div>
      </div>
      <div class="dialog-footer">
        <button id="cancelSave" class="btn btn-outline">Cancel</button>
        <button id="confirmSave" class="btn btn-primary">Save</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(dialog);
  
  document.getElementById('cancelSave').addEventListener('click', () => dialog.remove());
  document.getElementById('confirmSave').addEventListener('click', () => {
    const select = document.getElementById('saveCollectionSelect');
    const newName = document.getElementById('newCollectionName').value;
    
    if (select.value) {
      vscode.postMessage({
        type: 'saveToCollection',
        collectionId: select.value,
        name: state.requestName,
        request: state.currentRequest
      });
    } else if (newName) {
      vscode.postMessage({
        type: 'createCollection',
        name: newName,
        request: state.currentRequest,
        requestName: state.requestName
      });
    }
    
    dialog.remove();
  });
}

function generateCode() {
  const languages = ['javascript', 'python', 'curl', 'go', 'java', 'csharp', 'php', 'ruby'];
  
  const dialog = document.createElement('div');
  dialog.className = 'dialog';
  dialog.innerHTML = `
    <div class="dialog-content">
      <div class="dialog-header">Generate Code Snippet</div>
      <div class="dialog-body">
        <div class="form-section">
          <div class="form-section-title">Select Language</div>
          <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px;">
            ${languages.map(lang => `
              <button class="btn btn-outline language-btn" data-lang="${lang}">
                ${lang.charAt(0).toUpperCase() + lang.slice(1)}
              </button>
            `).join('')}
          </div>
        </div>
      </div>
      <div class="dialog-footer">
        <button id="cancelGenerate" class="btn btn-outline">Cancel</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(dialog);
  
  dialog.querySelectorAll('.language-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const language = btn.dataset.lang;
      vscode.postMessage({
        type: 'generateCode',
        language,
        ...state.currentRequest
      });
      dialog.remove();
    });
  });
  
  document.getElementById('cancelGenerate').addEventListener('click', () => dialog.remove());
}

function createNewCollection() {
  const name = prompt('Enter collection name:');
  if (name) {
    vscode.postMessage({
      type: 'createCollection',
      name
    });
  }
}

function loadHistory() {
  vscode.postMessage({ type: 'getHistory' });
}

function createNewEnvironment() {
  const name = prompt('Enter environment name:');
  if (name) {
    vscode.postMessage({
      type: 'createEnvironment',
      name
    });
  }
}

function connectWebSocket() {
  const wsUrl = document.getElementById('wsUrl');
  if (wsUrl && wsUrl.value) {
    vscode.postMessage({
      type: 'wsConnect',
      url: wsUrl.value
    });
    updateWebSocketStatus('connecting');
  }
}

function disconnectWebSocket() {
  vscode.postMessage({
    type: 'wsDisconnect'
  });
  updateWebSocketStatus('disconnected');
}

function sendWebSocketMessage() {
  const wsMessage = document.getElementById('wsMessage');
  if (wsMessage && wsMessage.value) {
    vscode.postMessage({
      type: 'wsSend',
      data: wsMessage.value
    });
    addWebSocketMessage('send', wsMessage.value);
    wsMessage.value = '';
  }
}

function updateWebSocketStatus(status) {
  const indicator = document.querySelector('.status-indicator');
  const connectBtn = document.getElementById('wsConnect');
  const disconnectBtn = document.getElementById('wsDisconnect');
  
  if (indicator) {
    indicator.className = `status-indicator ${status}`;
  }
  
  if (connectBtn) connectBtn.disabled = status === 'connected' || status === 'connecting';
  if (disconnectBtn) disconnectBtn.disabled = status !== 'connected';
}

function addWebSocketMessage(type, data) {
  const wsMessages = document.getElementById('wsMessages');
  if (!wsMessages) return;
  
  const messageDiv = document.createElement('div');
  messageDiv.className = `ws-message ${type}`;
  messageDiv.innerHTML = `
    <span class="ws-timestamp">${new Date().toLocaleTimeString()}</span>
    <span class="ws-data">${type === 'send' ? '→' : '←'} ${data}</span>
  `;
  
  wsMessages.appendChild(messageDiv);
  wsMessages.scrollTop = wsMessages.scrollHeight;
}

// Global utility functions
window.formatJSON = function() {
  const textarea = document.getElementById('bodyTextarea');
  if (!textarea) return;
  
  try {
    const parsed = JSON.parse(textarea.value);
    textarea.value = JSON.stringify(parsed, null, 2);
  } catch (error) {
    showToast('Invalid JSON', 'error');
  }
};

window.minifyJSON = function() {
  const textarea = document.getElementById('bodyTextarea');
  if (!textarea) return;
  
  try {
    const parsed = JSON.parse(textarea.value);
    textarea.value = JSON.stringify(parsed);
  } catch (error) {
    showToast('Invalid JSON', 'error');
  }
};

window.addParamField = function() {
  const paramsList = document.getElementById('paramsList');
  if (!paramsList) return;
  
  const row = document.createElement('div');
  row.className = 'key-value-row';
  row.innerHTML = `
    <input type="text" class="key-value-input key" placeholder="Key">
    <input type="text" class="key-value-input" placeholder="Value">
    <div class="key-value-actions">
      <button onclick="this.parentElement.parentElement.remove()" class="btn btn-icon btn-sm">
        <svg class="icon icon-sm">
          <use xlink:href="#icon-trash"></use>
        </svg>
      </button>
    </div>
  `;
  
  paramsList.appendChild(row);
};

window.addHeaderField = function() {
  const headersList = document.getElementById('headersKeyValueList');
  if (!headersList) return;
  
  const row = document.createElement('div');
  row.className = 'key-value-row';
  row.innerHTML = `
    <input type="text" class="key-value-input key" placeholder="Header name">
    <input type="text" class="key-value-input" placeholder="Header value">
    <div class="key-value-actions">
      <button onclick="this.parentElement.parentElement.remove()" class="btn btn-icon btn-sm">
        <svg class="icon icon-sm">
          <use xlink:href="#icon-trash"></use>
        </svg>
      </button>
    </div>
  `;
  
  headersList.appendChild(row);
};

window.addFormField = function() {
  const formDataList = document.getElementById('formDataList');
  if (!formDataList) return;
  
  const row = document.createElement('div');
  row.className = 'key-value-row';
  row.innerHTML = `
    <input type="text" class="key-value-input key" placeholder="Key">
    <input type="text" class="key-value-input" placeholder="Value">
    <div class="key-value-actions">
      <button onclick="this.parentElement.parentElement.remove()" class="btn btn-icon btn-sm">
        <svg class="icon icon-sm">
          <use xlink:href="#icon-trash"></use>
        </svg>
      </button>
    </div>
  `;
  
  formDataList.appendChild(row);
};

window.addUrlEncodedField = function() {
  const urlEncodedList = document.getElementById('urlEncodedList');
  if (!urlEncodedList) return;
  
  const row = document.createElement('div');
  row.className = 'key-value-row';
  row.innerHTML = `
    <input type="text" class="key-value-input key" placeholder="Key">
    <input type="text" class="key-value-input" placeholder="Value">
    <div class="key-value-actions">
      <button onclick="this.parentElement.parentElement.remove()" class="btn btn-icon btn-sm">
        <svg class="icon icon-sm">
          <use xlink:href="#icon-trash"></use>
        </svg>
      </button>
    </div>
  `;
  
  urlEncodedList.appendChild(row);
};

window.updateQueryParam = function(oldKey, newValue, type) {
  if (type === 'key') {
    // Update key name
    if (state.currentRequest.queryParams[oldKey] !== undefined) {
      state.currentRequest.queryParams[newValue] = state.currentRequest.queryParams[oldKey];
      delete state.currentRequest.queryParams[oldKey];
    }
  } else {
    // Update value
    state.currentRequest.queryParams[oldKey] = newValue;
  }
};

window.updateHeader = function(oldKey, newValue, type) {
  if (type === 'key') {
    // Update key name
    if (state.currentRequest.headers[oldKey] !== undefined) {
      state.currentRequest.headers[newValue] = state.currentRequest.headers[oldKey];
      delete state.currentRequest.headers[oldKey];
    }
  } else {
    // Update value
    state.currentRequest.headers[oldKey] = newValue;
  }
};

window.removeParamField = function(key) {
  if (state.currentRequest.queryParams[key]) {
    delete state.currentRequest.queryParams[key];
    initializeParamsUI();
  }
};

window.removeHeader = function(key) {
  if (state.currentRequest.headers[key]) {
    delete state.currentRequest.headers[key];
    initializeHeadersUI();
  }
};

window.removeFormField = function(key) {
  if (state.currentRequest.formData && state.currentRequest.formData[key]) {
    delete state.currentRequest.formData[key];
    updateBodyUI();
  }
};

window.removeUrlEncodedField = function(key) {
  if (state.currentRequest.urlEncoded && state.currentRequest.urlEncoded[key]) {
    delete state.currentRequest.urlEncoded[key];
    updateBodyUI();
  }
};

// Handle messages from extension
window.addEventListener('message', event => {
  const message = event.data;

  switch (message.type) {
    case 'response':
      handleResponse(message);
      break;
    case 'history':
      displayHistory(message.items);
      break;
    case 'collections':
      displayCollections(message.collections);
      break;
    case 'environments':
      displayEnvironments(message.environments, message.activeId);
      break;
    case 'wsMessage':
      handleWebSocketMessage(message);
      break;
    case 'oauthToken':
      handleOAuthToken(message);
      break;
    case 'codeGenerated':
      showCode(message.code);
      break;
    case 'collectionCreated':
      showToast('Collection created successfully', 'success');
      loadData();
      break;
    case 'environmentCreated':
      showToast('Environment created successfully', 'success');
      loadData();
      break;
    case 'requestSaved':
      showToast('Request saved to collection', 'success');
      break;
    case 'error':
      showError(message.message);
      break;
  }
});

function handleResponse(response) {
  setLoadingState(false);
  state.response = response;
  
  // Update response info
  if (elements.responseStatus) {
    elements.responseStatus.innerHTML = `
      Status: <span class="status-badge ${response.status >= 200 && response.status < 300 ? 'success' : 'error'}">
        ${response.status} ${getStatusText(response.status)}
      </span>
    `;
  }
  
  if (elements.responseTime) {
    elements.responseTime.textContent = `Time: ${response.duration}ms`;
  }
  
  if (elements.responseSize) {
    const sizeKB = (response.size / 1024).toFixed(2);
    elements.responseSize.textContent = `Size: ${sizeKB} KB`;
  }
  
  // Display response body
  displayResponseBody(response);
  
  // Update response headers if needed
  if (activeResponseTab === 'headers' && response.headers) {
    const responseHeaders = document.getElementById('responseHeaders');
    if (responseHeaders) {
      responseHeaders.textContent = formatHeaders(response.headers);
    }
  }
}

function getStatusText(status) {
  const statusTexts = {
    200: 'OK',
    201: 'Created',
    204: 'No Content',
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    500: 'Internal Server Error',
    502: 'Bad Gateway',
    503: 'Service Unavailable'
  };
  
  return statusTexts[status] || '';
}

function displayResponseBody(response) {
  if (!elements.responseBody) return;
  
  try {
    // Try to parse as JSON
    const json = JSON.parse(response.body);
    const formatted = JSON.stringify(json, null, 2);
    elements.responseBody.textContent = formatted;
    applyJSONSyntaxHighlighting(elements.responseBody);
  } catch (e) {
    // Not JSON, display as text
    elements.responseBody.textContent = response.body;
    
    // Check if it's XML or HTML
    if (response.body.trim().startsWith('<')) {
      elements.responseBody.classList.add('xml');
    } else {
      elements.responseBody.classList.remove('xml');
    }
  }
}

function applyJSONSyntaxHighlighting(element) {
  const text = element.textContent;
  let highlighted = text
    .replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?)/g, function(match) {
      let cls = 'json-string';
      if (/:$/.test(match)) {
        cls = 'json-key';
      }
      return '<span class="' + cls + '">' + match + '</span>';
    })
    .replace(/\b(true|false)\b/g, '<span class="json-boolean">$1</span>')
    .replace(/\b(null)\b/g, '<span class="json-null">$1</span>')
    .replace(/\b-?\d+(\.\d+)?([eE][+-]?\d+)?\b/g, '<span class="json-number">$&</span>');
  
  element.innerHTML = highlighted;
}

function displayHistory(items) {
  state.history = items;
  if (!elements.historyList) return;
  
  if (items.length === 0) {
    elements.historyList.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📜</div>
        <div class="empty-state-text">No request history</div>
      </div>
    `;
    return;
  }
  
  let html = '<div class="section-content">';
  
  items.forEach(item => {
    const timeAgo = getTimeAgo(item.timestamp);
    html += `
      <div class="section-item" data-id="${item.id}">
        <span class="method-badge ${item.method.toLowerCase()}">${item.method}</span>
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            ${item.url}
          </div>
          <div style="font-size: 11px; color: var(--text-muted);">
            ${timeAgo}
          </div>
        </div>
        ${item.status ? `
          <span class="badge ${item.status >= 200 && item.status < 300 ? 'badge-success' : 'badge-danger'}">
            ${item.status}
          </span>
        ` : ''}
      </div>
    `;
  });
  
  html += '</div>';
  elements.historyList.innerHTML = html;
  
  // Add click listeners
  document.querySelectorAll('.section-item').forEach(item => {
    item.addEventListener('click', () => loadFromHistory(item.dataset.id));
  });
}

function getTimeAgo(timestamp) {
  const now = Date.now();
  const diff = now - timestamp;
  
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

function displayCollections(collections) {
  state.collections = collections;
  if (!elements.collectionsList) return;
  
  if (collections.length === 0) {
    elements.collectionsList.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📁</div>
        <div class="empty-state-text">No collections</div>
        <button id="createFirstCollection" class="btn btn-primary btn-sm" style="margin-top: 8px;">
          Create First Collection
        </button>
      </div>
    `;
    
    document.getElementById('createFirstCollection')?.addEventListener('click', createNewCollection);
    return;
  }
  
  let html = '<div class="section-content">';
  
  collections.forEach(collection => {
    const itemCount = collection.items ? collection.items.length : 0;
    html += `
      <div class="section-item" data-id="${collection.id}">
        <svg class="icon" style="stroke: var(--text-muted);">
          <use xlink:href="#icon-folder"></use>
        </svg>
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            ${collection.name}
          </div>
          <div style="font-size: 11px; color: var(--text-muted);">
            ${itemCount} ${itemCount === 1 ? 'request' : 'requests'}
          </div>
        </div>
      </div>
    `;
  });
  
  html += '</div>';
  elements.collectionsList.innerHTML = html;
  
  // Add click listeners
  document.querySelectorAll('.section-item').forEach(item => {
    item.addEventListener('click', () => loadCollection(item.dataset.id));
  });
}

function displayEnvironments(environments, activeId) {
  state.environments = environments;
  state.activeEnvironment = activeId;
  if (!elements.environmentsList) return;
  
  if (environments.length === 0) {
    elements.environmentsList.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🌐</div>
        <div class="empty-state-text">No environments</div>
        <button id="createFirstEnvironment" class="btn btn-primary btn-sm" style="margin-top: 8px;">
          Create First Environment
        </button>
      </div>
    `;
    
    document.getElementById('createFirstEnvironment')?.addEventListener('click', createNewEnvironment);
    return;
  }
  
  let html = '<div class="section-content">';
  
  environments.forEach(env => {
    const isActive = env.id === activeId;
    const varCount = Object.keys(env.variables || {}).length;
    html += `
      <div class="section-item ${isActive ? 'active' : ''}" data-id="${env.id}">
        <svg class="icon" style="stroke: ${isActive ? 'var(--primary-color)' : 'var(--text-muted)'};">
          <use xlink:href="#icon-globe"></use>
        </svg>
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            ${env.name}
            ${isActive ? ' <span class="badge badge-primary" style="margin-left: 4px;">Active</span>' : ''}
          </div>
          <div style="font-size: 11px; color: var(--text-muted);">
            ${varCount} ${varCount === 1 ? 'variable' : 'variables'}
          </div>
        </div>
      </div>
    `;
  });
  
  html += '</div>';
  elements.environmentsList.innerHTML = html;
  
  // Add click listeners
  document.querySelectorAll('.section-item').forEach(item => {
    item.addEventListener('click', () => {
      const envId = item.dataset.id;
      setActiveEnvironment(envId);
    });
  });
}
function setActiveEnvironment(id) {
  vscode.postMessage({
    type: 'setActiveEnvironment',
    id
  });
}

function handleWebSocketMessage(message) {
  if (message.type === 'connect') {
    updateWebSocketStatus('connected');
    addWebSocketMessage('system', 'Connected to WebSocket');
  } else if (message.type === 'disconnect') {
    updateWebSocketStatus('disconnected');
    addWebSocketMessage('system', 'Disconnected from WebSocket');
  } else if (message.type === 'message') {
    addWebSocketMessage('receive', message.data);
  } else if (message.type === 'error') {
    addWebSocketMessage('error', message.data || 'WebSocket error');
  }
}

function handleOAuthToken(response) {
  if (response.accessToken) {
    const accessTokenInput = document.getElementById('oauth2AccessToken');
    if (accessTokenInput) {
      accessTokenInput.value = response.accessToken;
      showToast('Access token obtained successfully', 'success');
    }
  } else {
    showToast('Failed to get access token', 'error');
  }
}

function showCode(code) {
  const dialog = document.createElement('div');
  dialog.className = 'dialog';
  dialog.innerHTML = `
    <div class="dialog-content" style="max-width: 800px; max-height: 600px;">
      <div class="dialog-header">Generated Code</div>
      <div class="dialog-body" style="padding: 0;">
        <textarea id="generatedCode" class="body-textarea" style="height: 400px; border: none; border-radius: 0;">${code}</textarea>
      </div>
      <div class="dialog-footer">
        <button id="copyCode" class="btn btn-primary">
          <svg class="icon">
            <use xlink:href="#icon-copy"></use>
          </svg>
          Copy
        </button>
        <button id="closeCode" class="btn btn-outline">Close</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(dialog);
  
  document.getElementById('copyCode').addEventListener('click', () => {
    const textarea = document.getElementById('generatedCode');
    textarea.select();
    document.execCommand('copy');
    showToast('Code copied to clipboard', 'success');
  });
  
  document.getElementById('closeCode').addEventListener('click', () => dialog.remove());
}

function showError(message) {
  setLoadingState(false);
  showToast(message, 'error');
  
  if (elements.responseBody) {
    elements.responseBody.textContent = `Error: ${message}`;
  }
}

function showToast(message, type = 'info') {
  // Remove existing toasts
  document.querySelectorAll('.toast').forEach(toast => toast.remove());
  
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <div style="display: flex; align-items: center; gap: 8px;">
      <svg class="icon">
        <use xlink:href="${getToastIcon(type)}"></use>
      </svg>
      <span>${message}</span>
    </div>
  `;
  
  document.body.appendChild(toast);
  
  // Auto remove after 3 seconds
  setTimeout(() => {
    toast.remove();
  }, 3000);
}

function getToastIcon(type) {
  switch(type) {
    case 'success': return '#icon-check';
    case 'error': return '#icon-x';
    case 'warning': return '#icon-alert';
    default: return '#icon-info';
  }
}

// Add SVG icons for toast notifications
function addToastIcons() {
  const icons = document.createElement('svg');
  icons.style.display = 'none';
  icons.innerHTML = `
    <defs>
      <symbol id="icon-check" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></symbol>
      <symbol id="icon-x" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></symbol>
      <symbol id="icon-alert" viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></symbol>
      <symbol id="icon-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></symbol>
    </defs>
  `;
  document.body.appendChild(icons);
}

function executePreRequestScript(script) {
  // Create a safe execution context
  const context = {
    pm: {
      request: state.currentRequest,
      variables: {
        set: (key, value) => {
          // Store variables for use in request
          if (!state.currentRequest.variables) {
            state.currentRequest.variables = {};
          }
          state.currentRequest.variables[key] = value;
        },
        get: (key) => {
          return state.currentRequest.variables?.[key];
        }
      }
    },
    console: {
      log: (...args) => console.log('[Pre-request]', ...args),
      error: (...args) => console.error('[Pre-request]', ...args)
    }
  };
  
  try {
    // Create a function from the script
    const fn = new Function('pm', 'console', script);
    fn(context.pm, context.console);
  } catch (error) {
    console.error('Pre-request script error:', error);
    throw error;
  }
}

// Initialize toast icons when DOM loads
document.addEventListener('DOMContentLoaded', addToastIcons);

// Also add the missing functions for collection and environment management
function loadCollection(collectionId) {
  vscode.postMessage({
    type: 'loadCollection',
    id: collectionId
  });
}

function duplicateHistoryItem(historyId) {
  const item = state.history.find(h => h.id === historyId);
  if (item) {
    // Load item into UI as a new request
    elements.method.value = item.method;
    elements.url.value = item.url;
    elements.authType.value = item.auth.type;
    state.currentRequest = { ...item };
    state.requestName = `${item.method} ${new URL(item.url).pathname} (Copy)`;
    if (elements.requestName) {
      elements.requestName.value = state.requestName;
    }
    updateAuthUI(item.auth.type);
    updateBodyUI();
    showToast('Request duplicated', 'success');
  }
}

function deleteHistoryItem(historyId) {
  if (confirm('Delete this history item?')) {
    vscode.postMessage({
      type: 'deleteHistory',
      id: historyId
    });
  }
}

// Add context menu for environments
document.addEventListener('contextmenu', (e) => {
  const envItem = e.target.closest('.section-item[data-id]');
  const envSection = document.getElementById('environmentsList')?.contains(envItem);
  
  if (envItem && envSection) {
    e.preventDefault();
    const envId = envItem.dataset.id;
    const env = state.environments.find(e => e.id === envId);
    
    showContextMenu(e.pageX, e.pageY, [
      { 
        label: 'Set as Active', 
        action: () => setActiveEnvironment(envId) 
      },
      { 
        label: 'Edit Variables', 
        action: () => editEnvironmentVariables(env) 
      },
      { 
        label: 'Duplicate', 
        action: () => duplicateEnvironment(env) 
      },
      { type: 'divider' },
      { 
        label: 'Delete', 
        action: () => deleteEnvironment(envId) 
      }
    ]);
  }
});

function editEnvironmentVariables(env) {
  const dialog = document.createElement('div');
  dialog.className = 'dialog';
  
  let variablesHtml = '';
  if (env.variables) {
    Object.entries(env.variables).forEach(([key, value]) => {
      variablesHtml += `
        <div class="key-value-row">
          <input type="text" class="key-value-input key" value="${key}" placeholder="Variable name">
          <input type="text" class="key-value-input" value="${value}" placeholder="Value">
          <div class="key-value-actions">
            <button onclick="this.parentElement.parentElement.remove()" class="btn btn-icon btn-sm">
              <svg class="icon icon-sm">
                <use xlink:href="#icon-trash"></use>
              </svg>
            </button>
          </div>
        </div>
      `;
    });
  }
  
  dialog.innerHTML = `
    <div class="dialog-content" style="min-width: 500px;">
      <div class="dialog-header">Edit Environment: ${env.name}</div>
      <div class="dialog-body">
        <div class="form-section">
          <div class="form-section-title">Environment Name</div>
          <input type="text" id="envName" class="form-control" value="${env.name}">
        </div>
        <div class="form-section" style="margin-top: 16px;">
          <div class="form-section-title">Variables</div>
          <div id="envVariablesList" class="key-value-pairs">
            ${variablesHtml || '<div class="empty-state"><div class="empty-state-text">No variables</div></div>'}
          </div>
          <button onclick="addEnvironmentVariable()" class="btn btn-outline btn-sm" style="margin-top: 8px;">
            Add Variable
          </button>
        </div>
      </div>
      <div class="dialog-footer">
        <button id="cancelEnvEdit" class="btn btn-outline">Cancel</button>
        <button id="saveEnv" class="btn btn-primary">Save</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(dialog);
  
  document.getElementById('cancelEnvEdit').addEventListener('click', () => dialog.remove());
  document.getElementById('saveEnv').addEventListener('click', () => {
    const name = document.getElementById('envName').value;
    const variables = {};
    
    document.querySelectorAll('#envVariablesList .key-value-row').forEach(row => {
      const keyInput = row.querySelector('.key');
      const valueInput = row.querySelector('.key-value-input:not(.key)');
      if (keyInput.value.trim()) {
        variables[keyInput.value.trim()] = valueInput.value;
      }
    });
    
    vscode.postMessage({
      type: 'saveEnvironment',
      environment: {
        ...env,
        name,
        variables
      }
    });
    
    dialog.remove();
  });
}

window.addEnvironmentVariable = function() {
  const envVariablesList = document.getElementById('envVariablesList');
  if (!envVariablesList) return;
  
  const row = document.createElement('div');
  row.className = 'key-value-row';
  row.innerHTML = `
    <input type="text" class="key-value-input key" placeholder="Variable name">
    <input type="text" class="key-value-input" placeholder="Value">
    <div class="key-value-actions">
      <button onclick="this.parentElement.parentElement.remove()" class="btn btn-icon btn-sm">
        <svg class="icon icon-sm">
          <use xlink:href="#icon-trash"></use>
        </svg>
      </button>
    </div>
  `;
  
  envVariablesList.appendChild(row);
};

function duplicateEnvironment(env) {
  const name = prompt('Enter name for duplicated environment:', `${env.name} (Copy)`);
  if (name) {
    vscode.postMessage({
      type: 'duplicateEnvironment',
      originalId: env.id,
      name
    });
  }
}

function deleteEnvironment(envId) {
  if (confirm('Delete this environment?')) {
    vscode.postMessage({
      type: 'deleteEnvironment',
      id: envId
    });
  }
}

// Add similar context menu for collections
document.addEventListener('contextmenu', (e) => {
  const collectionItem = e.target.closest('.section-item[data-id]');
  const collectionSection = document.getElementById('collectionsList')?.contains(collectionItem);
  
  if (collectionItem && collectionSection) {
    e.preventDefault();
    const collectionId = collectionItem.dataset.id;
    const collection = state.collections.find(c => c.id === collectionId);
    
    showContextMenu(e.pageX, e.pageY, [
      { 
        label: 'Open', 
        action: () => loadCollection(collectionId) 
      },
      { 
        label: 'Export', 
        action: () => exportCollection(collection) 
      },
      { 
        label: 'Duplicate', 
        action: () => duplicateCollection(collection) 
      },
      { type: 'divider' },
      { 
        label: 'Delete', 
        action: () => deleteCollection(collectionId) 
      }
    ]);
  }
});

function exportCollection(collection) {
  const format = prompt('Export format (json or yaml):', 'json');
  if (format && ['json', 'yaml'].includes(format.toLowerCase())) {
    vscode.postMessage({
      type: 'exportCollection',
      id: collection.id,
      format: format.toLowerCase()
    });
  }
}

function duplicateCollection(collection) {
  const name = prompt('Enter name for duplicated collection:', `${collection.name} (Copy)`);
  if (name) {
    vscode.postMessage({
      type: 'duplicateCollection',
      originalId: collection.id,
      name
    });
  }
}

function deleteCollection(collectionId) {
  if (confirm('Delete this collection?')) {
    vscode.postMessage({
      type: 'deleteCollection',
      id: collectionId
    });
  }
}

// Add event listener for clear history button
const clearHistoryBtn = document.getElementById('clearHistory');
if (clearHistoryBtn) {
  clearHistoryBtn.addEventListener('click', () => {
    if (confirm('Clear all history?')) {
      vscode.postMessage({
        type: 'clearHistory'
      });
    }
  });
}

// Add event listener for import button
const importBtn = document.getElementById('importBtn');
if (importBtn) {
  importBtn.addEventListener('click', () => {
    const format = prompt('Import format (json or yaml):', 'json');
    if (format && ['json', 'yaml'].includes(format.toLowerCase())) {
      vscode.postMessage({
        type: 'importCollection',
        format: format.toLowerCase()
      });
    }
  });
}

// Add event listener for new request button
const newRequestBtn = document.getElementById('newRequest');
if (newRequestBtn) {
  newRequestBtn.addEventListener('click', () => {
    // Reset form to default values
    if (elements.requestName) {
      elements.requestName.value = 'New Request';
      state.requestName = 'New Request';
    }
    if (elements.method) elements.method.value = 'GET';
    if (elements.url) elements.url.value = '';
    if (elements.authType) {
      elements.authType.value = 'none';
      updateAuthUI('none');
    }
    if (elements.bodyType) {
      elements.bodyType.value = 'raw';
      updateBodyUI();
    }
    
    // Clear request state
    state.currentRequest = {
      method: 'GET',
      url: '',
      headers: {},
      body: '',
      auth: { type: 'none' },
      queryParams: {},
      bodyType: 'raw',
      tests: '',
      preRequestScript: ''
    };
    
    // Clear response
    if (elements.responseBody) {
      elements.responseBody.textContent = '';
    }
    if (elements.responseStatus) {
      elements.responseStatus.textContent = 'Status: -';
    }
    if (elements.responseTime) {
      elements.responseTime.textContent = 'Time: -';
    }
    if (elements.responseSize) {
      elements.responseSize.textContent = 'Size: -';
    }
    
    // Reset UI components
    initializeParamsUI();
    initializeHeadersUI();
    initializePreRequestScript();
    
    showToast('New request created', 'info');
  });
}

// Add event listener for copy response button
const copyResponseBtn = document.getElementById('copyResponse');
if (copyResponseBtn) {
  copyResponseBtn.addEventListener('click', () => {
    const responseBody = document.getElementById('responseBody');
    if (responseBody && responseBody.textContent) {
      navigator.clipboard.writeText(responseBody.textContent)
        .then(() => showToast('Response copied to clipboard', 'success'))
        .catch(err => showToast('Failed to copy response', 'error'));
    }
  });
}

// Add event listener for save response button
const saveResponseBtn = document.getElementById('saveResponse');
if (saveResponseBtn) {
  saveResponseBtn.addEventListener('click', () => {
    if (state.response && state.response.body) {
      const filename = prompt('Enter filename:', 'response.json');
      if (filename) {
        vscode.postMessage({
          type: 'saveResponse',
          filename,
          content: state.response.body
        });
      }
    }
  });
}

// Make sure to call initializeUI when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  initializeUI();
  loadData();
  setupEventListeners();
  setupContextMenus();
  addToastIcons(); // Make sure toast icons are added
});