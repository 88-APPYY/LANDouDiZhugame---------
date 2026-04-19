import { Room, RoomStatus, Player, PlayerRole } from '../types';
import { v4 as uuidv4 } from 'uuid';

/**
 * RoomManager handles game room creation and player management
 */
export class RoomManager {
  private rooms: Map<string, Room> = new Map();
  private playerRoomMap: Map<string, string> = new Map(); // playerId -> roomId
  private shortIdToFullId: Map<string, string> = new Map(); // 短ID -> 完整ID

  /**
   * Generates a short 6-digit room ID
   * @returns 6-digit string ID
   */
  private generateShortId(): string {
    // 生成6位数字ID
    let id: string;
    let attempts = 0;
    do {
      id = Math.floor(100000 + Math.random() * 900000).toString();
      attempts++;
    } while (this.shortIdToFullId.has(id) && attempts < 1000);
    
    return id;
  }

  /**
   * Creates a new game room
   * @param hostId - ID of the player creating the room
   * @param roomName - 自定义房间名（可选，默认自动生成）
   * @param password - 房间密码（可选，空字符串表示无密码）
   * @returns Created room
   */
  createRoom(hostId: string, roomName?: string, password?: string): Room {
    const fullId = uuidv4();
    const shortId = this.generateShortId();
    const pwd = password || '';
    
    const room: Room = {
      id: shortId, // 使用短ID作为房间ID
      fullId: fullId, // 保存完整UUID用于内部跟踪
      name: roomName || `房间_${shortId}`,
      password: pwd,
      hasPassword: pwd.length > 0,
      players: [],
      status: RoomStatus.WAITING,
      gameState: null,
      createdAt: new Date(),
      maxPlayers: 3
    };

    this.rooms.set(shortId, room);
    this.shortIdToFullId.set(shortId, fullId);
    return room;
  }

  /**
   * 获取房间列表（用于客户端显示，不包含密码）
   * @returns 房间列表数组
   */
  getRoomList(): Omit<Room, 'password'>[] {
    return Array.from(this.rooms.values()).map(room => ({
      id: room.id,
      name: room.name,
      hasPassword: room.hasPassword,
      players: room.players.map(p => ({
        id: p.id,
        name: p.name,
        hand: [],
        role: p.role,
        isHost: p.isHost,
        isConnected: p.isConnected,
        score: p.score
      })),
      status: room.status,
      gameState: null,  // 列表中不包含游戏状态详情
      createdAt: room.createdAt,
      maxPlayers: room.maxPlayers
    }));
  }

  /**
   * 验证房间密码
   * @param roomId - 房间ID
   * @param password - 输入的密码
   * @returns 密码是否正确
   */
  verifyRoomPassword(roomId: string, password: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room) {
      return false;
    }
    // 如果房间没有密码，直接返回true
    if (!room.hasPassword) {
      return true;
    }
    return room.password === password;
  }

  /**
   * 快速加入一个可用房间
   * @param playerId - 玩家ID
   * @param playerName - 玩家名称
   * @returns 加入的房间，如果没有可用房间则返回null
   */
  quickJoinRoom(playerId: string, playerName: string): Room | null {
    // 查找等待状态且未满的房间
    for (const room of this.rooms.values()) {
      if (room.status === RoomStatus.WAITING && room.players.length < room.maxPlayers) {
        // 优先加入没有密码的房间
        if (!room.hasPassword) {
          const success = this.joinRoom(room.id, playerId, playerName);
          if (success) {
            return room;
          }
        }
      }
    }
    return null;
  }

  /**
   * Gets a room by ID
   * @param roomId - Room ID
   * @returns Room if found, null otherwise
   */
  getRoom(roomId: string): Room | null {
    return this.rooms.get(roomId) || null;
  }

  /**
   * Gets all rooms
   * @returns Array of all rooms
   */
  getAllRooms(): Room[] {
    return Array.from(this.rooms.values());
  }

  /**
   * Deletes a room
   * @param roomId - Room ID to delete
   */
  deleteRoom(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (room) {
      // Remove player mappings
      for (const player of room.players) {
        this.playerRoomMap.delete(player.id);
      }
      // Remove short ID mapping
      if (room.id) {
        this.shortIdToFullId.delete(room.id);
      }
      this.rooms.delete(roomId);
    }
  }

  /**
   * Gets the room a player is in
   * @param playerId - Player ID
   * @returns Room if player is in a room, null otherwise
   */
  getPlayerRoom(playerId: string): Room | null {
    const roomId = this.playerRoomMap.get(playerId);
    if (!roomId) {
      return null;
    }
    return this.getRoom(roomId);
  }

  /**
   * Adds a player to a room
   * @param roomId - Room ID
   * @param playerId - Player ID
   * @param playerName - Player name
   * @returns true if successful, false otherwise
   */
  joinRoom(roomId: string, playerId: string, playerName: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room) {
      return false;
    }

    // Check if room is full
    if (room.players.length >= 3) {
      return false;
    }

    // Check if player already in room
    if (room.players.some(p => p.id === playerId)) {
      return false;
    }

    // Check if player is in another room
    if (this.playerRoomMap.has(playerId)) {
      return false;
    }

    // Add player
    const isHost = room.players.length === 0;
    const player: Player = {
      id: playerId,
      name: playerName,
      hand: [],
      role: null,
      isHost,
      isConnected: true,
      score: 0
    };

    room.players.push(player);
    this.playerRoomMap.set(playerId, roomId);

    return true;
  }

  /**
   * Checks if a room is full
   * @param roomId - Room ID
   * @returns true if room has 3 players
   */
  isRoomFull(roomId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room) {
      return false;
    }
    return room.players.length >= 3;
  }

  /**
   * Gets all players in a room
   * @param roomId - Room ID
   * @returns Array of players
   */
  getRoomPlayers(roomId: string): Player[] {
    const room = this.rooms.get(roomId);
    if (!room) {
      return [];
    }
    return room.players;
  }

  /**
   * Removes a player from a room
   * @param roomId - Room ID
   * @param playerId - Player ID
   */
  leaveRoom(roomId: string, playerId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) {
      return;
    }

    const playerIndex = room.players.findIndex(p => p.id === playerId);
    if (playerIndex === -1) {
      return;
    }

    const wasHost = room.players[playerIndex].isHost;
    room.players.splice(playerIndex, 1);
    this.playerRoomMap.delete(playerId);

    // If room is empty, delete it
    if (room.players.length === 0) {
      this.deleteRoom(roomId);
      return;
    }

    // Transfer host if needed
    if (wasHost && room.players.length > 0) {
      room.players[0].isHost = true;
    }
  }

  /**
   * Updates room status
   * @param roomId - Room ID
   * @param status - New status
   */
  updateRoomStatus(roomId: string, status: RoomStatus): void {
    const room = this.rooms.get(roomId);
    if (room) {
      room.status = status;
    }
  }

  /**
   * Gets room status
   * @param roomId - Room ID
   * @returns Room status or null if room not found
   */
  getRoomStatus(roomId: string): RoomStatus | null {
    const room = this.rooms.get(roomId);
    return room ? room.status : null;
  }

  /**
   * Loads existing rooms (for persistence recovery)
   * @param rooms - Array of rooms to load
   */
  loadRooms(rooms: Room[]): void {
    for (const room of rooms) {
      // 检查房间ID是否已存在
      if (!this.rooms.has(room.id)) {
        this.rooms.set(room.id, room);
        
        // 建立玩家-房间映射
        for (const player of room.players) {
          this.playerRoomMap.set(player.id, room.id);
        }
        
        console.log(`📂 加载房间: ${room.name} (${room.id})`);
      }
    }
  }

  /**
   * Updates an existing room (for persistence)
   * @param roomId - Room ID
   * @param updates - Partial room data to update
   */
  updateRoom(roomId: string, updates: Partial<Room>): void {
    const room = this.rooms.get(roomId);
    if (room) {
      Object.assign(room, updates);
    }
  }
}



