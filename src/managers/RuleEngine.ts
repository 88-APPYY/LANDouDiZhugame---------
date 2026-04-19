import { Card, CardPattern, PatternType, Rank } from '../types';

/**
 * RuleEngine handles card pattern recognition and validation
 */
export class RuleEngine {
  /**
   * Identifies the pattern of a set of cards
   * @param cards - Cards to identify
   * @returns CardPattern if valid, null otherwise
   */
  identifyCardPattern(cards: Card[]): CardPattern | null {
    if (cards.length === 0) {
      return null;
    }

    // Try to identify patterns in order of specificity
    if (this.isRocket(cards)) {
      return this.createRocketPattern(cards);
    }
    if (this.isBomb(cards)) {
      return this.createBombPattern(cards);
    }
    if (this.isPlane(cards)) {
      return this.createPlanePattern(cards);
    }
    if (this.isConsecutivePairs(cards)) {
      return this.createConsecutivePairsPattern(cards);
    }
    if (this.isStraight(cards)) {
      return this.createStraightPattern(cards);
    }
    if (this.isTripleWithPair(cards)) {
      return this.createTripleWithPairPattern(cards);
    }
    if (this.isTripleWithSingle(cards)) {
      return this.createTripleWithSinglePattern(cards);
    }
    if (this.isTriple(cards)) {
      return this.createTriplePattern(cards);
    }
    if (this.isPair(cards)) {
      return this.createPairPattern(cards);
    }
    if (this.isSingle(cards)) {
      return this.createSinglePattern(cards);
    }

    return null;
  }

  /**
   * Checks if cards form a single card
   */
  isSingle(cards: Card[]): boolean {
    return cards.length === 1;
  }

  /**
   * Checks if cards form a pair (2 cards of same rank)
   */
  isPair(cards: Card[]): boolean {
    if (cards.length !== 2) {
      return false;
    }
    return cards[0].rank === cards[1].rank;
  }

  /**
   * Checks if cards form a triple (3 cards of same rank)
   */
  isTriple(cards: Card[]): boolean {
    if (cards.length !== 3) {
      return false;
    }
    return cards[0].rank === cards[1].rank && cards[1].rank === cards[2].rank;
  }

  /**
   * Checks if cards form a triple with single (3 + 1)
   */
  isTripleWithSingle(cards: Card[]): boolean {
    if (cards.length !== 4) {
      return false;
    }

    const rankCounts = this.getRankCounts(cards);
    const counts = Object.values(rankCounts);
    
    return counts.includes(3) && counts.includes(1);
  }

  /**
   * Checks if cards form a triple with pair (3 + 2)
   */
  isTripleWithPair(cards: Card[]): boolean {
    if (cards.length !== 5) {
      return false;
    }

    const rankCounts = this.getRankCounts(cards);
    const counts = Object.values(rankCounts);
    
    return counts.includes(3) && counts.includes(2);
  }

  /**
   * Checks if cards form a straight (at least 5 consecutive cards)
   */
  isStraight(cards: Card[]): boolean {
    if (cards.length < 5) {
      return false;
    }

    // Straights cannot include 2 or jokers
    if (cards.some(c => c.rank >= Rank.TWO)) {
      return false;
    }

    const ranks = cards.map(c => c.rank).sort((a, b) => a - b);
    
    // Check all cards have different ranks
    const uniqueRanks = new Set(ranks);
    if (uniqueRanks.size !== cards.length) {
      return false;
    }

    // Check consecutive
    for (let i = 0; i < ranks.length - 1; i++) {
      if (ranks[i + 1] - ranks[i] !== 1) {
        return false;
      }
    }

    return true;
  }

  /**
   * Checks if cards form consecutive pairs (at least 3 pairs)
   */
  isConsecutivePairs(cards: Card[]): boolean {
    if (cards.length < 6 || cards.length % 2 !== 0) {
      return false;
    }

    const rankCounts = this.getRankCounts(cards);
    const ranks = Object.keys(rankCounts).map(Number).sort((a, b) => a - b);

    // All ranks must appear exactly twice
    if (!Object.values(rankCounts).every(count => count === 2)) {
      return false;
    }

    // Cannot include 2 or jokers
    if (ranks.some(r => r >= Rank.TWO)) {
      return false;
    }

    // Must be consecutive
    for (let i = 0; i < ranks.length - 1; i++) {
      if (ranks[i + 1] - ranks[i] !== 1) {
        return false;
      }
    }

    return true;
  }

  /**
   * Checks if cards form a plane (consecutive triples)
   */
  isPlane(cards: Card[]): boolean {
    const minPlaneSize = 6; // At least 2 triples
    if (cards.length < minPlaneSize) {
      return false;
    }

    const rankCounts = this.getRankCounts(cards);
    const triples = Object.entries(rankCounts)
      .filter(([_, count]) => count >= 3)
      .map(([rank, _]) => Number(rank))
      .sort((a, b) => a - b);

    if (triples.length < 2) {
      return false;
    }

    // Cannot include 2 or jokers
    if (triples.some(r => r >= Rank.TWO)) {
      return false;
    }

    // Check if triples are consecutive
    for (let i = 0; i < triples.length - 1; i++) {
      if (triples[i + 1] - triples[i] !== 1) {
        return false;
      }
    }

    // Calculate expected card count
    const numTriples = triples.length;
    const tripleCards = numTriples * 3;
    const attachedCards = cards.length - tripleCards;

    // Plane can have 0, numTriples, or 2*numTriples attached cards
    return attachedCards === 0 || attachedCards === numTriples || attachedCards === 2 * numTriples;
  }

  /**
   * Checks if cards form a bomb (4 cards of same rank)
   */
  isBomb(cards: Card[]): boolean {
    if (cards.length !== 4) {
      return false;
    }
    return cards.every(c => c.rank === cards[0].rank);
  }

  /**
   * Checks if cards form a rocket (both jokers)
   */
  isRocket(cards: Card[]): boolean {
    if (cards.length !== 2) {
      return false;
    }
    const ranks = cards.map(c => c.rank).sort((a, b) => a - b);
    return ranks[0] === Rank.SMALL_JOKER && ranks[1] === Rank.BIG_JOKER;
  }

  // Helper methods to create patterns

  private createSinglePattern(cards: Card[]): CardPattern {
    return {
      type: PatternType.SINGLE,
      cards,
      value: cards[0].rank
    };
  }

  private createPairPattern(cards: Card[]): CardPattern {
    return {
      type: PatternType.PAIR,
      cards,
      value: cards[0].rank
    };
  }

  private createTriplePattern(cards: Card[]): CardPattern {
    return {
      type: PatternType.TRIPLE,
      cards,
      value: cards[0].rank
    };
  }

  private createTripleWithSinglePattern(cards: Card[]): CardPattern {
    const rankCounts = this.getRankCounts(cards);
    const tripleRank = Number(Object.entries(rankCounts).find(([_, count]) => count === 3)![0]);
    
    return {
      type: PatternType.TRIPLE_WITH_SINGLE,
      cards,
      value: tripleRank
    };
  }

  private createTripleWithPairPattern(cards: Card[]): CardPattern {
    const rankCounts = this.getRankCounts(cards);
    const tripleRank = Number(Object.entries(rankCounts).find(([_, count]) => count === 3)![0]);
    
    return {
      type: PatternType.TRIPLE_WITH_PAIR,
      cards,
      value: tripleRank
    };
  }

  private createStraightPattern(cards: Card[]): CardPattern {
    const ranks = cards.map(c => c.rank).sort((a, b) => a - b);
    
    return {
      type: PatternType.STRAIGHT,
      cards,
      value: ranks[ranks.length - 1], // Highest card
      length: cards.length
    };
  }

  private createConsecutivePairsPattern(cards: Card[]): CardPattern {
    const ranks = Object.keys(this.getRankCounts(cards)).map(Number).sort((a, b) => a - b);
    
    return {
      type: PatternType.CONSECUTIVE_PAIRS,
      cards,
      value: ranks[ranks.length - 1], // Highest rank
      length: ranks.length
    };
  }

  private createPlanePattern(cards: Card[]): CardPattern {
    const rankCounts = this.getRankCounts(cards);
    const triples = Object.entries(rankCounts)
      .filter(([_, count]) => count >= 3)
      .map(([rank, _]) => Number(rank))
      .sort((a, b) => a - b);
    
    return {
      type: PatternType.PLANE,
      cards,
      value: triples[triples.length - 1], // Highest triple
      length: triples.length
    };
  }

  private createBombPattern(cards: Card[]): CardPattern {
    return {
      type: PatternType.BOMB,
      cards,
      value: cards[0].rank
    };
  }

  private createRocketPattern(cards: Card[]): CardPattern {
    return {
      type: PatternType.ROCKET,
      cards,
      value: Rank.BIG_JOKER // Rocket has highest value
    };
  }

  /**
   * Checks if current pattern can beat previous pattern
   * @param current - Current pattern to play
   * @param previous - Previous pattern on table
   * @returns true if current can beat previous
   */
  canBeat(current: CardPattern, previous: CardPattern): boolean {
    // Rocket beats everything
    if (current.type === PatternType.ROCKET) {
      return true;
    }

    // Bomb beats non-bomb patterns
    if (current.type === PatternType.BOMB) {
      if (previous.type === PatternType.ROCKET) {
        return false;
      }
      if (previous.type === PatternType.BOMB) {
        return current.value > previous.value;
      }
      return true; // Bomb beats all non-bomb patterns
    }

    // Rocket cannot be beaten by non-rocket
    if (previous.type === PatternType.ROCKET) {
      return false;
    }

    // Non-rocket bomb cannot be beaten by non-bomb
    if (previous.type === PatternType.BOMB) {
      return false;
    }

    // Same type comparison
    if (current.type !== previous.type) {
      return false;
    }

    // For patterns with length, must match length
    if (current.length !== undefined && previous.length !== undefined) {
      if (current.length !== previous.length) {
        return false;
      }
    }

    // Compare values
    return current.value > previous.value;
  }

  /**
   * Validates if a play is legal
   * @param cards - Cards to play
   * @param previousPlay - Previous play on table (null if first play)
   * @returns true if play is valid
   */
  isValidPlay(cards: Card[], previousPlay: CardPattern | null): boolean {
    // Identify the pattern
    const pattern = this.identifyCardPattern(cards);
    if (!pattern) {
      return false;
    }

    // If no previous play, any valid pattern is allowed
    if (!previousPlay) {
      return true;
    }

    // Check if current pattern can beat previous
    return this.canBeat(pattern, previousPlay);
  }

  /**
   * Helper to count cards by rank
   */
  private getRankCounts(cards: Card[]): Record<number, number> {
    const counts: Record<number, number> = {};
    for (const card of cards) {
      counts[card.rank] = (counts[card.rank] || 0) + 1;
    }
    return counts;
  }
}
