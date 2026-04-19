import { Card } from './Card';

/**
 * Player role in the game
 */
export enum PlayerRole {
  LANDLORD = 'landlord',  // 地主
  FARMER = 'farmer'       // 农民
}

/**
 * Player interface representing a game participant
 */
export interface Player {
  id: string;
  name: string;
  hand: Card[];
  role: PlayerRole | null;
  isHost: boolean;
  isConnected: boolean;
  score: number;
}
