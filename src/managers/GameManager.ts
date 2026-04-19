import { Room, GameState, BidType, GameResult, PlayerRole, Card, CardPlay } from '../types';
import { CardManager } from './CardManager';
import { RuleEngine } from './RuleEngine';

/**
 * GameManager handles game flow, state transitions, and turn control
 */
export class GameManager {
  private cardManager: CardManager;
  private ruleEngine: RuleEngine;

  constructor() {
    this.cardManager = new CardManager();
    this.ruleEngine = new RuleEngine();
  }

  /**
   * Initializes a new game for a room
   * @param room - Room to start game in
   */
  startGame(room: Room): void {
    if (room.players.length !== 3) {
      throw new Error('Game requires exactly 3 players');
    }

    // Create and shuffle deck
    const deck = this.cardManager.createDeck();
    const shuffled = this.cardManager.shuffle(deck);

    // Deal cards
    const { hands, bottomCards } = this.cardManager.deal(shuffled, 3);

    // Sort hands
    for (let i = 0; i < 3; i++) {
      room.players[i].hand = this.cardManager.sortHand(hands[i]);
      room.players[i].role = null; // Reset roles
    }

    // Initialize game state
    room.gameState = {
      roomId: room.id,
      deck: shuffled,
      bottomCards,
      currentPlayerIndex: 0,
      landlordIndex: null,
      currentBid: 0,
      lastPlay: null,
      passCount: 0,
      playHistory: [],
      multiplier: 1,
      bombCount: 0
    };
  }

  /**
   * Gets current game state
   * @param room - Room
   * @returns Game state or null
   */
  getGameState(room: Room): GameState | null {
    return room.gameState;
  }

  /**
   * Processes a bid from a player
   * @param room - Room
   * @param playerId - Player ID
   * @param bidType - Type of bid (PASS, BID, GRAB)
   * @returns true if bid was processed successfully
   */
  processBid(room: Room, playerId: string, bidType: BidType): boolean {
    if (!room.gameState) {
      return false;
    }

    const playerIndex = room.players.findIndex(p => p.id === playerId);
    if (playerIndex === -1) {
      return false;
    }

    // Check if it's this player's turn
    if (playerIndex !== room.gameState.currentPlayerIndex) {
      return false;
    }

    const gameState = room.gameState;

    if (bidType === BidType.BID) {
      gameState.currentBid = 1;
      gameState.landlordIndex = playerIndex;
    } else if (bidType === BidType.GRAB) {
      if (gameState.currentBid === 0) {
        return false; // Can't grab if no one has bid
      }
      gameState.currentBid += 1;
      gameState.landlordIndex = playerIndex;
      gameState.multiplier *= 2;
    }

    // Move to next player
    gameState.currentPlayerIndex = (gameState.currentPlayerIndex + 1) % 3;

    // Check if bidding is complete (all players have had a turn)
    if (gameState.currentPlayerIndex === 0) {
      this.finalizeLandlord(room);
    }

    return true;
  }

  /**
   * Finalizes landlord selection and distributes bottom cards
   * @param room - Room
   */
  private finalizeLandlord(room: Room): void {
    if (!room.gameState) {
      return;
    }

    const gameState = room.gameState;

    // If no one bid, restart bidding or reshuffle
    if (gameState.landlordIndex === null) {
      // For simplicity, make first player landlord
      gameState.landlordIndex = 0;
    }

    // Set roles
    for (let i = 0; i < room.players.length; i++) {
      if (i === gameState.landlordIndex) {
        room.players[i].role = PlayerRole.LANDLORD;
        // Give bottom cards to landlord
        room.players[i].hand.push(...gameState.bottomCards);
        room.players[i].hand = this.cardManager.sortHand(room.players[i].hand);
      } else {
        room.players[i].role = PlayerRole.FARMER;
      }
    }

    // Landlord starts
    gameState.currentPlayerIndex = gameState.landlordIndex;
  }

  /**
   * Plays cards for a player
   * @param room - Room
   * @param playerId - Player ID
   * @param cards - Cards to play
   * @returns true if play was successful
   */
  playCards(room: Room, playerId: string, cards: Card[]): boolean {
    if (!room.gameState) {
      return false;
    }

    const playerIndex = room.players.findIndex(p => p.id === playerId);
    if (playerIndex === -1) {
      return false;
    }

    // Check if it's this player's turn
    if (playerIndex !== room.gameState.currentPlayerIndex) {
      return false;
    }

    const player = room.players[playerIndex];
    const gameState = room.gameState;

    // Verify player has these cards
    for (const card of cards) {
      if (!player.hand.some(c => c.id === card.id)) {
        return false;
      }
    }

    // Validate play
    if (!this.ruleEngine.isValidPlay(cards, gameState.lastPlay?.pattern || null)) {
      return false;
    }

    // Identify pattern
    const pattern = this.ruleEngine.identifyCardPattern(cards);
    if (!pattern) {
      return false;
    }

    // Remove cards from hand
    for (const card of cards) {
      const index = player.hand.findIndex(c => c.id === card.id);
      if (index !== -1) {
        player.hand.splice(index, 1);
      }
    }

    // Record play
    const cardPlay: CardPlay = {
      playerId,
      cards,
      pattern,
      timestamp: new Date()
    };

    gameState.lastPlay = cardPlay;
    gameState.playHistory.push(cardPlay);
    gameState.passCount = 0;

    // Check for bomb
    if (pattern.type === 'bomb' || pattern.type === 'rocket') {
      gameState.bombCount++;
      gameState.multiplier *= 2;
    }

    // Move to next player
    gameState.currentPlayerIndex = (gameState.currentPlayerIndex + 1) % 3;

    return true;
  }

  /**
   * Player passes their turn
   * @param room - Room
   * @param playerId - Player ID
   * @returns true if pass was successful
   */
  pass(room: Room, playerId: string): boolean {
    if (!room.gameState) {
      return false;
    }

    const playerIndex = room.players.findIndex(p => p.id === playerId);
    if (playerIndex === -1) {
      return false;
    }

    // Check if it's this player's turn
    if (playerIndex !== room.gameState.currentPlayerIndex) {
      return false;
    }

    const gameState = room.gameState;

    // Can't pass if no one has played yet
    if (!gameState.lastPlay) {
      return false;
    }

    gameState.passCount++;

    // If 2 players pass, the last player who played gets control
    if (gameState.passCount >= 2) {
      // Find the index of the player who played last
      const lastPlayerId = gameState.lastPlay.playerId;
      const lastPlayerIndex = room.players.findIndex(p => p.id === lastPlayerId);
      
      if (lastPlayerIndex !== -1) {
        // Give control back to the player who played last
        gameState.currentPlayerIndex = lastPlayerIndex;
      }
      
      gameState.lastPlay = null;
      gameState.passCount = 0;
      
      console.log(`🎯 连续2次跳过，控制权交还给最后出牌的玩家: 索引=${lastPlayerIndex}`);
      return true;
    }

    // Move to next player
    gameState.currentPlayerIndex = (gameState.currentPlayerIndex + 1) % 3;

    return true;
  }

  /**
   * Checks if game has ended and returns result
   * @param room - Room
   * @returns Game result if game ended, null otherwise
   */
  checkGameEnd(room: Room): GameResult | null {
    if (!room.gameState) {
      return null;
    }

    const gameState = room.gameState;
    const landlordIndex = gameState.landlordIndex;

    if (landlordIndex === null) {
      return null;
    }

    // Check if any player has no cards left
    for (let i = 0; i < room.players.length; i++) {
      if (room.players[i].hand.length === 0) {
        const isLandlord = i === landlordIndex;
        const winner = isLandlord ? 'landlord' : 'farmers';
        
        const farmerIds = room.players
          .filter((_, idx) => idx !== landlordIndex)
          .map(p => p.id);

        const finalScore = gameState.multiplier;

        return {
          winner,
          landlordId: room.players[landlordIndex].id,
          farmerIds,
          finalScore,
          multiplier: gameState.multiplier,
          bombCount: gameState.bombCount
        };
      }
    }

    return null;
  }
}




