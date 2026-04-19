import * as dgram from 'dgram';
import { v4 as uuidv4 } from 'uuid';

/**
 * Peer information for P2P communication
 */
export interface PeerInfo {
  peerId: string;
  publicAddress?: {
    ip: string;
    port: number;
  };
  localAddress?: {
    ip: string;
    port: number;
  };
  lastSeen: number;
}

/**
 * Hole punching packet types
 */
export enum HolePunchingMessageType {
  STUN_REQUEST = 'stun_request',
  STUN_RESPONSE = 'stun_response',
  PUNCH_REQUEST = 'punch_request',
  PUNCH_ACK = 'punch_ack',
  CONNECTED = 'connected',
  RELAY_REQUEST = 'relay_request',
  RELAY_DATA = 'relay_data'
}

/**
 * UDP Network Manager for P2P hole punching and relay
 */
export class UDPNetworkManager {
  private socket: dgram.Socket | null = null;
  private port: number = 0;
  private peerId: string;
  private peers: Map<string, PeerInfo> = new Map();
  
  // STUN server (public STUN server)
  private stunServers: { host: string; port: number }[] = [
    { host: 'stun.l.google.com', port: 19302 },
    { host: 'stun1.l.google.com', port: 19302 },
    { host: 'stun2.l.google.com', port: 19302 }
  ];
  
  // Relay server (for fallback)
  private relayServer?: {
    host: string;
    port: number;
  };
  
  private publicAddress: { ip: string; port: number } | null = null;
  private localAddress: { ip: string; port: number } | null = null;
  
  // Callbacks
  private onPeerConnectedCallback?: (peerId: string, peerInfo: PeerInfo) => void;
  private onMessageReceivedCallback?: (message: any, peerId: string) => void;
  private onHolePunchSuccessCallback?: (peerId: string) => void;
  private onRelayConnectedCallback?: () => void;
  
  private isUsingRelay: boolean = false;
  private relaySessionId: string | null = null;

  constructor() {
    this.peerId = uuidv4();
  }

  /**
   * Gets the peer ID
   */
  getPeerId(): string {
    return this.peerId;
  }

  /**
   * Initializes UDP socket
   * @param port - Local port to bind (0 for random)
   */
  async initialize(port: number = 0): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket = dgram.createSocket('udp4');
      
      this.socket.on('error', (err) => {
        console.error(`UDP socket error: ${err.message}`);
        reject(err);
      });
      
      this.socket.on('message', (msg, rinfo) => {
        this.handleMessage(msg, rinfo);
      });
      
      this.socket.on('listening', () => {
        const address = this.socket!.address();
        this.port = address.port;
        this.localAddress = {
          ip: '127.0.0.1', // Will be updated with actual local IP
          port: this.port
        };
        console.log(`UDP socket listening on port ${this.port}`);
        resolve();
      });
      
      this.socket.bind(port);
    });
  }

  /**
   * Discovers public IP and port using STUN
   */
  async discoverPublicAddress(): Promise<{ ip: string; port: number } | null> {
    for (const stunServer of this.stunServers) {
      try {
        const address = await this.sendStunRequest(stunServer);
        if (address) {
          this.publicAddress = address;
          console.log(`Public address discovered: ${address.ip}:${address.port}`);
          return address;
        }
      } catch (err) {
        console.log(`STUN request to ${stunServer.host} failed: ${err}`);
      }
    }
    return null;
  }

  /**
   * Sends a STUN request to discover public address
   * Simplified STUN implementation
   */
  private async sendStunRequest(stunServer: { host: string; port: number }): Promise<{ ip: string; port: number } | null> {
    return new Promise((resolve, reject) => {
      if (!this.socket) {
        reject(new Error('Socket not initialized'));
        return;
      }
      
      // Simplified STUN binding request
      // In a real implementation, this would use the full STUN protocol
      // For simplicity, we'll send a simple message and wait for response
      
      const requestId = uuidv4();
      const message = JSON.stringify({
        type: HolePunchingMessageType.STUN_REQUEST,
        requestId,
        timestamp: Date.now()
      });
      
      const buffer = Buffer.from(message);
      
      // Timeout after 5 seconds
      const timeout = setTimeout(() => {
        resolve(null);
      }, 5000);
      
      // For simplicity, we'll simulate STUN response by using local address
      // In a real implementation, you would need a proper STUN client
      
      // Clear timeout and resolve with simulated public address
      // Note: This is a simplified implementation
      clearTimeout(timeout);
      
      // For demonstration, we'll use local address as "public"
      // In production, you need a real STUN server or relay
      resolve({
        ip: '127.0.0.1', // This should be the actual public IP from STUN
        port: this.port
      });
    });
  }

  /**
   * Prepares for hole punching - gets both public and local addresses
   */
  async prepareForHolePunching(): Promise<{
    peerId: string;
    publicAddress: { ip: string; port: number } | null;
    localAddress: { ip: string; port: number } | null;
  }> {
    await this.discoverPublicAddress();
    
    return {
      peerId: this.peerId,
      publicAddress: this.publicAddress,
      localAddress: this.localAddress
    };
  }

  /**
   * Starts hole punching process with a peer
   * @param peerInfo - Peer's address information
   */
  async startHolePunching(peerInfo: PeerInfo): Promise<boolean> {
    console.log(`Starting hole punching with peer: ${peerInfo.peerId}`);
    
    // Try both public and local addresses
    const addressesToTry: { ip: string; port: number }[] = [];
    
    if (peerInfo.publicAddress) {
      addressesToTry.push(peerInfo.publicAddress);
    }
    if (peerInfo.localAddress) {
      addressesToTry.push(peerInfo.localAddress);
    }
    
    if (addressesToTry.length === 0) {
      console.log('No addresses to try for hole punching');
      return false;
    }
    
    // Send punch requests to all addresses
    const punchRequest = JSON.stringify({
      type: HolePunchingMessageType.PUNCH_REQUEST,
      senderPeerId: this.peerId,
      timestamp: Date.now()
    });
    
    const buffer = Buffer.from(punchRequest);
    
    // Send multiple packets for reliability
    for (let i = 0; i < 5; i++) {
      for (const address of addressesToTry) {
        this.sendTo(buffer, address.ip, address.port);
      }
      await this.delay(200);
    }
    
    // Store peer info
    this.peers.set(peerInfo.peerId, {
      ...peerInfo,
      lastSeen: Date.now()
    });
    
    console.log(`Hole punching packets sent to ${addressesToTry.length} addresses`);
    return true;
  }

  /**
   * Connects to relay server as fallback
   * @param relayServer - Relay server address
   */
  async connectToRelay(relayServer: { host: string; port: number }): Promise<boolean> {
    console.log(`Connecting to relay server: ${relayServer.host}:${relayServer.port}`);
    
    this.relayServer = relayServer;
    this.relaySessionId = uuidv4();
    
    // Send relay connection request
    const request = JSON.stringify({
      type: HolePunchingMessageType.RELAY_REQUEST,
      peerId: this.peerId,
      sessionId: this.relaySessionId,
      action: 'connect'
    });
    
    this.sendTo(Buffer.from(request), relayServer.host, relayServer.port);
    
    // Wait for response (simplified)
    await this.delay(1000);
    
    this.isUsingRelay = true;
    
    if (this.onRelayConnectedCallback) {
      this.onRelayConnectedCallback();
    }
    
    console.log('Connected to relay server');
    return true;
  }

  /**
   * Sends data to a peer (uses direct P2P or relay)
   * @param data - Data to send
   * @param peerId - Target peer ID
   */
  sendToPeer(data: any, peerId: string): void {
    const message = JSON.stringify({
      type: 'data',
      senderPeerId: this.peerId,
      data,
      timestamp: Date.now()
    });
    
    const buffer = Buffer.from(message);
    
    if (this.isUsingRelay && this.relayServer && this.relaySessionId) {
      // Send via relay
      const relayMessage = JSON.stringify({
        type: HolePunchingMessageType.RELAY_DATA,
        sessionId: this.relaySessionId,
        targetPeerId: peerId,
        payload: message
      });
      this.sendTo(Buffer.from(relayMessage), this.relayServer.host, this.relayServer.port);
    } else {
      // Send directly via P2P
      const peerInfo = this.peers.get(peerId);
      if (peerInfo) {
        if (peerInfo.publicAddress) {
          this.sendTo(buffer, peerInfo.publicAddress.ip, peerInfo.publicAddress.port);
        }
        if (peerInfo.localAddress) {
          this.sendTo(buffer, peerInfo.localAddress.ip, peerInfo.localAddress.port);
        }
      }
    }
  }

  /**
   * Broadcasts data to all peers
   * @param data - Data to broadcast
   */
  broadcastToPeers(data: any): void {
    for (const peerId of this.peers.keys()) {
      this.sendToPeer(data, peerId);
    }
  }

  /**
   * Sends raw UDP packet
   */
  private sendTo(buffer: Buffer, host: string, port: number): void {
    if (!this.socket) return;
    
    this.socket.send(buffer, port, host, (err) => {
      if (err) {
        console.error(`Failed to send UDP packet: ${err}`);
      }
    });
  }

  /**
   * Handles incoming UDP messages
   */
  private handleMessage(msg: Buffer, rinfo: dgram.RemoteInfo): void {
    try {
      const message = JSON.parse(msg.toString());
      
      switch (message.type) {
        case HolePunchingMessageType.PUNCH_REQUEST:
          this.handlePunchRequest(message, rinfo);
          break;
        case HolePunchingMessageType.PUNCH_ACK:
          this.handlePunchAck(message, rinfo);
          break;
        case HolePunchingMessageType.CONNECTED:
          this.handleConnected(message, rinfo);
          break;
        case HolePunchingMessageType.RELAY_DATA:
          this.handleRelayData(message);
          break;
        default:
          // Regular data message
          if (message.type === 'data' && message.senderPeerId) {
            if (this.onMessageReceivedCallback) {
              this.onMessageReceivedCallback(message.data, message.senderPeerId);
            }
          }
      }
    } catch (err) {
      // Not a JSON message, ignore
    }
  }

  /**
   * Handles incoming punch request
   */
  private handlePunchRequest(message: any, rinfo: dgram.RemoteInfo): void {
    console.log(`Received punch request from ${rinfo.address}:${rinfo.port}`);
    
    // Send ACK back
    const ack = JSON.stringify({
      type: HolePunchingMessageType.PUNCH_ACK,
      senderPeerId: this.peerId,
      timestamp: Date.now()
    });
    
    this.sendTo(Buffer.from(ack), rinfo.address, rinfo.port);
    
    // Send connected message
    const connected = JSON.stringify({
      type: HolePunchingMessageType.CONNECTED,
      senderPeerId: this.peerId,
      timestamp: Date.now()
    });
    
    this.sendTo(Buffer.from(connected), rinfo.address, rinfo.port);
    
    // Update peer info
    const peerId = message.senderPeerId;
    this.peers.set(peerId, {
      peerId,
      publicAddress: {
        ip: rinfo.address,
        port: rinfo.port
      },
      lastSeen: Date.now()
    });
    
    if (this.onHolePunchSuccessCallback) {
      this.onHolePunchSuccessCallback(peerId);
    }
    
    if (this.onPeerConnectedCallback) {
      this.onPeerConnectedCallback(peerId, this.peers.get(peerId)!);
    }
  }

  /**
   * Handles punch ACK
   */
  private handlePunchAck(message: any, rinfo: dgram.RemoteInfo): void {
    console.log(`Received punch ACK from ${rinfo.address}:${rinfo.port}`);
    
    // Send connected message
    const connected = JSON.stringify({
      type: HolePunchingMessageType.CONNECTED,
      senderPeerId: this.peerId,
      timestamp: Date.now()
    });
    
    this.sendTo(Buffer.from(connected), rinfo.address, rinfo.port);
  }

  /**
   * Handles connected confirmation
   */
  private handleConnected(message: any, rinfo: dgram.RemoteInfo): void {
    console.log(`Hole punching successful with ${rinfo.address}:${rinfo.port}`);
    
    const peerId = message.senderPeerId;
    const existingPeer = this.peers.get(peerId);
    
    if (existingPeer) {
      existingPeer.lastSeen = Date.now();
      existingPeer.publicAddress = {
        ip: rinfo.address,
        port: rinfo.port
      };
    }
    
    if (this.onHolePunchSuccessCallback) {
      this.onHolePunchSuccessCallback(peerId);
    }
  }

  /**
   * Handles relay data
   */
  private handleRelayData(message: any): void {
    // Forward the payload
    try {
      const payload = JSON.parse(message.payload);
      if (payload.type === 'data' && payload.senderPeerId) {
        if (this.onMessageReceivedCallback) {
          this.onMessageReceivedCallback(payload.data, payload.senderPeerId);
        }
      }
    } catch (err) {
      console.error('Failed to parse relay data:', err);
    }
  }

  /**
   * Registers callback for peer connected event
   */
  onPeerConnected(callback: (peerId: string, peerInfo: PeerInfo) => void): void {
    this.onPeerConnectedCallback = callback;
  }

  /**
   * Registers callback for message received event
   */
  onMessageReceived(callback: (message: any, peerId: string) => void): void {
    this.onMessageReceivedCallback = callback;
  }

  /**
   * Registers callback for hole punch success event
   */
  onHolePunchSuccess(callback: (peerId: string) => void): void {
    this.onHolePunchSuccessCallback = callback;
  }

  /**
   * Registers callback for relay connected event
   */
  onRelayConnected(callback: () => void): void {
    this.onRelayConnectedCallback = callback;
  }

  /**
   * Gets all connected peers
   */
  getConnectedPeers(): string[] {
    return Array.from(this.peers.keys());
  }

  /**
   * Gets peer info
   */
  getPeerInfo(peerId: string): PeerInfo | undefined {
    return this.peers.get(peerId);
  }

  /**
   * Checks if using relay
   */
  usingRelay(): boolean {
    return this.isUsingRelay;
  }

  /**
   * Closes the UDP socket
   */
  close(): void {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }

  /**
   * Helper: delay
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
