import { RuleEngine } from './RuleEngine';
import { Card, Suit, Rank, PatternType } from '../types';

describe('RuleEngine', () => {
  let ruleEngine: RuleEngine;

  beforeEach(() => {
    ruleEngine = new RuleEngine();
  });

  // Helper to create cards
  const createCard = (rank: Rank, suit: Suit = Suit.SPADE, id?: string): Card => ({
    rank,
    suit,
    id: id || `${suit}-${rank}-0`
  });

  describe('Basic Patterns', () => {
    test('should identify single card', () => {
      const cards = [createCard(Rank.ACE)];
      expect(ruleEngine.isSingle(cards)).toBe(true);
      
      const pattern = ruleEngine.identifyCardPattern(cards);
      expect(pattern?.type).toBe(PatternType.SINGLE);
      expect(pattern?.value).toBe(Rank.ACE);
    });

    test('should identify pair', () => {
      const cards = [
        createCard(Rank.FIVE, Suit.SPADE),
        createCard(Rank.FIVE, Suit.HEART)
      ];
      expect(ruleEngine.isPair(cards)).toBe(true);
      
      const pattern = ruleEngine.identifyCardPattern(cards);
      expect(pattern?.type).toBe(PatternType.PAIR);
      expect(pattern?.value).toBe(Rank.FIVE);
    });

    test('should identify triple', () => {
      const cards = [
        createCard(Rank.KING, Suit.SPADE),
        createCard(Rank.KING, Suit.HEART),
        createCard(Rank.KING, Suit.DIAMOND)
      ];
      expect(ruleEngine.isTriple(cards)).toBe(true);
      
      const pattern = ruleEngine.identifyCardPattern(cards);
      expect(pattern?.type).toBe(PatternType.TRIPLE);
      expect(pattern?.value).toBe(Rank.KING);
    });
  });

  describe('Combination Patterns', () => {
    test('should identify triple with single', () => {
      const cards = [
        createCard(Rank.SEVEN, Suit.SPADE),
        createCard(Rank.SEVEN, Suit.HEART),
        createCard(Rank.SEVEN, Suit.DIAMOND),
        createCard(Rank.THREE, Suit.CLUB)
      ];
      expect(ruleEngine.isTripleWithSingle(cards)).toBe(true);
      
      const pattern = ruleEngine.identifyCardPattern(cards);
      expect(pattern?.type).toBe(PatternType.TRIPLE_WITH_SINGLE);
      expect(pattern?.value).toBe(Rank.SEVEN);
    });

    test('should identify triple with pair', () => {
      const cards = [
        createCard(Rank.NINE, Suit.SPADE),
        createCard(Rank.NINE, Suit.HEART),
        createCard(Rank.NINE, Suit.DIAMOND),
        createCard(Rank.FOUR, Suit.CLUB),
        createCard(Rank.FOUR, Suit.SPADE)
      ];
      expect(ruleEngine.isTripleWithPair(cards)).toBe(true);
      
      const pattern = ruleEngine.identifyCardPattern(cards);
      expect(pattern?.type).toBe(PatternType.TRIPLE_WITH_PAIR);
      expect(pattern?.value).toBe(Rank.NINE);
    });
  });

  describe('Consecutive Patterns', () => {
    test('should identify straight (5 cards)', () => {
      const cards = [
        createCard(Rank.THREE),
        createCard(Rank.FOUR),
        createCard(Rank.FIVE),
        createCard(Rank.SIX),
        createCard(Rank.SEVEN)
      ];
      expect(ruleEngine.isStraight(cards)).toBe(true);
      
      const pattern = ruleEngine.identifyCardPattern(cards);
      expect(pattern?.type).toBe(PatternType.STRAIGHT);
      expect(pattern?.value).toBe(Rank.SEVEN);
      expect(pattern?.length).toBe(5);
    });

    test('should not identify straight with 2', () => {
      const cards = [
        createCard(Rank.JACK),
        createCard(Rank.QUEEN),
        createCard(Rank.KING),
        createCard(Rank.ACE),
        createCard(Rank.TWO)
      ];
      expect(ruleEngine.isStraight(cards)).toBe(false);
    });

    test('should identify consecutive pairs', () => {
      const cards = [
        createCard(Rank.FIVE, Suit.SPADE),
        createCard(Rank.FIVE, Suit.HEART),
        createCard(Rank.SIX, Suit.SPADE),
        createCard(Rank.SIX, Suit.HEART),
        createCard(Rank.SEVEN, Suit.SPADE),
        createCard(Rank.SEVEN, Suit.HEART)
      ];
      expect(ruleEngine.isConsecutivePairs(cards)).toBe(true);
      
      const pattern = ruleEngine.identifyCardPattern(cards);
      expect(pattern?.type).toBe(PatternType.CONSECUTIVE_PAIRS);
      expect(pattern?.value).toBe(Rank.SEVEN);
      expect(pattern?.length).toBe(3);
    });

    test('should identify plane (2 consecutive triples)', () => {
      const cards = [
        createCard(Rank.FOUR, Suit.SPADE),
        createCard(Rank.FOUR, Suit.HEART),
        createCard(Rank.FOUR, Suit.DIAMOND),
        createCard(Rank.FIVE, Suit.SPADE),
        createCard(Rank.FIVE, Suit.HEART),
        createCard(Rank.FIVE, Suit.DIAMOND)
      ];
      expect(ruleEngine.isPlane(cards)).toBe(true);
      
      const pattern = ruleEngine.identifyCardPattern(cards);
      expect(pattern?.type).toBe(PatternType.PLANE);
      expect(pattern?.value).toBe(Rank.FIVE);
      expect(pattern?.length).toBe(2);
    });
  });

  describe('Special Patterns', () => {
    test('should identify bomb', () => {
      const cards = [
        createCard(Rank.TEN, Suit.SPADE),
        createCard(Rank.TEN, Suit.HEART),
        createCard(Rank.TEN, Suit.DIAMOND),
        createCard(Rank.TEN, Suit.CLUB)
      ];
      expect(ruleEngine.isBomb(cards)).toBe(true);
      
      const pattern = ruleEngine.identifyCardPattern(cards);
      expect(pattern?.type).toBe(PatternType.BOMB);
      expect(pattern?.value).toBe(Rank.TEN);
    });

    test('should identify rocket', () => {
      const cards = [
        createCard(Rank.SMALL_JOKER, Suit.JOKER),
        createCard(Rank.BIG_JOKER, Suit.JOKER)
      ];
      expect(ruleEngine.isRocket(cards)).toBe(true);
      
      const pattern = ruleEngine.identifyCardPattern(cards);
      expect(pattern?.type).toBe(PatternType.ROCKET);
    });
  });

  describe('Pattern Comparison', () => {
    test('should compare same type patterns by value', () => {
      const pattern1 = ruleEngine.identifyCardPattern([createCard(Rank.FIVE)])!;
      const pattern2 = ruleEngine.identifyCardPattern([createCard(Rank.SEVEN)])!;
      
      expect(ruleEngine.canBeat(pattern2, pattern1)).toBe(true);
      expect(ruleEngine.canBeat(pattern1, pattern2)).toBe(false);
    });

    test('should not allow different types to beat each other', () => {
      const single = ruleEngine.identifyCardPattern([createCard(Rank.ACE)])!;
      const pair = ruleEngine.identifyCardPattern([
        createCard(Rank.THREE, Suit.SPADE),
        createCard(Rank.THREE, Suit.HEART)
      ])!;
      
      expect(ruleEngine.canBeat(single, pair)).toBe(false);
      expect(ruleEngine.canBeat(pair, single)).toBe(false);
    });

    test('bomb should beat non-bomb patterns', () => {
      const bomb = ruleEngine.identifyCardPattern([
        createCard(Rank.FIVE, Suit.SPADE),
        createCard(Rank.FIVE, Suit.HEART),
        createCard(Rank.FIVE, Suit.DIAMOND),
        createCard(Rank.FIVE, Suit.CLUB)
      ])!;
      const triple = ruleEngine.identifyCardPattern([
        createCard(Rank.ACE, Suit.SPADE),
        createCard(Rank.ACE, Suit.HEART),
        createCard(Rank.ACE, Suit.DIAMOND)
      ])!;
      
      expect(ruleEngine.canBeat(bomb, triple)).toBe(true);
    });

    test('higher bomb should beat lower bomb', () => {
      const bomb1 = ruleEngine.identifyCardPattern([
        createCard(Rank.FIVE, Suit.SPADE),
        createCard(Rank.FIVE, Suit.HEART),
        createCard(Rank.FIVE, Suit.DIAMOND),
        createCard(Rank.FIVE, Suit.CLUB)
      ])!;
      const bomb2 = ruleEngine.identifyCardPattern([
        createCard(Rank.KING, Suit.SPADE),
        createCard(Rank.KING, Suit.HEART),
        createCard(Rank.KING, Suit.DIAMOND),
        createCard(Rank.KING, Suit.CLUB)
      ])!;
      
      expect(ruleEngine.canBeat(bomb2, bomb1)).toBe(true);
      expect(ruleEngine.canBeat(bomb1, bomb2)).toBe(false);
    });

    test('rocket should beat everything', () => {
      const rocket = ruleEngine.identifyCardPattern([
        createCard(Rank.SMALL_JOKER, Suit.JOKER),
        createCard(Rank.BIG_JOKER, Suit.JOKER)
      ])!;
      const bomb = ruleEngine.identifyCardPattern([
        createCard(Rank.TWO, Suit.SPADE),
        createCard(Rank.TWO, Suit.HEART),
        createCard(Rank.TWO, Suit.DIAMOND),
        createCard(Rank.TWO, Suit.CLUB)
      ])!;
      
      expect(ruleEngine.canBeat(rocket, bomb)).toBe(true);
    });

    test('should require same length for straights', () => {
      const straight5 = ruleEngine.identifyCardPattern([
        createCard(Rank.THREE),
        createCard(Rank.FOUR),
        createCard(Rank.FIVE),
        createCard(Rank.SIX),
        createCard(Rank.SEVEN)
      ])!;
      const straight6 = ruleEngine.identifyCardPattern([
        createCard(Rank.FIVE),
        createCard(Rank.SIX),
        createCard(Rank.SEVEN),
        createCard(Rank.EIGHT),
        createCard(Rank.NINE),
        createCard(Rank.TEN)
      ])!;
      
      expect(ruleEngine.canBeat(straight6, straight5)).toBe(false);
    });
  });

  describe('Play Validation', () => {
    test('should allow any valid pattern as first play', () => {
      const cards = [createCard(Rank.FIVE)];
      expect(ruleEngine.isValidPlay(cards, null)).toBe(true);
    });

    test('should reject invalid pattern', () => {
      const cards = [
        createCard(Rank.THREE),
        createCard(Rank.FIVE)
      ];
      expect(ruleEngine.isValidPlay(cards, null)).toBe(false);
    });

    test('should validate play can beat previous', () => {
      const previous = ruleEngine.identifyCardPattern([createCard(Rank.FIVE)])!;
      const validCards = [createCard(Rank.SEVEN)];
      const invalidCards = [createCard(Rank.THREE)];
      
      expect(ruleEngine.isValidPlay(validCards, previous)).toBe(true);
      expect(ruleEngine.isValidPlay(invalidCards, previous)).toBe(false);
    });
  });
});
