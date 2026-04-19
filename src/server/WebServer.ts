import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import * as http from 'http';
import * as path from 'path';
import { RoomManager } from '../managers/RoomManager';
import { GameManager } from '../managers/GameManager';
import { Message, MessageType, BidType, RoomStatus } from '../types';

/**
 * Saved player state for reconnection
 */
interface SavedPlayerState {
  playerId: string;
  roomId: string;
  disconnectTime: number;
}

/**
 * Web-based game server with WebSocket support
 */
export class WebServer {
  private app: express.Application;
  private server: http.Server;
  private wss: WebSocketServer;
  private roomManager: RoomManager;
  private gameManager: GameManager;
  private clientPlayerMap: Map<WebSocket, string> = new Map();
  private playerClientMap: Map<string, WebSocket> = new Map();
  
  // 断线玩家状态保存
  private disconnectedPlayers: Map<string, SavedPlayerState> = new Map(); // playerId -> state
  private readonly RECONNECT_TIMEOUT = 5 * 60 * 1000; // 5分钟重连超时

  constructor() {
    this.app = express();
    this.server = http.createServer(this.app);
    this.wss = new WebSocketServer({ server: this.server });
    this.roomManager = new RoomManager();
    this.gameManager = new GameManager();
    
    this.setupExpress();
    this.setupWebSocket();
    
    // 启动定期清理超时的断线状态
    this.startCleanupInterval();
  }

  /**
   * Sets up Express routes
   */
  private setupExpress(): void {
    // Serve static files
    this.app.use(express.static(path.join(__dirname, '../../public')));
    
    // API endpoint to get server info
    this.app.get('/api/info', (req, res) => {
      res.json({
        name: '斗地主游戏服务器',
        version: '1.0.0',
        players: this.clientPlayerMap.size,
        rooms: this.roomManager.getAllRooms().length
      });
    });

    // Serve the game page
    this.app.get('/', (req, res) => {
      res.sendFile(path.join(__dirname, '../../public/index.html'));
    });
  }

  /**
   * Sets up WebSocket handlers
   */
  private setupWebSocket(): void {
    this.wss.on('connection', (ws: WebSocket) => {
      console.log('✅ 新的WebSocket连接');

      ws.on('message', (data: string) => {
        try {
          const message: Message = JSON.parse(data.toString());
          this.handleMessage(ws, message);
        } catch (error) {
          console.error('❌ 解析消息失败:', error);
        }
      });

      ws.on('close', () => {
        console.log('❌ WebSocket连接关闭');
        this.handleDisconnect(ws);
      });

      ws.on('error', (error) => {
        console.error('❌ WebSocket错误:', error);
      });
    });
  }

  /**
   * Handles incoming messages
   */
  private handleMessage(ws: WebSocket, message: Message): void {
    console.log(`📨 收到消息: ${message.type}`);

    switch (message.type) {
      case MessageType.CREATE_ROOM:
        this.handleCreateRoom(ws, message);
        break;
      case MessageType.JOIN_ROOM:
        this.handleJoinRoom(ws, message);
        break;
      case MessageType.LIST_ROOMS:
        this.handleListRooms(ws);
        break;
      case MessageType.QUICK_JOIN:
        this.handleQuickJoin(ws, message);
        break;
      case MessageType.LEAVE_ROOM:
        this.handleLeaveRoom(ws);
        break;
      case MessageType.START_GAME:
        this.handleStartGame(ws);
        break;
      case MessageType.BID:
        this.handleBid(ws, message);
        break;
      case MessageType.PLAY_CARDS:
        this.handlePlayCards(ws, message);
        break;
      case MessageType.PASS:
        this.handlePass(ws);
        break;
      case MessageType.SYNC_STATE:
        this.handleSyncState(ws);
        break;
      case MessageType.RECONNECT:
        this.handleReconnect(ws, message);
        break;
    }
  }

  /**
   * Handles reconnection request
   */
  private handleReconnect(ws: WebSocket, message: Message): void {
    const { playerId } = message.payload;
    
    console.log(`🔄 收到重连请求: playerId=${playerId}`);
    
    const success = this.attemptReconnect(playerId, ws);
    
    if (!success) {
      this.sendToClient(ws, {
        type: MessageType.ERROR,
        payload: { 
          message: '重连失败，请重新加入房间' 
        },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handles room creation
   */
  private handleCreateRoom(ws: WebSocket, message: Message): void {
    const { playerId, playerName, roomName, password } = message.payload;
    
    const room = this.roomManager.createRoom(playerId, roomName, password);
    this.roomManager.joinRoom(room.id, playerId, playerName);
    this.clientPlayerMap.set(ws, playerId);
    this.playerClientMap.set(playerId, ws);

    // 移除密码后发送
    const roomResponse = {
      ...room,
      password: undefined
    };

    this.sendToClient(ws, {
      type: MessageType.ROOM_UPDATE,
      payload: { room: roomResponse },
      timestamp: new Date()
    });

    console.log(`🏠 房间已创建: ${room.name} (${room.id}), 玩家: ${playerName}`);
  }

  /**
   * Handles player joining room
   */
  private handleJoinRoom(ws: WebSocket, message: Message): void {
    const { roomId, playerId, playerName, password } = message.payload;

    // 验证密码
    const isPasswordValid = this.roomManager.verifyRoomPassword(roomId, password || '');
    if (!isPasswordValid) {
      this.sendToClient(ws, {
        type: MessageType.ERROR,
        payload: { message: '密码错误或房间不存在' },
        timestamp: new Date()
      });
      return;
    }

    const success = this.roomManager.joinRoom(roomId, playerId, playerName);
    
    if (success) {
      this.clientPlayerMap.set(ws, playerId);
      this.playerClientMap.set(playerId, ws);
      const room = this.roomManager.getRoom(roomId);
      
      // 移除密码后发送
      const roomResponse = {
        ...room,
        password: undefined
      };
      
      this.broadcastToRoom(roomId, {
        type: MessageType.ROOM_UPDATE,
        payload: { room: roomResponse },
        timestamp: new Date()
      });

      console.log(`👤 玩家加入房间: ${playerName} -> ${room?.name} (${roomId})`);
    } else {
      this.sendToClient(ws, {
        type: MessageType.ERROR,
        payload: { message: '加入房间失败（房间已满或玩家已在房间中）' },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handles listing rooms
   */
  private handleListRooms(ws: WebSocket): void {
    const roomList = this.roomManager.getRoomList();
    
    this.sendToClient(ws, {
      type: MessageType.ROOM_LIST,
      payload: { rooms: roomList },
      timestamp: new Date()
    });

    console.log(`📋 发送房间列表`);
  }

  /**
   * Handles quick join
   */
  private handleQuickJoin(ws: WebSocket, message: Message): void {
    const { playerId, playerName } = message.payload;
    
    const room = this.roomManager.quickJoinRoom(playerId, playerName);
    
    if (room) {
      this.clientPlayerMap.set(ws, playerId);
      this.playerClientMap.set(playerId, ws);
      
      // 移除密码后发送
      const roomResponse = {
        ...room,
        password: undefined
      };
      
      this.broadcastToRoom(room.id, {
        type: MessageType.ROOM_UPDATE,
        payload: { room: roomResponse },
        timestamp: new Date()
      });

      console.log(`⚡ 快速加入成功: ${playerName} -> ${room.name}`);
    } else {
      this.sendToClient(ws, {
        type: MessageType.ERROR,
        payload: { message: '没有可用的房间，请创建一个新房间' },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handles sync state
   */
  private handleSyncState(ws: WebSocket): void {
    const playerId = this.clientPlayerMap.get(ws);
    if (!playerId) {
      this.sendToClient(ws, {
        type: MessageType.ERROR,
        payload: { message: '未找到玩家信息' },
        timestamp: new Date()
      });
      return;
    }

    const room = this.roomManager.getPlayerRoom(playerId);
    if (!room) {
      this.sendToClient(ws, {
        type: MessageType.ERROR,
        payload: { message: '玩家不在任何房间中' },
        timestamp: new Date()
      });
      return;
    }

    // 移除密码后发送
    const roomResponse = {
      ...room,
      password: undefined
    };

    this.sendToClient(ws, {
      type: MessageType.GAME_STATE_UPDATE,
      payload: { room: roomResponse },
      timestamp: new Date()
    });

    console.log(`📊 同步游戏状态给玩家: ${playerId}`);
  }

  /**
   * Handles player leaving room
   */
  private handleLeaveRoom(ws: WebSocket): void {
    const playerId = this.clientPlayerMap.get(ws);
    if (!playerId) return;

    const room = this.roomManager.getPlayerRoom(playerId);
    if (!room) return;

    const roomId = room.id;
    this.roomManager.leaveRoom(roomId, playerId);

    const updatedRoom = this.roomManager.getRoom(roomId);
    if (updatedRoom) {
      this.broadcastToRoom(roomId, {
        type: MessageType.ROOM_UPDATE,
        payload: { room: updatedRoom },
        timestamp: new Date()
      });
    }

    console.log(`👋 玩家离开房间: ${playerId}`);
  }

  /**
   * Handles game start
   */
  private handleStartGame(ws: WebSocket): void {
    const playerId = this.clientPlayerMap.get(ws);
    if (!playerId) return;

    const room = this.roomManager.getPlayerRoom(playerId);
    if (!room || room.players.length !== 3) {
      this.sendToClient(ws, {
        type: MessageType.ERROR,
        payload: { message: '需要3名玩家才能开始游戏' },
        timestamp: new Date()
      });
      return;
    }

    const player = room.players.find(p => p.id === playerId);
    if (!player?.isHost) {
      this.sendToClient(ws, {
        type: MessageType.ERROR,
        payload: { message: '只有房主可以开始游戏' },
        timestamp: new Date()
      });
      return;
    }

    this.gameManager.startGame(room);
    this.roomManager.updateRoomStatus(room.id, RoomStatus.BIDDING);

    this.broadcastToRoom(room.id, {
      type: MessageType.START_GAME,
      payload: { room },
      timestamp: new Date()
    });

    console.log(`🎮 游戏开始: ${room.id}`);
  }

  /**
   * Handles bidding
   */
  private handleBid(ws: WebSocket, message: Message): void {
    const playerId = this.clientPlayerMap.get(ws);
    if (!playerId) return;

    const room = this.roomManager.getPlayerRoom(playerId);
    if (!room) return;

    const { bidType } = message.payload;
    const success = this.gameManager.processBid(room, playerId, bidType as BidType);

    if (success) {
      this.broadcastToRoom(room.id, {
        type: MessageType.GAME_STATE_UPDATE,
        payload: { room },
        timestamp: new Date()
      });

      const gameState = room.gameState;
      if (gameState && gameState.landlordIndex !== null && gameState.currentPlayerIndex === gameState.landlordIndex) {
        this.roomManager.updateRoomStatus(room.id, RoomStatus.PLAYING);
        console.log(`🎯 地主确定，游戏开始！`);
      }
    }
  }

  /**
   * Handles playing cards
   */
  private handlePlayCards(ws: WebSocket, message: Message): void {
    const playerId = this.clientPlayerMap.get(ws);
    if (!playerId) return;

    const room = this.roomManager.getPlayerRoom(playerId);
    if (!room) return;

    const { cards } = message.payload;
    const success = this.gameManager.playCards(room, playerId, cards);

    if (success) {
      this.broadcastToRoom(room.id, {
        type: MessageType.GAME_STATE_UPDATE,
        payload: { room },
        timestamp: new Date()
      });

      const result = this.gameManager.checkGameEnd(room);
      if (result) {
        this.roomManager.updateRoomStatus(room.id, RoomStatus.FINISHED);
        this.broadcastToRoom(room.id, {
          type: MessageType.GAME_END,
          payload: { result },
          timestamp: new Date()
        });
        console.log(`🏆 游戏结束！获胜方: ${result.winner}`);
      }
    } else {
      this.sendToClient(ws, {
        type: MessageType.ERROR,
        payload: { message: '出牌失败' },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handles pass
   */
  private handlePass(ws: WebSocket): void {
    const playerId = this.clientPlayerMap.get(ws);
    if (!playerId) return;

    const room = this.roomManager.getPlayerRoom(playerId);
    if (!room) return;

    const success = this.gameManager.pass(room, playerId);

    if (success) {
      this.broadcastToRoom(room.id, {
        type: MessageType.GAME_STATE_UPDATE,
        payload: { room },
        timestamp: new Date()
      });
    } else {
      this.sendToClient(ws, {
        type: MessageType.ERROR,
        payload: { message: '不能过牌' },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handles client disconnect
   */
  private handleDisconnect(ws: WebSocket): void {
    const playerId = this.clientPlayerMap.get(ws);
    if (!playerId) return;

    const room = this.roomManager.getPlayerRoom(playerId);
    if (room) {
      // 更新玩家连接状态
      const player = room.players.find(p => p.id === playerId);
      if (player) {
        player.isConnected = false;
      }
      
      // 保存断线状态用于重连
      this.savePlayerForReconnect(playerId, room.id);
      
      // 通知其他玩家
      const roomResponse = {
        ...room,
        password: undefined
      };
      
      this.broadcastToRoom(room.id, {
        type: MessageType.ROOM_UPDATE,
        payload: { 
          room: roomResponse,
          message: `玩家 ${player?.name || playerId} 断线，等待重连...`
        },
        timestamp: new Date()
      });
    }

    // 从当前连接映射移除
    this.clientPlayerMap.delete(ws);
    this.playerClientMap.delete(playerId);
  }

  /**
   * Sends message to a client
   */
  private sendToClient(ws: WebSocket, message: Message): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  /**
   * Broadcasts message to all players in a room
   */
  private broadcastToRoom(roomId: string, message: Message): void {
    const room = this.roomManager.getRoom(roomId);
    if (!room) return;

    for (const player of room.players) {
      const ws = this.playerClientMap.get(player.id);
      if (ws) {
        this.sendToClient(ws, message);
      }
    }
  }

  /**
   * Starts the server
   */
  async start(port: number): Promise<void> {
    return new Promise((resolve) => {
      this.server.listen(port, '0.0.0.0', () => {
        const address = this.server.address();
        if (address && typeof address !== 'string') {
          console.log(`\n🎮 斗地主游戏服务器已启动！`);
          console.log(`📡 局域网地址: http://0.0.0.0:${address.port}`);
          console.log(`🌐 请在其他设备上访问: http://<你的IP地址>:${address.port}`);
          console.log(`\n💡 提示: 使用 ipconfig (Windows) 或 ifconfig (Mac/Linux) 查看你的IP地址\n`);
        }
        resolve();
      });
    });
  }

  /**
   * Starts cleanup interval for expired reconnection states
   */
  private startCleanupInterval(): void {
    setInterval(() => {
      const now = Date.now();
      const expiredIds: string[] = [];
      
      for (const [playerId, state] of this.disconnectedPlayers.entries()) {
        if (now - state.disconnectTime > this.RECONNECT_TIMEOUT) {
          expiredIds.push(playerId);
        }
      }
      
      for (const playerId of expiredIds) {
        this.disconnectedPlayers.delete(playerId);
        console.log(`🧹 清理过期的断线状态: playerId=${playerId}`);
      }
    }, 60000); // 每分钟检查一次
  }

  /**
   * Stops the server
   */
  stop(): void {
    this.wss.close();
    this.server.close();
    console.log('🛑 服务器已停止');
  }

  /**
   * Saves player state for reconnection
   * @param playerId - Player ID
   * @param roomId - Room ID
   */
  private savePlayerForReconnect(playerId: string, roomId: string): void {
    this.disconnectedPlayers.set(playerId, {
      playerId,
      roomId,
      disconnectTime: Date.now()
    });
    
    console.log(`💾 保存玩家断线状态: playerId=${playerId}, roomId=${roomId}`);
  }

  /**
   * Attempts to reconnect a player
   * @param playerId - Player ID
   * @param ws - New WebSocket connection
   * @returns true if reconnection successful
   */
  private attemptReconnect(playerId: string, ws: WebSocket): boolean {
    const savedState = this.disconnectedPlayers.get(playerId);
    
    if (!savedState) {
      console.log(`⚠️  未找到断线状态: playerId=${playerId}`);
      return false;
    }
    
    // 检查是否超时
    const now = Date.now();
    if (now - savedState.disconnectTime > this.RECONNECT_TIMEOUT) {
      this.disconnectedPlayers.delete(playerId);
      console.log(`⏰ 重连超时: playerId=${playerId}`);
      return false;
    }
    
    // 获取房间
    const room = this.roomManager.getRoom(savedState.roomId);
    if (!room) {
      this.disconnectedPlayers.delete(playerId);
      console.log(`⚠️  房间不存在: roomId=${savedState.roomId}`);
      return false;
    }
    
    // 更新玩家连接状态
    const player = room.players.find(p => p.id === playerId);
    if (player) {
      player.isConnected = true;
    }
    
    // 更新映射
    this.clientPlayerMap.set(ws, playerId);
    this.playerClientMap.set(playerId, ws);
    
    // 从断线列表移除
    this.disconnectedPlayers.delete(playerId);
    
    // 发送重连成功消息
    const roomResponse = {
      ...room,
      password: undefined
    };
    
    this.sendToClient(ws, {
      type: MessageType.RECONNECT_SUCCESS,
      payload: {
        room: roomResponse,
        message: '重连成功！'
      },
      timestamp: new Date()
    });
    
    // 通知其他玩家
    this.broadcastToRoom(room.id, {
      type: MessageType.ROOM_UPDATE,
      payload: {
        room: roomResponse,
        message: `玩家 ${player?.name || playerId} 已重新连接`
      },
      timestamp: new Date()
    });
    
    console.log(`✅ 重连成功: playerId=${playerId}, roomId=${room.id}`);
    return true;
  }
}
