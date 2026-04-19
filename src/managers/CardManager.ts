import { Card, Suit, Rank } from '../types';

/**
 * CardManager handles card deck creation, shuffling, and dealing
 */
export class CardManager {
  /**
   * Creates a standard 54-card deck for Doudizhu
   * 52 regular cards (4 suits × 13 ranks) + 2 jokers
   * @returns Array of 54 cards with unique IDs
   */
  createDeck(): Card[] {
    const deck: Card[] = [];
    let cardIdCounter = 0;

    // Create regular cards (52 cards: 4 suits × 13 ranks)
    const regularSuits = [Suit.SPADE, Suit.HEART, Suit.DIAMOND, Suit.CLUB];
    const regularRanks = [
      Rank.THREE, Rank.FOUR, Rank.FIVE, Rank.SIX, Rank.SEVEN,
      Rank.EIGHT, Rank.NINE, Rank.TEN, Rank.JACK, Rank.QUEEN,
      Rank.KING, Rank.ACE, Rank.TWO
    ];

    for (const suit of regularSuits) {
      for (const rank of regularRanks) {
        deck.push({
          suit,
          rank,
          id: `${suit}-${rank}-${cardIdCounter++}`
        });
      }
    }

    // Add Small Joker
    deck.push({
      suit: Suit.JOKER,
      rank: Rank.SMALL_JOKER,
      id: `joker-small-${cardIdCounter++}`
    });

    // Add Big Joker
    deck.push({
      suit: Suit.JOKER,
      rank: Rank.BIG_JOKER,
      id: `joker-big-${cardIdCounter++}`
    });

    return deck;
  }

  /**
   * Shuffles a deck of cards using the Fisher-Yates algorithm
   * @param deck - The deck to shuffle
   * @returns A new shuffled deck (does not modify original)
   */
  shuffle(deck: Card[]): Card[] {
    const shuffled = [...deck]; // Create a copy to avoid mutating original
    
    // Fisher-Yates shuffle algorithm
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    
    return shuffled;
  }

  /**
   * Deals cards to players
   * @param deck - The deck to deal from (should be shuffled)
   * @param numPlayers - Number of players (must be 3 for Doudizhu)
   * @returns Object containing player hands and bottom cards
   */
  deal(deck: Card[], numPlayers: number): { hands: Card[][], bottomCards: Card[] } {
    if (numPlayers !== 3) {
      throw new Error('Doudizhu requires exactly 3 players');
    }

    if (deck.length !== 54) {
      throw new Error('Deck must contain exactly 54 cards');
    }

    const hands: Card[][] = [[], [], []];
    const bottomCards: Card[] = [];

    // Deal 17 cards to each player (51 cards total)
    for (let i = 0; i < 51; i++) {
      const playerIndex = i % 3;
      hands[playerIndex].push(deck[i]);
    }

    // Remaining 3 cards become bottom cards
    for (let i = 51; i < 54; i++) {
      bottomCards.push(deck[i]);
    }

    return { hands, bottomCards };
  }

  /**
   * Sorts a hand of cards by rank and suit
   * @param hand - The hand to sort
   * @returns A new sorted hand (does not modify original)
   */
  sortHand(hand: Card[]): Card[] {
    return [...hand].sort((a, b) => {
      // First sort by rank
      if (a.rank !== b.rank) {
        return a.rank - b.rank;
      }
      // If ranks are equal, sort by suit
      const suitOrder = {
        [Suit.DIAMOND]: 0,
        [Suit.CLUB]: 1,
        [Suit.HEART]: 2,
        [Suit.SPADE]: 3,
        [Suit.JOKER]: 4
      };
      return suitOrder[a.suit] - suitOrder[b.suit];
    });
  }

  /**
   * Compares two cards by rank
   * @param card1 - First card
   * @param card2 - Second card
   * @returns Negative if card1 < card2, 0 if equal, positive if card1 > card2
   */
  compareCards(card1: Card, card2: Card): number {
    return card1.rank - card2.rank;
  }
}
