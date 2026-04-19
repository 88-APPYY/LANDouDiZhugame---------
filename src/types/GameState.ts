import { Card } from './Card';
import { CardPlay } from './CardPattern';

/**
 * Game state interface representing the current state of a game
 */
export interface GameState {
  roomId: string;
  deck: Card[];
  bottomCards: Card[];
  currentPlayerIndex: number;
  landlordIndex: number | null;
  currentBid: number;
  lastPlay: CardPlay | null;
  passCount: number;
  playHistory: CardPlay[];
  multiplier: number;  // Game multiplier
  bombCount: number;   // Number of bombs played
}

/**
 * Bid type for landlord bidding phase
 */
export enum BidType {
  PASS = 'pass',           // 不叫
  BID = 'bid',             // 叫地主
  GRAB = 'grab'            // 抢地主
}

/**
 * Game result interface
 */
export interface GameResult {
  winner: 'landlord' | 'farmers';
  landlordId: string;
  farmerIds: string[];
  finalScore: number;
  multiplier: number;
  bombCount: number;
}
