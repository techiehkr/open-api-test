// src/providers/WebSocketProvider.ts
import { WebSocketMessage } from '../panel/types';

export class WebSocketProvider {
  private ws: WebSocket | null = null;
  private onMessageCallback: ((data: any) => void) | null = null;

  connect(url: string, onMessage: (data: any) => void) {
    this.onMessageCallback = onMessage;
    
    try {
      this.ws = new WebSocket(url);
      
      this.ws.onopen = () => {
        this.onMessageCallback?.({
          type: 'connect',
          message: 'Connected to WebSocket',
          timestamp: Date.now()
        });
      };

      this.ws.onmessage = (event) => {
        this.onMessageCallback?.({
          type: 'message',
          data: event.data,
          timestamp: Date.now()
        });
      };

      this.ws.onerror = (error) => {
        this.onMessageCallback?.({
          type: 'error',
          message: 'WebSocket error',
          error,
          timestamp: Date.now()
        });
      };

      this.ws.onclose = () => {
        this.onMessageCallback?.({
          type: 'disconnect',
          message: 'Disconnected from WebSocket',
          timestamp: Date.now()
        });
      };
    } catch (error) {
      this.onMessageCallback?.({
        type: 'error',
        message: 'Failed to connect',
        error,
        timestamp: Date.now()
      });
    }
  }

  send(data: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(typeof data === 'string' ? data : JSON.stringify(data));
      return true;
    }
    return false;
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.onMessageCallback = null;
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}