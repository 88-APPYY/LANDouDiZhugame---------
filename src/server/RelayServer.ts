import * as dgram from 'dgram';
import { v4 as uuidv4 } from 'uuid';
import { HolePunchingMessageType } from '../network/UDPNetworkManager';

/**
 * Relay session information
 */
interface RelaySession {
  sessionId: string;
  peerId: string;
  address: {
    ip: string;
    port: number;
  };
  lastActivity: number;
}

/**
 * Room information for relay
 */
interface RelayRoom {
  roomId: string;
  sessions: Map<string, RelaySession>; // sessionId -> session
  createdAt: number;
}

/**
 * Relay Server for P2P fallback
 * When UDP hole punching fails, clients can communicate through the relay server
 */
export class RelayServer {
  private socket: dgram.Socket | null = null;
  private port: number;
  
  // Sessions: sessionId -> session
  private sessions: Map<string, RelaySession> = new Map();
  
  // Rooms: roomId -> room
  private rooms: Map<string, RelayRoom> = new Map();
  
  // Peer to session mapping: peerId -> sessionId
  private peerSessionMap: Map<string, string> = new Map();
  
  // Session to peer mapping: sessionId -> peerId
  private sessionPeerMap: Map<string, string> = new Map();
  
  // Timeouts
  private readonly SESSION_TIMEOUT = 5 * 60 * 1000; // 5 minutes
  private readonly ROOM_TIMEOUT = 30 * 60 * 1000; // 30 minutes
  
  // Cleanup interval
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(port: number = 8889) {
    this.port = port;
  }

  /**
   * Starts the relay server
   */
  async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket = dgram.createSocket('udp4');
      
      this.socket.on('error', (err) => {
        console.error(`Relay server error: ${err.message}`);
        reject(err);
      });
      
      this.socket.on('message', (msg, rinfo) => {
        this.handleMessage(msg, rinfo);
      });
      
      this.socket.on('listening', () => {
        const address = this.socket!.address();
        console.log(`🔄 中继服务器已启动，端口: ${address.port}`);
        
        // Start cleanup interval
        this.cleanupInterval = setInterval(() => {
          this.cleanup();
        }, 60000); // Check every minute
        
        resolve();
      });
      
      this.socket.bind(this.port);
    });
  }

  /**
   * Stops the relay server
   */
  stop(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    
    if (this.socket) {
      this.socket.close();
      this.socket = null;
      console.log('🛑 中继服务器已停止');
    }
  }

  /**
   * Handles incoming messages
   */
  private handleMessage(msg: Buffer, rinfo: dgram.RemoteInfo): void {
    try {
      const message = JSON.parse(msg.toString());
      
      switch (message.type) {
        case HolePunchingMessageType.RELAY_REQUEST:
          this.handleRelayRequest(message, rinfo);
          break;
        case HolePunchingMessageType.RELAY_DATA:
          this.handleRelayData(message, rinfo);
          break;
        default:
          // Ignore unknown message types
          break;
      }
    } catch (err) {
      // Not a JSON message, ignore
    }
  }

  /**
   * Handles relay connection requests
   */
  private handleRelayRequest(message: any, rinfo: dgram.RemoteInfo): void {
    const { peerId, sessionId, action, roomId } = message;
    
    console.log(`📨 中继请求: peer=${peerId}, action=${action}, session=${sessionId}`);
    
    if (action === 'connect') {
      // Create or update session
      const session: RelaySession = {
        sessionId: sessionId || uuidv4(),
        peerId,
        address: {
          ip: rinfo.address,
          port: rinfo.port
        },
        lastActivity: Date.now()
      };
      
      this.sessions.set(session.sessionId, session);
      this.peerSessionMap.set(peerId, session.sessionId);
      this.sessionPeerMap.set(session.sessionId, peerId);
      
      // If joining a room
      if (roomId) {
        this.joinRoom(roomId, session);
      }
      
      // Send response
      this.sendTo({
        type: 'relay_response',
        success: true,
        sessionId: session.sessionId,
        message: 'Connected to relay server'
      }, rinfo.address, rinfo.port);
      
      console.log(`✅ 中继会话已创建: peer=${peerId}, session=${session.sessionId}`);
      
    } else if (action === 'join_room' && roomId) {
      const session = this.sessions.get(sessionId);
      if (session) {
        this.joinRoom(roomId, session);
        session.lastActivity = Date.now();
        
        this.sendTo({
          type: 'relay_response',
          success: true,
          message: `Joined room ${roomId}`
        }, rinfo.address, rinfo.port);
      }
      
    } else if (action === 'leave_room' && roomId) {
      const session = this.sessions.get(sessionId);
      if (session) {
        this.leaveRoom(roomId, session.peerId);
        session.lastActivity = Date.now();
        
        this.sendTo({
          type: 'relay_response',
          success: true,
          message: `Left room ${roomId}`
        }, rinfo.address, rinfo.port);
      }
      
    } else if (action === 'disconnect') {
      this.disconnectPeer(peerId);
    }
  }

  /**
   * Handles relay data forwarding
   */
  private handleRelayData(message: any, rinfo: dgram.RemoteInfo): void {
    const { sessionId, targetPeerId, targetSessionId, payload, roomId, broadcast } = message;
    
    // Update session activity
    const sourceSession = this.sessions.get(sessionId);
    if (sourceSession) {
      sourceSession.lastActivity = Date.now();
    }
    
    if (broadcast && roomId) {
      // Broadcast to all in room
      const room = this.rooms.get(roomId);
      if (room) {
        for (const [otherSessionId, session] of room.sessions.entries()) {
          if (otherSessionId !== sessionId) {
            this.sendTo({
              type: HolePunchingMessageType.RELAY_DATA,
              fromPeerId: sourceSession?.peerId,
              payload
            }, session.address.ip, session.address.port);
          }
        }
      }
      
    } else if (targetPeerId || targetSessionId) {
      // Direct message to a specific peer
      let targetSession: RelaySession | undefined;
      
      if (targetSessionId) {
        targetSession = this.sessions.get(targetSessionId);
      } else if (targetPeerId) {
        const tsId = this.peerSessionMap.get(targetPeerId);
        if (tsId) {
          targetSession = this.sessions.get(tsId);
        }
      }
      
      if (targetSession) {
        this.sendTo({
          type: HolePunchingMessageType.RELAY_DATA,
          fromPeerId: sourceSession?.peerId,
          payload
        }, targetSession.address.ip, targetSession.address.port);
        
        targetSession.lastActivity = Date.now();
      }
    }
  }

  /**
   * Joins a peer to a room
   */
  private joinRoom(roomId: string, session: RelaySession): void {
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, {
        roomId,
        sessions: new Map(),
        createdAt: Date.now()
      });
    }
    
    const room = this.rooms.get(roomId)!;
    room.sessions.set(session.sessionId, session);
    
    console.log(`👤 玩家 ${session.peerId} 加入中继房间 ${roomId}`);
    
    // Notify others in the room
    for (const [otherSessionId, otherSession] of room.sessions.entries()) {
      if (otherSessionId !== session.sessionId) {
        this.sendTo({
          type: 'room_join',
          peerId: session.peerId,
          roomId
        }, otherSession.address.ip, otherSession.address.port);
      }
    }
  }

  /**
   * Removes a peer from a room
   */
  private leaveRoom(roomId: string, peerId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;
    
    const sessionId = this.peerSessionMap.get(peerId);
    if (sessionId) {
      room.sessions.delete(sessionId);
      console.log(`👋 玩家 ${peerId} 离开中继房间 ${roomId}`);
      
      // If room is empty, delete it
      if (room.sessions.size === 0) {
        this.rooms.delete(roomId);
        console.log(`🗑️  中继房间 ${roomId} 已删除（空房间）`);
      } else {
        // Notify remaining peers
        for (const [otherSessionId, otherSession] of room.sessions.entries()) {
          this.sendTo({
            type: 'room_leave',
            peerId,
            roomId
          }, otherSession.address.ip, otherSession.address.port);
        }
      }
    }
  }

  /**
   * Disconnects a peer
   */
  private disconnectPeer(peerId: string): void {
    const sessionId = this.peerSessionMap.get(peerId);
    if (!sessionId) return;
    
    // Remove from all rooms
    for (const [roomId, room] of this.rooms.entries()) {
      if (room.sessions.has(sessionId)) {
        this.leaveRoom(roomId, peerId);
      }
    }
    
    // Remove from maps
    this.sessions.delete(sessionId);
    this.peerSessionMap.delete(peerId);
    this.sessionPeerMap.delete(sessionId);
    
    console.log(`❌ 玩家 ${peerId} 已从中继断开`);
  }

  /**
   * Cleans up expired sessions and rooms
   */
  private cleanup(): void {
    const now = Date.now();
    
    // Clean up expired sessions
    const expiredSessions: string[] = [];
    for (const [sessionId, session] of this.sessions.entries()) {
      if (now - session.lastActivity > this.SESSION_TIMEOUT) {
        expiredSessions.push(sessionId);
      }
    }
    
    for (const sessionId of expiredSessions) {
      const peerId = this.sessionPeerMap.get(sessionId);
      if (peerId) {
        this.disconnectPeer(peerId);
      }
    }
    
    // Clean up empty rooms
    const expiredRooms: string[] = [];
    for (const [roomId, room] of this.rooms.entries()) {
      if (room.sessions.size === 0 || 
          (now - room.createdAt > this.ROOM_TIMEOUT && room.sessions.size === 0)) {
        expiredRooms.push(roomId);
      }
    }
    
    for (const roomId of expiredRooms) {
      this.rooms.delete(roomId);
    }
    
    if (expiredSessions.length > 0 || expiredRooms.length > 0) {
      console.log(`🧹 清理完成: ${expiredSessions.length} 会话, ${expiredRooms.length} 房间`);
    }
  }

  /**
   * Sends a message
   */
  private sendTo(message: any, host: string, port: number): void {
    if (!this.socket) return;
    
    const buffer = Buffer.from(JSON.stringify(message));
    this.socket.send(buffer, port, host, (err) => {
      if (err) {
        console.error(`Relay send error: ${err}`);
      }
    });
  }

  /**
   * Gets statistics
   */
  getStats(): {
    sessions: number;
    rooms: number;
    peers: number;
  } {
    return {
      sessions: this.sessions.size,
      rooms: this.rooms.size,
      peers: this.peerSessionMap.size
    };
  }
}
