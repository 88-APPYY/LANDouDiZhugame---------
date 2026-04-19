# 设计文档

## 概述

本系统采用客户端-服务器架构，支持局域网内的多人斗地主游戏。系统分为三个主要层次：网络通信层、游戏逻辑层和用户界面层。服务器负责游戏状态管理和规则验证，客户端负责用户交互和状态展示。

核心设计原则：
- 服务器权威：所有游戏逻辑和状态由服务器维护，防止作弊
- 状态同步：使用事件驱动模型实时同步游戏状态
- 模块化设计：网络、游戏逻辑、UI分离，便于测试和维护
- 容错机制：处理网络断线、超时等异常情况

## 架构

### 系统架构图

```mermaid
graph TB
    subgraph Client1[客户端 1]
        UI1[用户界面]
        CL1[客户端逻辑]
        NC1[网络客户端]
    end
    
    subgraph Client2[客户端 2]
        UI2[用户界面]
        CL2[客户端逻辑]
        NC2[网络客户端]
    end
    
    subgraph Client3[客户端 3]
        UI3[用户界面]
        CL3[客户端逻辑]
        NC3[网络客户端]
    end
    
    subgraph Server[服务器]
        NS[网络服务器]
        RM[房间管理器]
        GM[游戏管理器]
        RE[规则引擎]
    end
    
    NC1 <-->|TCP/IP| NS
    NC2 <-->|TCP/IP| NS
    NC3 <-->|TCP/IP| NS
    
    NS --> RM
    RM --> GM
    GM --> RE
```

### 架构层次

1. **网络通信层**
   - 负责TCP/IP连接管理
   - 消息序列化和反序列化
   - 心跳检测和断线重连

2. **游戏逻辑层**
   - 房间管理和玩家匹配
   - 游戏状态机管理
   - 规则验证和牌型判断
   - 胜负判定

3. **用户界面层**
   - 游戏画面渲染
   - 用户输入处理
   - 动画和音效

## 组件和接口

### 1. 网络管理器 (NetworkManager)

**职责：** 管理网络连接、消息传输和序列化

**接口：**

```typescript
interface NetworkManager {
  // 服务器端
  startServer(port: number): Promise<void>
  stopServer(): void
  broadcastMessage(message: Message): void
  sendToClient(clientId: string, message: Message): void
  
  // 客户端
  connect(host: string, port: number): Promise<void>
  disconnect(): void
  sendMessage(message: Message): void
  
  // 事件监听
  onClientConnected(callback: (clientId: string) => void): void
  onClientDisconnected(callback: (clientId: string) => void): void
  onMessageReceived(callback: (message: Message) => void): void
}
```

### 2. 房间管理器 (RoomManager)

**职责：** 管理游戏房间的创建、加入和玩家管理

**接口：**

```typescript
interface RoomManager {
  createRoom(hostId: string): Room
  joinRoom(roomId: string, playerId: string, playerName: string): boolean
  leaveRoom(roomId: string, playerId: string): void
  getRoom(roomId: string): Room | null
  isRoomFull(roomId: string): boolean
  getRoomPlayers(roomId: string): Player[]
}
```

### 3. 游戏管理器 (GameManager)

**职责：** 管理游戏流程、状态转换和回合控制

**接口：**

```typescript
interface GameManager {
  startGame(roomId: string): void
  dealCards(roomId: string): void
  startBidding(roomId: string): void
  processBid(roomId: string, playerId: string, bidType: BidType): void
  playCards(roomId: string, playerId: string, cards: Card[]): boolean
  pass(roomId: string, playerId: string): void
  checkGameEnd(roomId: string): GameResult | null
  getGameState(roomId: string): GameState
}
```

### 4. 规则引擎 (RuleEngine)

**职责：** 验证游戏规则、牌型识别和比较

**接口：**

```typescript
interface RuleEngine {
  // 牌型识别
  identifyCardPattern(cards: Card[]): CardPattern | null
  
  // 牌型比较
  canBeat(current: CardPattern, previous: CardPattern): boolean
  
  // 规则验证
  isValidPlay(cards: Card[], previousPlay: CardPattern | null): boolean
  isValidBid(currentBid: number, newBid: number): boolean
  
  // 牌型判断
  isSingle(cards: Card[]): boolean
  isPair(cards: Card[]): boolean
  isTriple(cards: Card[]): boolean
  isTripleWithSingle(cards: Card[]): boolean
  isTripleWithPair(cards: Card[]): boolean
  isStraight(cards: Card[]): boolean
  isConsecutivePairs(cards: Card[]): boolean
  isPlane(cards: Card[]): boolean
  isBomb(cards: Card[]): boolean
  isRocket(cards: Card[]): boolean
}
```

### 5. 卡牌管理器 (CardManager)

**职责：** 管理卡牌的创建、洗牌和发牌

**接口：**

```typescript
interface CardManager {
  createDeck(): Card[]
  shuffle(deck: Card[]): Card[]
  deal(deck: Card[], numPlayers: number): { hands: Card[][], bottomCards: Card[] }
  sortHand(hand: Card[]): Card[]
  compareCards(card1: Card, card2: Card): number
}
```

## 数据模型

### Card (扑克牌)

```typescript
enum Suit {
  SPADE = 'spade',      // 黑桃
  HEART = 'heart',      // 红心
  DIAMOND = 'diamond',  // 方块
  CLUB = 'club',        // 梅花
  JOKER = 'joker'       // 王
}

enum Rank {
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

interface Card {
  suit: Suit
  rank: Rank
  id: string  // 唯一标识符
}
```

### Player (玩家)

```typescript
enum PlayerRole {
  LANDLORD = 'landlord',  // 地主
  FARMER = 'farmer'       // 农民
}

interface Player {
  id: string
  name: string
  hand: Card[]
  role: PlayerRole | null
  isHost: boolean
  isConnected: boolean
  score: number
}
```

### Room (房间)

```typescript
enum RoomStatus {
  WAITING = 'waiting',      // 等待玩家
  BIDDING = 'bidding',      // 叫地主阶段
  PLAYING = 'playing',      // 游戏中
  FINISHED = 'finished'     // 游戏结束
}

interface Room {
  id: string
  players: Player[]
  status: RoomStatus
  gameState: GameState | null
  createdAt: Date
}
```

### GameState (游戏状态)

```typescript
interface GameState {
  roomId: string
  deck: Card[]
  bottomCards: Card[]
  currentPlayerIndex: number
  landlordIndex: number | null
  currentBid: number
  lastPlay: CardPlay | null
  passCount: number
  playHistory: CardPlay[]
  multiplier: number  // 倍数
  bombCount: number   // 炸弹次数
}
```

### CardPlay (出牌记录)

```typescript
interface CardPlay {
  playerId: string
  cards: Card[]
  pattern: CardPattern
  timestamp: Date
}
```

### CardPattern (牌型)

```typescript
enum PatternType {
  SINGLE = 'single',                    // 单张
  PAIR = 'pair',                        // 对子
  TRIPLE = 'triple',                    // 三张
  TRIPLE_WITH_SINGLE = 'triple_single', // 三带一
  TRIPLE_WITH_PAIR = 'triple_pair',     // 三带二
  STRAIGHT = 'straight',                // 顺子
  CONSECUTIVE_PAIRS = 'consecutive_pairs', // 连对
  PLANE = 'plane',                      // 飞机
  BOMB = 'bomb',                        // 炸弹
  ROCKET = 'rocket'                     // 王炸
}

interface CardPattern {
  type: PatternType
  cards: Card[]
  value: number  // 用于比较大小的值
  length?: number  // 顺子、连对等的长度
}
```

### Message (网络消息)

```typescript
enum MessageType {
  // 连接相关
  CONNECT = 'connect',
  DISCONNECT = 'disconnect',
  HEARTBEAT = 'heartbeat',
  
  // 房间相关
  CREATE_ROOM = 'create_room',
  JOIN_ROOM = 'join_room',
  LEAVE_ROOM = 'leave_room',
  ROOM_UPDATE = 'room_update',
  
  // 游戏相关
  START_GAME = 'start_game',
  DEAL_CARDS = 'deal_cards',
  BID = 'bid',
  PLAY_CARDS = 'play_cards',
  PASS = 'pass',
  GAME_STATE_UPDATE = 'game_state_update',
  GAME_END = 'game_end',
  
  // 错误
  ERROR = 'error'
}

interface Message {
  type: MessageType
  payload: any
  timestamp: Date
  senderId?: string
}
```

## 正确性属性

*属性是一个特征或行为，应该在系统的所有有效执行中保持为真——本质上是关于系统应该做什么的形式化陈述。属性作为人类可读规范和机器可验证正确性保证之间的桥梁。*

### 属性 1: 卡牌唯一性

*对于任何*发牌操作，所有玩家手牌和底牌中的54张牌必须是唯一的，不存在重复的牌

**验证需求: 3.1, 3.4**

### 属性 2: 手牌数量正确性

*对于任何*发牌操作，每位玩家必须恰好收到17张牌，底牌必须恰好3张

**验证需求: 3.2, 3.3**

### 属性 3: 房间容量限制

*对于任何*房间，玩家数量必须始终小于等于3，且当房间已满时拒绝新玩家加入

**验证需求: 2.1, 2.3**

### 属性 4: 牌型识别一致性

*对于任何*有效的牌组合，牌型识别函数必须返回唯一确定的牌型，且相同的牌组合总是返回相同的牌型

**验证需求: 5.1, 5.2**

### 属性 5: 牌型比较传递性

*对于任何*三个牌型A、B、C，如果A > B且B > C，则必有A > C

**验证需求: 6.2, 6.3**

### 属性 6: 炸弹优先级

*对于任何*炸弹牌型和非炸弹牌型，炸弹必须能够压过非炸弹牌型

**验证需求: 5.4, 6.3**

### 属性 7: 王炸最大

*对于任何*牌型，王炸（大王+小王）必须是最大的牌型，能够压过包括炸弹在内的所有牌型

**验证需求: 6.5**

### 属性 8: 出牌合法性

*对于任何*出牌操作，如果玩家出牌被接受，则该出牌必须满足：(1) 牌型合法，(2) 玩家手中拥有这些牌，(3) 能够压过上家的牌或上家已过牌

**验证需求: 5.2, 5.3**

### 属性 9: 游戏状态同步

*对于任何*游戏操作，服务器广播的状态更新必须在所有连接的客户端上产生一致的游戏状态

**验证需求: 7.1, 7.2**

### 属性 10: 胜利条件唯一性

*对于任何*游戏结束状态，必须恰好有一方获胜（地主或农民），不存在平局或双方同时获胜的情况

**验证需求: 8.1, 8.2**

### 属性 11: 回合轮转正确性

*对于任何*游戏状态，当前玩家出牌或过牌后，下一个回合必须轮到下一位玩家，除非连续两人过牌导致出牌权回到最后出牌者

**验证需求: 5.7, 5.6**

### 属性 12: 手牌减少单调性

*对于任何*玩家，在游戏过程中手牌数量必须单调递减或保持不变（过牌时），不会增加

**验证需求: 7.3**

### 属性 13: 消息序列化往返一致性

*对于任何*游戏消息，序列化后再反序列化必须得到等价的消息对象

**验证需求: 7.1, 7.4**

### 属性 14: 网络断线重连状态恢复

*对于任何*玩家断线后在超时时间内重连，该玩家必须能够恢复到断线前的游戏状态

**验证需求: 10.1, 10.4**

## 错误处理

### 网络错误

1. **连接超时**
   - 客户端：显示连接失败提示，允许重试
   - 服务器：清理未完成的连接资源

2. **断线处理**
   - 保留玩家状态60秒
   - 暂停游戏计时器
   - 通知其他玩家等待
   - 超时后判定弃权

3. **消息丢失**
   - 实现消息确认机制
   - 超时重传
   - 序列号检测重复消息

### 游戏逻辑错误

1. **非法出牌**
   - 验证牌型合法性
   - 验证玩家是否拥有这些牌
   - 返回错误提示，不改变游戏状态

2. **状态不一致**
   - 以服务器状态为准
   - 强制同步客户端状态
   - 记录日志用于调试

3. **超时未操作**
   - 设置操作超时时间（30秒）
   - 超时自动选择"过"
   - 通知所有玩家

### 数据错误

1. **数据验证失败**
   - 拒绝非法数据
   - 返回详细错误信息
   - 记录错误日志

2. **数据持久化失败**
   - 重试机制
   - 降级处理（仅内存存储）
   - 通知用户数据可能丢失

## 测试策略

### 单元测试

使用单元测试验证特定示例、边界情况和错误条件：

1. **规则引擎测试**
   - 测试各种牌型的识别
   - 测试边界情况（最小顺子、最大炸弹等）
   - 测试错误输入（空数组、重复牌等）

2. **卡牌管理测试**
   - 测试洗牌随机性
   - 测试发牌正确性
   - 测试排序功能

3. **网络消息测试**
   - 测试消息序列化/反序列化
   - 测试各种消息类型
   - 测试错误消息处理

### 属性测试

使用属性测试验证跨所有输入的通用属性：

**配置要求：**
- 每个属性测试最少运行100次迭代
- 使用随机生成器生成测试数据
- 每个测试必须标注对应的设计文档属性

**测试库选择：**
- TypeScript/JavaScript: fast-check
- Python: Hypothesis
- Java: jqwik

**属性测试示例：**

```typescript
// 属性 1: 卡牌唯一性
// Feature: multiplayer-doudizhu, Property 1: 对于任何发牌操作，所有玩家手牌和底牌中的54张牌必须是唯一的
test('property: card uniqueness', () => {
  fc.assert(
    fc.property(fc.integer({ min: 1, max: 1000 }), (seed) => {
      const cardManager = new CardManager()
      const deck = cardManager.createDeck()
      const shuffled = cardManager.shuffle(deck)
      const { hands, bottomCards } = cardManager.deal(shuffled, 3)
      
      const allCards = [...hands[0], ...hands[1], ...hands[2], ...bottomCards]
      const uniqueCards = new Set(allCards.map(c => c.id))
      
      return uniqueCards.size === 54
    }),
    { numRuns: 100 }
  )
})

// 属性 5: 牌型比较传递性
// Feature: multiplayer-doudizhu, Property 5: 对于任何三个牌型A、B、C，如果A > B且B > C，则必有A > C
test('property: card pattern comparison transitivity', () => {
  fc.assert(
    fc.property(
      arbitraryCardPattern(),
      arbitraryCardPattern(),
      arbitraryCardPattern(),
      (patternA, patternB, patternC) => {
        const ruleEngine = new RuleEngine()
        const aBeatsB = ruleEngine.canBeat(patternA, patternB)
        const bBeatsC = ruleEngine.canBeat(patternB, patternC)
        
        if (aBeatsB && bBeatsC) {
          return ruleEngine.canBeat(patternA, patternC)
        }
        return true
      }
    ),
    { numRuns: 100 }
  )
})
```

### 集成测试

1. **端到端游戏流程**
   - 模拟完整游戏流程
   - 测试多客户端交互
   - 验证状态同步

2. **网络通信测试**
   - 测试客户端-服务器通信
   - 测试断线重连
   - 测试并发连接

3. **性能测试**
   - 测试消息延迟
   - 测试并发玩家数
   - 测试内存使用

### 测试数据生成器

为属性测试创建智能生成器：

```typescript
// 生成有效的牌型
function arbitraryCardPattern(): fc.Arbitrary<CardPattern> {
  return fc.oneof(
    arbitrarySingle(),
    arbitraryPair(),
    arbitraryTriple(),
    arbitraryStraight(),
    arbitraryBomb(),
    arbitraryRocket()
  )
}

// 生成有效的顺子
function arbitraryStraight(): fc.Arbitrary<CardPattern> {
  return fc.integer({ min: 3, max: 12 }).chain(startRank =>
    fc.integer({ min: 5, max: 12 }).map(length => {
      const cards = []
      for (let i = 0; i < length; i++) {
        cards.push(createCard(Suit.SPADE, startRank + i))
      }
      return { type: PatternType.STRAIGHT, cards, value: startRank, length }
    })
  )
}

// 生成有效的游戏状态
function arbitraryGameState(): fc.Arbitrary<GameState> {
  return fc.record({
    roomId: fc.uuid(),
    currentPlayerIndex: fc.integer({ min: 0, max: 2 }),
    landlordIndex: fc.option(fc.integer({ min: 0, max: 2 })),
    currentBid: fc.integer({ min: 0, max: 3 }),
    passCount: fc.integer({ min: 0, max: 2 }),
    multiplier: fc.integer({ min: 1, max: 8 }),
    bombCount: fc.integer({ min: 0, max: 10 })
  })
}
```

## 实现注意事项

1. **性能优化**
   - 使用高效的牌型识别算法
   - 缓存牌型比较结果
   - 优化网络消息大小

2. **安全性**
   - 服务器验证所有客户端操作
   - 防止客户端作弊
   - 加密敏感数据

3. **可扩展性**
   - 支持未来添加新牌型
   - 支持不同的游戏模式
   - 模块化设计便于维护

4. **用户体验**
   - 流畅的动画效果
   - 清晰的操作反馈
   - 友好的错误提示
