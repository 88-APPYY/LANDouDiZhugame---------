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
  id: string;              // 短ID（6位数字，用于显示和加入）
  fullId?: string;         // 完整UUID（用于内部跟踪）
  name: string;           // 自定义房间名
  password: string;       // 房间密码（空字符串表示无密码）
  hasPassword: boolean;   // 是否有密码（用于列表显示时不暴露密码）
  players: Player[];
  status: RoomStatus;
  gameState: GameState | null;
  createdAt: Date;
  maxPlayers: number;     // 最大玩家数（默认3）
}
