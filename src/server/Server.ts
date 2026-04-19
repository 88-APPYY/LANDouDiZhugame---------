import { NetworkManager } from '../network/NetworkManager';
import { RoomManager } from '../managers/RoomManager';
import { GameManager } from '../managers/GameManager';
import { Message, MessageType, BidType, RoomStatus } from '../types';

/**
 * Game server that handles all game logic and client connections
 */
export class Server {
  private networkManager: NetworkManager;
  private roomManager: RoomManager;
  private gameManager: GameManager;
  private clientPlayerMap: Map<string, string> = new Map(); // clientId -> playerId

  constructor() {
    this.networkManager = new NetworkManager();
    this.roomManager = new RoomManager();
    this.gameManager = new GameManager();
    this.setupEventHandlers();
  }

  /**
   * Starts the server
   */
  async start(port: number): Promise<void> {
    await this.networkManager.startServer(port);
    this.networkManager.startHeartbeat();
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
      default:
        console.log(`⚠️  未知消息类型: ${message.type}`);
    }
  }

  /**
   * Handles room creation
   */
  private handleCreateRoom(clientId: string, message: Message): void {
    const { playerId, playerName } = message.payload;
    
    const room = this.roomManager.createRoom(playerId);
    this.roomManager.joinRoom(room.id, playerId, playerName);
    this.clientPlayerMap.set(clientId, playerId);

    this.networkManager.sendToClient(clientId, {
      type: MessageType.ROOM_UPDATE,
      payload: { room },
      timestamp: new Date()
    });

    console.log(`🏠 房间已创建: ${room.id}, 玩家: ${playerName}`);
  }

  /**
   * Handles player joining room
   */
  private handleJoinRoom(clientId: string, message: Message): void {
    const { roomId, playerId, playerName } = message.payload;

    const success = this.roomManager.joinRoom(roomId, playerId, playerName);
    
    if (success) {
      this.clientPlayerMap.set(clientId, playerId);
      const room = this.roomManager.getRoom(roomId);
      
      // Broadcast to all players in room
      this.broadcastToRoom(roomId, {
        type: MessageType.ROOM_UPDATE,
        payload: { room },
        timestamp: new Date()
      });

      console.log(`👤 玩家加入房间: ${playerName} -> ${roomId}`);

      // Auto-start if room is full
      if (room && room.players.length === 3) {
        console.log(`🎲 房间已满，准备开始游戏...`);
      }
    } else {
      this.networkManager.sendToClient(clientId, {
        type: MessageType.ERROR,
        payload: { message: '加入房间失败' },
        timestamp: new Date()
      });
    }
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
    this.networkManager.stopServer();
    this.networkManager.stopHeartbeat();
    console.log('🛑 服务器已停止');
  }
}
