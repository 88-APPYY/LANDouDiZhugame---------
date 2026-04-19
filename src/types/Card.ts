/**
 * Card suit enumeration
 */
export enum Suit {
  SPADE = 'spade',      // 黑桃
  HEART = 'heart',      // 红心
  DIAMOND = 'diamond',  // 方块
  CLUB = 'club',        // 梅花
  JOKER = 'joker'       // 王
}

/**
 * Card rank enumeration with numeric values for comparison
 */
export enum Rank {
  THREE = 3,
  FOUR = 4,
  FIVE = 5,
  SIX = 6,
  SEVEN = 7,
  EIGHT = 8,
  NINE = 9,
  TEN = 10,
  JACK = 11,
  QUEEN = 12,
  KING = 13,
  ACE = 14,
  TWO = 15,
  SMALL_JOKER = 16,
  BIG_JOKER = 17
}

/**
 * Card interface representing a single playing card
 */
export interface Card {
  suit: Suit;
  rank: Rank;
  id: string;  // Unique identifier
}
