import * as readline from 'readline';
import { NetworkManager } from '../network/NetworkManager';
import { Message, MessageType, BidType, Card, Room } from '../types';

/**
 * Simple terminal-based game client
 */
export class Client {
  private networkManager: NetworkManager;
  private playerId: string;
  private playerName: string;
  private currentRoom: Room | null = null;
  private rl: readline.Interface;

  constructor(playerId: string, playerName: string) {
    this.networkManager = new NetworkManager();
    this.playerId = playerId;
    this.playerName = playerName;
    
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    this.setupEventHandlers();
  }

  /**
   * Connects to server
   */
  async connect(host: string, port: number): Promise<void> {
    await this.networkManager.connect(host, port);
    this.networkManager.startClientHeartbeat();
    console.log(`✅ 已连接到服务器 ${host}:${port}`);
  }

  /**
   * Sets up network event handlers
   */
  private setupEventHandlers(): void {
    this.networkManager.onMessageReceived((message) => {
      this.handleMessage(message);
    });
  }

  /**
   * Handles incoming messages
   */
  private handleMessage(message: Message): void {
    switch (message.type) {
      case MessageType.ROOM_UPDATE:
        this.handleRoomUpdate(message);
        break;
      case MessageType.ROOM_LIST:
        this.handleRoomList(message);
        break;
      case MessageType.RECONNECT_SUCCESS:
        this.handleReconnectSuccess(message);
        break;
      case MessageType.START_GAME:
        this.handleGameStart(message);
        break;
      case MessageType.GAME_STATE_UPDATE:
        this.handleGameStateUpdate(message);
        break;
      case MessageType.GAME_END:
        this.handleGameEnd(message);
        break;
      case MessageType.ERROR:
        console.log(`❌ 错误: ${message.payload.message}`);
        break;
    }
  }

  /**
   * Handles room list response
   */
  private handleRoomList(message: Message): void {
    const rooms = message.payload.rooms;
    
    console.log('\n📋 房间列表:');
    console.log('─────────────────────────────────────');
    
    if (rooms.length === 0) {
      console.log('  暂无房间，请创建一个新房间');
    } else {
      rooms.forEach((room: any, index: number) => {
        const lockIcon = room.hasPassword ? '🔒' : '🔓';
        const statusText = this.getStatusText(room.status);
        
        console.log(`  ${index + 1}. ${lockIcon} ${room.name}`);
        console.log(`     房间ID: ${room.id}`);
        console.log(`     状态: ${statusText}`);
        console.log(`     玩家: ${room.players.length}/${room.maxPlayers}`);
        console.log('');
      });
    }
    
    console.log('─────────────────────────────────────');
  }

  /**
   * Handles reconnect success
   */
  private handleReconnectSuccess(message: Message): void {
    this.currentRoom = message.payload.room;
    
    console.log('\n🔄 重连成功！');
    console.log(`💬 ${message.payload.message}`);
    
    if (this.currentRoom?.gameState) {
      console.log('\n当前游戏状态:');
      this.displayGameState();
    } else if (this.currentRoom) {
      console.log(`房间: ${this.currentRoom.name}`);
      console.log(`玩家数: ${this.currentRoom.players.length}/${this.currentRoom.maxPlayers}`);
    }
  }

  /**
   * Gets status text
   */
  private getStatusText(status: string): string {
    const statusMap: Record<string, string> = {
      'waiting': '等待中',
      'bidding': '叫地主中',
      'playing': '游戏中',
      'finished': '已结束'
    };
    return statusMap[status] || status;
  }

  /**
   * Handles room update
   */
  private handleRoomUpdate(message: Message): void {
    this.currentRoom = message.payload.room;
    if (!this.currentRoom) return;
    
    const lockIcon = this.currentRoom.hasPassword ? '🔒' : '🔓';
    
    console.log('\n📋 房间状态更新:');
    console.log(`房间名: ${this.currentRoom.name} ${lockIcon}`);
    console.log(`房间ID: ${this.currentRoom.id}`);
    console.log(`状态: ${this.getStatusText(this.currentRoom.status)}`);
    console.log(`玩家数: ${this.currentRoom.players.length}/${this.currentRoom.maxPlayers}`);
    console.log('玩家列表:');
    this.currentRoom.players.forEach((p, i) => {
      const host = p.isHost ? ' [房主]' : '';
      const connected = p.isConnected ? ' ✓' : ' (断线)';
      console.log(`  ${i + 1}. ${p.name}${host}${connected}`);
    });
    
    if (message.payload.message) {
      console.log(`💬 ${message.payload.message}`);
    }
  }

  /**
   * Handles game start
   */
  private handleGameStart(message: Message): void {
    this.currentRoom = message.payload.room;
    console.log('\n🎮 游戏开始！');
    this.displayHand();
    console.log('\n开始叫地主阶段...');
    this.displayGameState();
  }

  /**
   * Handles game state update
   */
  private handleGameStateUpdate(message: Message): void {
    this.currentRoom = message.payload.room;
    console.log('\n📊 游戏状态更新');
    this.displayGameState();
  }

  /**
   * Handles game end
   */
  private handleGameEnd(message: Message): void {
    const result = message.payload.result;
    console.log('\n🏆 游戏结束！');
    console.log(`获胜方: ${result.winner === 'landlord' ? '地主' : '农民'}`);
    console.log(`倍数: ${result.multiplier}`);
    console.log(`炸弹数: ${result.bombCount}`);
  }

  /**
   * Displays current hand
   */
  private displayHand(): void {
    if (!this.currentRoom) return;
    
    const player = this.currentRoom.players.find(p => p.id === this.playerId);
    if (!player) return;

    console.log('\n🎴 你的手牌:');
    player.hand.forEach((card, i) => {
      console.log(`  ${i + 1}. ${this.formatCard(card)}`);
    });
  }

  /**
   * Displays game state
   */
  private displayGameState(): void {
    if (!this.currentRoom?.gameState) return;

    const gs = this.currentRoom.gameState;
    const currentPlayer = this.currentRoom.players[gs.currentPlayerIndex];
    
    console.log(`\n当前玩家: ${currentPlayer.name}`);
    
    if (gs.landlordIndex !== null) {
      const landlord = this.currentRoom.players[gs.landlordIndex];
      console.log(`地主: ${landlord.name}`);
    }
    
    if (gs.lastPlay) {
      console.log(`\n上家出牌: ${gs.lastPlay.pattern.type}`);
      gs.lastPlay.cards.forEach(card => {
        console.log(`  ${this.formatCard(card)}`);
      });
    }
    
    this.displayHand();
    
    // Show available actions
    if (currentPlayer.id === this.playerId) {
      console.log('\n轮到你了！');
      this.showActions();
    }
  }

  /**
   * Shows available actions
   */
  private showActions(): void {
    if (!this.currentRoom?.gameState) return;

    const gs = this.currentRoom.gameState;
    
    if (this.currentRoom.status === 'bidding') {
      console.log('\n可用操作:');
      console.log('  1. 叫地主 (bid)');
      console.log('  2. 不叫 (pass)');
      if (gs.currentBid > 0) {
        console.log('  3. 抢地主 (grab)');
      }
    } else if (this.currentRoom.status === 'playing') {
      console.log('\n可用操作:');
      console.log('  play <卡牌编号...> - 出牌 (例如: play 1 2 3)');
      if (gs.lastPlay) {
        console.log('  pass - 不出');
      }
    }
  }

  /**
   * Formats card for display
   */
  private formatCard(card: Card): string {
    const suitSymbols: Record<string, string> = {
      'spade': '♠',
      'heart': '♥',
      'diamond': '♦',
      'club': '♣',
      'joker': '🃏'
    };
    
    const rankNames: Record<number, string> = {
      3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
      11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2',
      16: '小王', 17: '大王'
    };
    
    return `${suitSymbols[card.suit]}${rankNames[card.rank]}`;
  }

  /**
   * Creates a room with optional name and password
   * @param roomName - 自定义房间名
   * @param password - 房间密码
   */
  createRoom(roomName?: string, password?: string): void {
    this.networkManager.sendMessage({
      type: MessageType.CREATE_ROOM,
      payload: {
        playerId: this.playerId,
        playerName: this.playerName,
        roomName,
        password
      },
      timestamp: new Date()
    });
    console.log('📤 正在创建房间...');
  }

  /**
   * Joins a room with optional password
   * @param roomId - 房间ID
   * @param password - 房间密码（可选）
   */
  joinRoom(roomId: string, password?: string): void {
    this.networkManager.sendMessage({
      type: MessageType.JOIN_ROOM,
      payload: {
        roomId,
        playerId: this.playerId,
        playerName: this.playerName,
        password
      },
      timestamp: new Date()
    });
    console.log(`📤 正在加入房间 ${roomId}...`);
  }

  /**
   * Requests room list
   */
  listRooms(): void {
    this.networkManager.sendMessage({
      type: MessageType.LIST_ROOMS,
      payload: {},
      timestamp: new Date()
    });
    console.log('📤 正在获取房间列表...');
  }

  /**
   * Quick join an available room
   */
  quickJoin(): void {
    this.networkManager.sendMessage({
      type: MessageType.QUICK_JOIN,
      payload: {
        playerId: this.playerId,
        playerName: this.playerName
      },
      timestamp: new Date()
    });
    console.log('📤 正在快速加入房间...');
  }

  /**
   * Attempts to reconnect
   */
  reconnect(): void {
    this.networkManager.sendMessage({
      type: MessageType.RECONNECT,
      payload: {
        playerId: this.playerId
      },
      timestamp: new Date()
    });
    console.log('📤 正在尝试重连...');
  }

  /**
   * Requests state sync
   */
  syncState(): void {
    this.networkManager.sendMessage({
      type: MessageType.SYNC_STATE,
      payload: {},
      timestamp: new Date()
    });
    console.log('📤 正在同步游戏状态...');
  }

  /**
   * Starts game (host only)
   */
  startGame(): void {
    this.networkManager.sendMessage({
      type: MessageType.START_GAME,
      payload: {},
      timestamp: new Date()
    });
    console.log('📤 正在开始游戏...');
  }

  /**
   * Bids for landlord
   */
  bid(bidType: BidType): void {
    this.networkManager.sendMessage({
      type: MessageType.BID,
      payload: { bidType },
      timestamp: new Date()
    });
  }

  /**
   * Plays cards
   */
  playCards(cardIndices: number[]): void {
    if (!this.currentRoom) return;
    
    const player = this.currentRoom.players.find(p => p.id === this.playerId);
    if (!player) return;

    const cards = cardIndices.map(i => player.hand[i - 1]).filter(c => c);
    
    this.networkManager.sendMessage({
      type: MessageType.PLAY_CARDS,
      payload: { cards },
      timestamp: new Date()
    });
  }

  /**
   * Passes turn
   */
  pass(): void {
    this.networkManager.sendMessage({
      type: MessageType.PASS,
      payload: {},
      timestamp: new Date()
    });
  }

  /**
   * Starts interactive mode
   */
  startInteractive(): void {
    console.log('\n欢迎来到斗地主游戏！');
    console.log('可用命令:');
    console.log('  list - 查看房间列表');
    console.log('  create [房间名] [密码] - 创建房间（房间名和密码可选）');
    console.log('  join <房间ID> [密码] - 加入房间（密码可选）');
    console.log('  quick - 快速加入可用房间');
    console.log('  reconnect - 尝试重新连接');
    console.log('  sync - 同步游戏状态');
    console.log('  start - 开始游戏 (房主)');
    console.log('  bid - 叫地主');
    console.log('  pass - 不叫/不出');
    console.log('  grab - 抢地主');
    console.log('  play <卡牌编号...> - 出牌');
    console.log('  quit - 退出\n');

    this.rl.on('line', (input) => {
      const parts = input.trim().split(' ');
      const command = parts[0];

      switch (command) {
        case 'list':
          this.listRooms();
          break;
        case 'create':
          // create [房间名] [密码]
          this.createRoom(parts[1], parts[2]);
          break;
        case 'join':
          // join <房间ID> [密码]
          if (parts[1]) {
            this.joinRoom(parts[1], parts[2]);
          } else {
            console.log('用法: join <房间ID> [密码]');
          }
          break;
        case 'quick':
          this.quickJoin();
          break;
        case 'reconnect':
          this.reconnect();
          break;
        case 'sync':
          this.syncState();
          break;
        case 'start':
          this.startGame();
          break;
        case 'bid':
          this.bid(BidType.BID);
          break;
        case 'pass':
          if (this.currentRoom?.status === 'bidding') {
            this.bid(BidType.PASS);
          } else {
            this.pass();
          }
          break;
        case 'grab':
          this.bid(BidType.GRAB);
          break;
        case 'play':
          const indices = parts.slice(1).map(n => parseInt(n));
          if (indices.length > 0) {
            this.playCards(indices);
          } else {
            console.log('用法: play <卡牌编号...>');
          }
          break;
        case 'quit':
          console.log('再见！');
          this.rl.close();
          process.exit(0);
          break;
        default:
          console.log('未知命令');
      }
    });
  }

  /**
   * Disconnects from server
   */
  disconnect(): void {
    this.networkManager.disconnect();
    this.networkManager.stopHeartbeat();
    this.rl.close();
  }
}
