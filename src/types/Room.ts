import { Player } from './Player';
import { GameState } from './GameState';

/**
 * Room status enumeration
 */
export enum RoomStatus {
  WAITING = 'waiting',      // Waiting for players
  BIDDING = 'bidding',      // Landlord bidding phase
  PLAYING = 'playing',      // Game in progress
  FINISHED = 'finished'     // Game finished
}

/**
 * Room interface representing a game room
 */
export interface Room {
  id: string;
  players: Player[];
  status: RoomStatus;
  gameState: GameState | null;
  createdAt: Date;
}
