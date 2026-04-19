import { NetworkManager } from '../network/NetworkManager';
import { RoomManager } from '../managers/RoomManager';
import { GameManager } from '../managers/GameManager';
import { PersistenceManager } from '../managers/PersistenceManager';
import { Message, MessageType, BidType, RoomStatus } from '../types';

/**
 * Game server that handles all game logic and client connections
 */
export class Server {
  private networkManager: NetworkManager;
  private roomManager: RoomManager;
  private gameManager: GameManager;
  private persistenceManager: PersistenceManager;
  private clientPlayerMap: Map<string, string> = new Map(); // clientId -> playerId

  constructor() {
    this.networkManager = new NetworkManager();
    this.roomManager = new RoomManager();
    this.gameManager = new GameManager();
    this.persistenceManager = new PersistenceManager();
    
    // 加载保存的状态
    this.loadSavedState();
    
    this.setupEventHandlers();
  }

  /**
   * Loads saved game state from disk
   */
  private loadSavedState(): void {
    const savedRooms = this.persistenceManager.loadRooms();
    if (savedRooms.length > 0) {
      this.roomManager.loadRooms(savedRooms);
      console.log(`📂 已恢复 ${savedRooms.length} 个房间的状态`);
    }
  }

  /**
   * Starts the server
   */
  async start(port: number): Promise<void> {
    await this.networkManager.startServer(port);
    this.networkManager.startHeartbeat();
    
    // 启动自动保存
    this.persistenceManager.startAutoSave(() => {
      return this.roomManager.getAllRooms();
    });
    
    console.log(`🎮 斗地主游戏服务器已启动，端口: ${port}`);
  }

  /**
   * Sets up network event handlers
   */
  private setupEventHandlers(): void {
    this.networkManager.onClientConnected((clientId) => {
      console.log(`✅ 客户端连接: ${clientId}`);
    });

    this.networkManager.onClientDisconnected((clientId) => {
      console.log(`❌ 客户端断开: ${clientId}`);
      this.handleClientDisconnect(clientId);
    });

    this.networkManager.onMessageReceived((message, clientId) => {
      if (clientId) {
        this.handleMessage(message, clientId);
      }
    });
  }

  /**
   * Handles incoming messages from clients
   */
  private handleMessage(message: Message, clientId: string): void {
    console.log(`📨 收到消息 [${clientId}]: ${message.type}`);

    switch (message.type) {
      case MessageType.CREATE_ROOM:
        this.handleCreateRoom(clientId, message);
        break;
      case MessageType.JOIN_ROOM:
        this.handleJoinRoom(clientId, message);
        break;
      case MessageType.LIST_ROOMS:
        this.handleListRooms(clientId);
        break;
      case MessageType.QUICK_JOIN:
        this.handleQuickJoin(clientId, message);
        break;
      case MessageType.LEAVE_ROOM:
        this.handleLeaveRoom(clientId);
        break;
      case MessageType.START_GAME:
        this.handleStartGame(clientId);
        break;
      case MessageType.BID:
        this.handleBid(clientId, message);
        break;
      case MessageType.PLAY_CARDS:
        this.handlePlayCards(clientId, message);
        break;
      case MessageType.PASS:
        this.handlePass(clientId);
        break;
      case MessageType.RECONNECT:
        this.handleReconnect(clientId, message);
        break;
      case MessageType.SYNC_STATE:
        this.handleSyncState(clientId);
        break;
      default:
        console.log(`⚠️  未知消息类型: ${message.type}`);
    }
  }

  /**
   * Handles room creation
   */
  private handleCreateRoom(clientId: string, message: Message): void {
    const { playerId, playerName, roomName, password } = message.payload;
    
    const room = this.roomManager.createRoom(playerId, roomName, password);
    this.roomManager.joinRoom(room.id, playerId, playerName);
    this.clientPlayerMap.set(clientId, playerId);

    // 创建房间列表响应时移除密码
    const roomResponse = {
      ...room,
      password: undefined
    };

    this.networkManager.sendToClient(clientId, {
      type: MessageType.ROOM_UPDATE,
      payload: { room: roomResponse },
      timestamp: new Date()
    });

    console.log(`🏠 房间已创建: ${room.name} (${room.id}), 玩家: ${playerName}, 密码: ${room.hasPassword ? '有' : '无'}`);
  }

  /**
   * Handles player joining room
   */
  private handleJoinRoom(clientId: string, message: Message): void {
    const { roomId, playerId, playerName, password } = message.payload;

    // 验证密码
    const isPasswordValid = this.roomManager.verifyRoomPassword(roomId, password || '');
    if (!isPasswordValid) {
      this.networkManager.sendToClient(clientId, {
        type: MessageType.ERROR,
        payload: { message: '密码错误或房间不存在' },
        timestamp: new Date()
      });
      return;
    }

    const success = this.roomManager.joinRoom(roomId, playerId, playerName);
    
    if (success) {
      this.clientPlayerMap.set(clientId, playerId);
      const room = this.roomManager.getRoom(roomId);
      
      // 响应时移除密码
      const roomResponse = {
        ...room,
        password: undefined
      };
      
      // Broadcast to all players in room
      this.broadcastToRoom(roomId, {
        type: MessageType.ROOM_UPDATE,
        payload: { room: roomResponse },
        timestamp: new Date()
      });

      console.log(`👤 玩家加入房间: ${playerName} -> ${room?.name} (${roomId})`);

      // Auto-start if room is full
      if (room && room.players.length === 3) {
        console.log(`🎲 房间已满，准备开始游戏...`);
      }
    } else {
      this.networkManager.sendToClient(clientId, {
        type: MessageType.ERROR,
        payload: { message: '加入房间失败（房间已满或玩家已在房间中）' },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handles listing all rooms
   */
  private handleListRooms(clientId: string): void {
    const roomList = this.roomManager.getRoomList();
    
    this.networkManager.sendToClient(clientId, {
      type: MessageType.ROOM_LIST,
      payload: { rooms: roomList },
      timestamp: new Date()
    });

    console.log(`📋 发送房间列表给客户端: ${clientId}`);
  }

  /**
   * Handles quick join
   */
  private handleQuickJoin(clientId: string, message: Message): void {
    const { playerId, playerName } = message.payload;
    
    const room = this.roomManager.quickJoinRoom(playerId, playerName);
    
    if (room) {
      this.clientPlayerMap.set(clientId, playerId);
      
      const roomResponse = {
        ...room,
        password: undefined
      };
      
      // Broadcast to all players in room
      this.broadcastToRoom(room.id, {
        type: MessageType.ROOM_UPDATE,
        payload: { room: roomResponse },
        timestamp: new Date()
      });

      console.log(`⚡ 快速加入成功: ${playerName} -> ${room.name}`);
    } else {
      this.networkManager.sendToClient(clientId, {
        type: MessageType.ERROR,
        payload: { message: '没有可用的房间，请创建一个新房间' },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handles reconnection
   */
  private handleReconnect(clientId: string, message: Message): void {
    const { playerId } = message.payload;
    
    // 尝试获取保存的玩家状态
    const savedState = this.networkManager.reconnectPlayer(playerId, clientId);
    
    if (savedState && savedState.roomId) {
      const room = this.roomManager.getRoom(savedState.roomId);
      
      if (room) {
        // 更新玩家连接状态
        const player = room.players.find(p => p.id === playerId);
        if (player) {
          player.isConnected = true;
        }
        
        // 更新客户端-玩家映射
        this.clientPlayerMap.set(clientId, playerId);
        
        // 发送重连成功消息和完整房间状态
        const roomResponse = {
          ...room,
          password: undefined
        };
        
        this.networkManager.sendToClient(clientId, {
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
            message: `玩家 ${player?.name} 已重新连接`
          },
          timestamp: new Date()
        });

        console.log(`🔄 玩家重连成功: ${playerId} -> ${room.name}`);
        return;
      }
    }
    
    // 重连失败
    this.networkManager.sendToClient(clientId, {
      type: MessageType.ERROR,
      payload: { message: '重连失败，请重新加入房间' },
      timestamp: new Date()
    });
  }

  /**
   * Handles sync state request
   */
  private handleSyncState(clientId: string): void {
    const playerId = this.clientPlayerMap.get(clientId);
    if (!playerId) {
      this.networkManager.sendToClient(clientId, {
        type: MessageType.ERROR,
        payload: { message: '未找到玩家信息' },
        timestamp: new Date()
      });
      return;
    }

    const room = this.roomManager.getPlayerRoom(playerId);
    if (!room) {
      this.networkManager.sendToClient(clientId, {
        type: MessageType.ERROR,
        payload: { message: '玩家不在任何房间中' },
        timestamp: new Date()
      });
      return;
    }

    // 发送完整的游戏状态
    const roomResponse = {
      ...room,
      password: undefined
    };

    this.networkManager.sendToClient(clientId, {
      type: MessageType.GAME_STATE_UPDATE,
      payload: { room: roomResponse },
      timestamp: new Date()
    });

    console.log(`📊 同步游戏状态给玩家: ${playerId}`);
  }

  /**
   * Handles player leaving room
   */
  private handleLeaveRoom(clientId: string): void {
    const playerId = this.clientPlayerMap.get(clientId);
    if (!playerId) return;

    const room = this.roomManager.getPlayerRoom(playerId);
    if (!room) return;

    const roomId = room.id;
    this.roomManager.leaveRoom(roomId, playerId);
    this.clientPlayerMap.delete(clientId);

    // Notify remaining players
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
  private handleStartGame(clientId: string): void {
    const playerId = this.clientPlayerMap.get(clientId);
    if (!playerId) return;

    const room = this.roomManager.getPlayerRoom(playerId);
    if (!room || room.players.length !== 3) {
      this.networkManager.sendToClient(clientId, {
        type: MessageType.ERROR,
        payload: { message: '需要3名玩家才能开始游戏' },
        timestamp: new Date()
      });
      return;
    }

    // Check if player is host
    const player = room.players.find(p => p.id === playerId);
    if (!player?.isHost) {
      this.networkManager.sendToClient(clientId, {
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
  private handleBid(clientId: string, message: Message): void {
    const playerId = this.clientPlayerMap.get(clientId);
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

      // Check if bidding is complete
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
  private handlePlayCards(clientId: string, message: Message): void {
    const playerId = this.clientPlayerMap.get(clientId);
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

      // Check for game end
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
      this.networkManager.sendToClient(clientId, {
        type: MessageType.ERROR,
        payload: { message: '出牌失败' },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handles pass
   */
  private handlePass(clientId: string): void {
    const playerId = this.clientPlayerMap.get(clientId);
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
      this.networkManager.sendToClient(clientId, {
        type: MessageType.ERROR,
        payload: { message: '不能过牌' },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handles client disconnect
   */
  private handleClientDisconnect(clientId: string): void {
    const playerId = this.clientPlayerMap.get(clientId);
    if (!playerId) return;

    const room = this.roomManager.getPlayerRoom(playerId);
    if (room) {
      // Save state for reconnection
      this.networkManager.savePlayerState(playerId, { roomId: room.id });
      
      // Notify other players
      this.broadcastToRoom(room.id, {
        type: MessageType.ROOM_UPDATE,
        payload: { 
          room,
          message: `玩家 ${playerId} 断线，等待重连...`
        },
        timestamp: new Date()
      });
    }
  }

  /**
   * Broadcasts message to all players in a room
   */
  private broadcastToRoom(roomId: string, message: Message): void {
    const room = this.roomManager.getRoom(roomId);
    if (!room) return;

    for (const player of room.players) {
      // Find client ID for this player
      for (const [clientId, playerId] of this.clientPlayerMap.entries()) {
        if (playerId === player.id) {
          this.networkManager.sendToClient(clientId, message);
        }
      }
    }
  }

  /**
   * Stops the server
   */
  stop(): void {
    // 停止自动保存
    this.persistenceManager.stopAutoSave();
    
    // 执行最后一次保存
    const rooms = this.roomManager.getAllRooms();
    if (rooms.length > 0) {
      this.persistenceManager.saveRooms(rooms);
      console.log(`💾 已保存 ${rooms.length} 个房间的状态`);
    }
    
    this.networkManager.stopServer();
    this.networkManager.stopHeartbeat();
    console.log('🛑 服务器已停止');
  }
}
