import * as net from 'net';
import { Message, MessageType } from '../types';

/**
 * NetworkManager handles TCP/IP connections for both server and client
 */
export class NetworkManager {
  private server: net.Server | null = null;
  private clients: Map<string, net.Socket> = new Map();
  private clientSocket: net.Socket | null = null;
  private messageBuffer: Map<net.Socket, string> = new Map();
  
  // Heartbeat tracking
  private lastHeartbeat: Map<string, number> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private heartbeatCheckInterval: NodeJS.Timeout | null = null;
  private readonly HEARTBEAT_INTERVAL = 5000; // 5 seconds
  private readonly HEARTBEAT_TIMEOUT = 15000; // 15 seconds

  // Reconnection support
  private disconnectedPlayers: Map<string, { playerId: string, disconnectTime: number, state: any }> = new Map();
  private readonly RECONNECT_TIMEOUT = 60000; // 60 seconds

  // Event callbacks
  private onClientConnectedCallback?: (clientId: string) => void;
  private onClientDisconnectedCallback?: (clientId: string) => void;
  private onMessageReceivedCallback?: (message: Message, clientId?: string) => void;

  /**
   * Starts the TCP server on specified port
   * @param port - Port number to listen on
   */
  async startServer(port: number): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server = net.createServer((socket) => {
        this.handleClientConnection(socket);
      });

      this.server.on('error', (err) => {
        reject(err);
      });

      this.server.listen(port, () => {
        console.log(`Server listening on port ${port}`);
        resolve();
      });
    });
  }

  /**
   * Stops the server and closes all connections
   */
  stopServer(): void {
    // Stop heartbeat timers
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    if (this.heartbeatCheckInterval) {
      clearInterval(this.heartbeatCheckInterval);
      this.heartbeatCheckInterval = null;
    }

    // Close all client connections
    for (const [clientId, socket] of this.clients.entries()) {
      socket.destroy();
      this.clients.delete(clientId);
    }

    // Clear heartbeat tracking
    this.lastHeartbeat.clear();

    // Close server
    if (this.server) {
      this.server.close();
      this.server = null;
    }
  }

  /**
   * Handles new client connection
   */
  private handleClientConnection(socket: net.Socket): void {
    const clientId = `${socket.remoteAddress}:${socket.remotePort}`;
    this.clients.set(clientId, socket);
    this.messageBuffer.set(socket, '');
    this.lastHeartbeat.set(clientId, Date.now());

    console.log(`Client connected: ${clientId}`);

    // Notify connection
    if (this.onClientConnectedCallback) {
      this.onClientConnectedCallback(clientId);
    }

    // Handle data
    socket.on('data', (data) => {
      this.handleData(socket, data, clientId);
    });

    // Handle disconnection
    socket.on('close', () => {
      console.log(`Client disconnected: ${clientId}`);
      this.clients.delete(clientId);
      this.messageBuffer.delete(socket);
      this.lastHeartbeat.delete(clientId);

      if (this.onClientDisconnectedCallback) {
        this.onClientDisconnectedCallback(clientId);
      }
    });

    // Handle errors
    socket.on('error', (err) => {
      console.error(`Socket error for ${clientId}:`, err);
    });
  }

  /**
   * Handles incoming data from socket
   */
  private handleData(socket: net.Socket, data: Buffer, clientId: string): void {
    // Update heartbeat timestamp
    if (clientId !== 'server') {
      this.lastHeartbeat.set(clientId, Date.now());
    }

    // Append to buffer
    const currentBuffer = this.messageBuffer.get(socket) || '';
    const newBuffer = currentBuffer + data.toString();
    
    // Split by newline to get complete messages
    const messages = newBuffer.split('\n');
    
    // Keep the last incomplete message in buffer
    this.messageBuffer.set(socket, messages.pop() || '');

    // Process complete messages
    for (const msgStr of messages) {
      if (msgStr.trim()) {
        try {
          const message: Message = JSON.parse(msgStr);
          
          // Handle heartbeat messages internally
          if (message.type === MessageType.HEARTBEAT) {
            // Just update timestamp, already done above
            continue;
          }
          
          if (this.onMessageReceivedCallback) {
            this.onMessageReceivedCallback(message, clientId);
          }
        } catch (err) {
          console.error('Failed to parse message:', err);
        }
      }
    }
  }

  /**
   * Broadcasts a message to all connected clients
   * @param message - Message to broadcast
   */
  broadcastMessage(message: Message): void {
    const msgStr = JSON.stringify(message) + '\n';
    
    for (const [clientId, socket] of this.clients.entries()) {
      try {
        socket.write(msgStr);
      } catch (err) {
        console.error(`Failed to send to ${clientId}:`, err);
      }
    }
  }

  /**
   * Sends a message to a specific client
   * @param clientId - Target client ID
   * @param message - Message to send
   */
  sendToClient(clientId: string, message: Message): void {
    const socket = this.clients.get(clientId);
    if (!socket) {
      console.error(`Client ${clientId} not found`);
      return;
    }

    const msgStr = JSON.stringify(message) + '\n';
    try {
      socket.write(msgStr);
    } catch (err) {
      console.error(`Failed to send to ${clientId}:`, err);
    }
  }

  /**
   * Registers callback for client connection events
   */
  onClientConnected(callback: (clientId: string) => void): void {
    this.onClientConnectedCallback = callback;
  }

  /**
   * Registers callback for client disconnection events
   */
  onClientDisconnected(callback: (clientId: string) => void): void {
    this.onClientDisconnectedCallback = callback;
  }

  /**
   * Registers callback for message received events
   */
  onMessageReceived(callback: (message: Message, clientId?: string) => void): void {
    this.onMessageReceivedCallback = callback;
  }

  /**
   * Gets the number of connected clients
   */
  getClientCount(): number {
    return this.clients.size;
  }

  /**
   * Gets all connected client IDs
   */
  getClientIds(): string[] {
    return Array.from(this.clients.keys());
  }

  // ============ Client-side methods ============

  /**
   * Connects to a server as a client
   * @param host - Server IP address
   * @param port - Server port
   */
  async connect(host: string, port: number): Promise<void> {
    return new Promise((resolve, reject) => {
      this.clientSocket = net.createConnection({ host, port }, () => {
        console.log(`Connected to server at ${host}:${port}`);
        resolve();
      });

      this.messageBuffer.set(this.clientSocket, '');

      // Handle data from server
      this.clientSocket.on('data', (data) => {
        this.handleData(this.clientSocket!, data, 'server');
      });

      // Handle disconnection
      this.clientSocket.on('close', () => {
        console.log('Disconnected from server');
        if (this.clientSocket) {
          this.messageBuffer.delete(this.clientSocket);
        }
        this.clientSocket = null;
      });

      // Handle errors
      this.clientSocket.on('error', (err) => {
        console.error('Client socket error:', err);
        reject(err);
      });
    });
  }

  /**
   * Disconnects from the server
   */
  disconnect(): void {
    if (this.clientSocket) {
      this.clientSocket.destroy();
      this.clientSocket = null;
    }
  }

  /**
   * Sends a message to the server (client-side)
   * @param message - Message to send
   */
  sendMessage(message: Message): void {
    if (!this.clientSocket) {
      console.error('Not connected to server');
      return;
    }

    const msgStr = JSON.stringify(message) + '\n';
    try {
      this.clientSocket.write(msgStr);
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  }

  /**
   * Checks if client is connected to server
   */
  isConnected(): boolean {
    return this.clientSocket !== null && !this.clientSocket.destroyed;
  }

  // ============ Heartbeat methods ============

  /**
   * Starts heartbeat mechanism (server-side)
   * Sends periodic heartbeats and checks for timeouts
   */
  startHeartbeat(): void {
    // Send heartbeat to all clients periodically
    this.heartbeatInterval = setInterval(() => {
      const heartbeatMsg: Message = {
        type: MessageType.HEARTBEAT,
        payload: {},
        timestamp: new Date()
      };
      this.broadcastMessage(heartbeatMsg);
    }, this.HEARTBEAT_INTERVAL);

    // Check for client timeouts
    this.heartbeatCheckInterval = setInterval(() => {
      const now = Date.now();
      const timedOutClients: string[] = [];

      for (const [clientId, lastTime] of this.lastHeartbeat.entries()) {
        if (now - lastTime > this.HEARTBEAT_TIMEOUT) {
          timedOutClients.push(clientId);
        }
      }

      // Disconnect timed out clients
      for (const clientId of timedOutClients) {
        console.log(`Client ${clientId} timed out`);
        const socket = this.clients.get(clientId);
        if (socket) {
          socket.destroy();
        }
      }
    }, this.HEARTBEAT_INTERVAL);
  }

  /**
   * Starts heartbeat for client
   * Sends periodic heartbeats to server
   */
  startClientHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      if (this.isConnected()) {
        const heartbeatMsg: Message = {
          type: MessageType.HEARTBEAT,
          payload: {},
          timestamp: new Date()
        };
        this.sendMessage(heartbeatMsg);
      }
    }, this.HEARTBEAT_INTERVAL);
  }

  /**
   * Stops heartbeat mechanism
   */
  stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    if (this.heartbeatCheckInterval) {
      clearInterval(this.heartbeatCheckInterval);
      this.heartbeatCheckInterval = null;
    }
  }

  // ============ Reconnection methods ============

  /**
   * Saves player state for reconnection
   * @param playerId - Player ID
   * @param state - Player state to save
   */
  savePlayerState(playerId: string, state: any): void {
    this.disconnectedPlayers.set(playerId, {
      playerId,
      disconnectTime: Date.now(),
      state
    });
  }

  /**
   * Attempts to reconnect a player
   * @param playerId - Player ID attempting to reconnect
   * @param clientId - New client ID
   * @returns Saved state if reconnection successful, null otherwise
   */
  reconnectPlayer(playerId: string, clientId: string): any | null {
    const savedData = this.disconnectedPlayers.get(playerId);
    
    if (!savedData) {
      return null;
    }

    const now = Date.now();
    if (now - savedData.disconnectTime > this.RECONNECT_TIMEOUT) {
      // Timeout expired
      this.disconnectedPlayers.delete(playerId);
      return null;
    }

    // Reconnection successful
    this.disconnectedPlayers.delete(playerId);
    return savedData.state;
  }

  /**
   * Cleans up expired reconnection data
   */
  cleanupExpiredReconnections(): void {
    const now = Date.now();
    const expiredPlayers: string[] = [];

    for (const [playerId, data] of this.disconnectedPlayers.entries()) {
      if (now - data.disconnectTime > this.RECONNECT_TIMEOUT) {
        expiredPlayers.push(playerId);
      }
    }

    for (const playerId of expiredPlayers) {
      this.disconnectedPlayers.delete(playerId);
    }
  }

  /**
   * Gets list of players waiting to reconnect
   */
  getDisconnectedPlayers(): string[] {
    return Array.from(this.disconnectedPlayers.keys());
  }
}



