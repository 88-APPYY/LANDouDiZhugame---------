# Multiplayer Doudizhu (斗地主)

A multiplayer Doudizhu card game with LAN support, built with TypeScript.

## Features

- 🎮 Complete Doudizhu game rules
- 🌐 LAN multiplayer support (TCP/IP)
- 💓 Heartbeat mechanism with auto-reconnect
- 🎯 Property-based testing for correctness
- 🖥️ Terminal-based UI

## Project Structure

```
.
├── src/
│   ├── types/          # Core type definitions
│   ├── managers/       # Game logic managers
│   │   ├── CardManager.ts
│   │   ├── RuleEngine.ts
│   │   ├── GameManager.ts
│   │   └── RoomManager.ts
│   ├── network/        # Network layer
│   │   └── NetworkManager.ts
│   ├── server/         # Server implementation
│   │   ├── Server.ts
│   │   └── index.ts
│   └── client/         # Client implementation
│       ├── Client.ts
│       └── index.ts
├── package.json
├── tsconfig.json
└── jest.config.js
```

## Setup

Install dependencies:
```bash
npm install
```

## Running the Game

### Start the Server

In one terminal:
```bash
npm run server
```

The server will start on port 8888 by default.

### Start Clients

In separate terminals (you need 3 clients for a game):

Terminal 2:
```bash
npm run client
```

Terminal 3:
```bash
npm run client
```

Terminal 4:
```bash
npm run client
```

### How to Play

1. **First client creates a room:**
   ```
   create
   ```

2. **Other clients join the room:**
   ```
   join <房间ID>
   ```

3. **Host starts the game:**
   ```
   start
   ```

4. **During bidding phase:**
   - `bid` - 叫地主
   - `pass` - 不叫
   - `grab` - 抢地主

5. **During playing phase:**
   - `play 1 2 3` - 出第1、2、3张牌
   - `pass` - 不出

### Available Commands

- `create` - 创建房间
- `join <房间ID>` - 加入房间
- `start` - 开始游戏 (房主)
- `bid` - 叫地主
- `pass` - 不叫/不出
- `grab` - 抢地主
- `play <卡牌编号...>` - 出牌
- `quit` - 退出

## Development

Build the project:
```bash
npm run build
```

Run tests:
```bash
npm test
```

Run tests in watch mode:
```bash
npm run test:watch
```

## Testing

This project uses:
- **Jest** for unit testing
- **fast-check** for property-based testing

All core game logic is thoroughly tested with 46+ unit tests.

## Game Rules

### Card Rankings
3 < 4 < 5 < 6 < 7 < 8 < 9 < 10 < J < Q < K < A < 2 < 小王 < 大王

### Card Patterns
- **Single** (单张)
- **Pair** (对子)
- **Triple** (三张)
- **Triple with Single** (三带一)
- **Triple with Pair** (三带二)
- **Straight** (顺子, 5+ cards)
- **Consecutive Pairs** (连对, 3+ pairs)
- **Plane** (飞机, consecutive triples)
- **Bomb** (炸弹, 4 same cards)
- **Rocket** (王炸, both jokers)

### Special Rules
- Bombs beat all non-bomb patterns
- Rocket beats everything
- Landlord gets 3 extra cards
- Game ends when any player runs out of cards

## Architecture

- **Server-authoritative**: All game logic runs on server
- **Event-driven**: Real-time state synchronization
- **Modular design**: Separated network, game logic, and UI layers
- **Fault-tolerant**: Handles disconnections and reconnections

## License

MIT
