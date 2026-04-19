import { Suit, Rank, Card } from './Card';

describe('Card Types', () => {
  test('should create a valid card object', () => {
    const card: Card = {
      suit: Suit.SPADE,
      rank: Rank.ACE,
      id: 'spade-ace-1'
    };

    expect(card.suit).toBe(Suit.SPADE);
    expect(card.rank).toBe(Rank.ACE);
    expect(card.id).toBe('spade-ace-1');
  });

  test('should have correct rank values', () => {
    expect(Rank.THREE).toBe(3);
    expect(Rank.ACE).toBe(14);
    expect(Rank.TWO).toBe(15);
    expect(Rank.SMALL_JOKER).toBe(16);
    expect(Rank.BIG_JOKER).toBe(17);
  });

  test('should have all suit types', () => {
    expect(Suit.SPADE).toBe('spade');
    expect(Suit.HEART).toBe('heart');
    expect(Suit.DIAMOND).toBe('diamond');
    expect(Suit.CLUB).toBe('club');
    expect(Suit.JOKER).toBe('joker');
  });
});
