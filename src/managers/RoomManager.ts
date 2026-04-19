import { Room, RoomStatus, Player, PlayerRole } from '../types';
import { v4 as uuidv4 } from 'uuid';

/**
 * RoomManager handles game room creation and player management
 */
export class RoomManager {
  private rooms: Map<string, Room> = new Map();
  private playerRoomMap: Map<string, string> = new Map(); // playerId -> roomId

  /**
   * Creates a new game room
   * @param hostId - ID of the player creating the room
   * @returns Created room
   */
  createRoom(hostId: string): Room {
    const roomId = uuidv4();
    
    const room: Room = {
      id: roomId,
      players: [],
      status: RoomStatus.WAITING,
      gameState: null,
      createdAt: new Date()
    };

    this.rooms.set(roomId, room);
    return room;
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
}



