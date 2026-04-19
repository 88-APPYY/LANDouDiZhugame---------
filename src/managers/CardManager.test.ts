import { CardManager } from './CardManager';
import { Suit, Rank } from '../types';

describe('CardManager', () => {
  let cardManager: CardManager;

  beforeEach(() => {
    cardManager = new CardManager();
  });

  describe('createDeck', () => {
    test('should create a deck with exactly 54 cards', () => {
      const deck = cardManager.createDeck();
      expect(deck).toHaveLength(54);
    });

    test('should create cards with unique IDs', () => {
      const deck = cardManager.createDeck();
      const ids = deck.map(card => card.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(54);
    });

    test('should include 2 jokers', () => {
      const deck = cardManager.createDeck();
      const jokers = deck.filter(card => card.suit === Suit.JOKER);
      expect(jokers).toHaveLength(2);
      
      const smallJoker = jokers.find(card => card.rank === Rank.SMALL_JOKER);
      const bigJoker = jokers.find(card => card.rank === Rank.BIG_JOKER);
      expect(smallJoker).toBeDefined();
      expect(bigJoker).toBeDefined();
    });

    test('should include 13 cards of each regular suit', () => {
      const deck = cardManager.createDeck();
      const regularSuits = [Suit.SPADE, Suit.HEART, Suit.DIAMOND, Suit.CLUB];
      
      regularSuits.forEach(suit => {
        const cardsOfSuit = deck.filter(card => card.suit === suit);
        expect(cardsOfSuit).toHaveLength(13);
      });
    });
  });

  describe('shuffle', () => {
    test('should return a deck with the same cards', () => {
      const deck = cardManager.createDeck();
      const shuffled = cardManager.shuffle(deck);
      
      expect(shuffled).toHaveLength(deck.length);
      
      // Check all cards are present
      const deckIds = deck.map(c => c.id).sort();
      const shuffledIds = shuffled.map(c => c.id).sort();
      expect(shuffledIds).toEqual(deckIds);
    });

    test('should not modify the original deck', () => {
      const deck = cardManager.createDeck();
      const originalFirstCard = deck[0];
      cardManager.shuffle(deck);
      expect(deck[0]).toBe(originalFirstCard);
    });
  });

  describe('deal', () => {
    test('should deal 17 cards to each of 3 players', () => {
      const deck = cardManager.createDeck();
      const { hands, bottomCards } = cardManager.deal(deck, 3);
      
      expect(hands).toHaveLength(3);
      expect(hands[0]).toHaveLength(17);
      expect(hands[1]).toHaveLength(17);
      expect(hands[2]).toHaveLength(17);
      expect(bottomCards).toHaveLength(3);
    });

    test('should throw error if not exactly 3 players', () => {
      const deck = cardManager.createDeck();
      expect(() => cardManager.deal(deck, 2)).toThrow('exactly 3 players');
      expect(() => cardManager.deal(deck, 4)).toThrow('exactly 3 players');
    });

    test('should throw error if deck does not have 54 cards', () => {
      const deck = cardManager.createDeck().slice(0, 50);
      expect(() => cardManager.deal(deck, 3)).toThrow('exactly 54 cards');
    });
  });

  describe('sortHand', () => {
    test('should sort cards by rank', () => {
      const hand = cardManager.createDeck().slice(0, 5);
      const sorted = cardManager.sortHand(hand);
      
      for (let i = 0; i < sorted.length - 1; i++) {
        expect(sorted[i].rank).toBeLessThanOrEqual(sorted[i + 1].rank);
      }
    });

    test('should not modify the original hand', () => {
      const hand = cardManager.createDeck().slice(0, 5);
      const originalFirstCard = hand[0];
      cardManager.sortHand(hand);
      expect(hand[0]).toBe(originalFirstCard);
    });
  });

  describe('compareCards', () => {
    test('should return negative when card1 rank < card2 rank', () => {
      const card1 = { suit: Suit.SPADE, rank: Rank.THREE, id: '1' };
      const card2 = { suit: Suit.HEART, rank: Rank.FIVE, id: '2' };
      expect(cardManager.compareCards(card1, card2)).toBeLessThan(0);
    });

    test('should return 0 when cards have equal rank', () => {
      const card1 = { suit: Suit.SPADE, rank: Rank.ACE, id: '1' };
      const card2 = { suit: Suit.HEART, rank: Rank.ACE, id: '2' };
      expect(cardManager.compareCards(card1, card2)).toBe(0);
    });

    test('should return positive when card1 rank > card2 rank', () => {
      const card1 = { suit: Suit.SPADE, rank: Rank.TWO, id: '1' };
      const card2 = { suit: Suit.HEART, rank: Rank.KING, id: '2' };
      expect(cardManager.compareCards(card1, card2)).toBeGreaterThan(0);
    });
  });
});
