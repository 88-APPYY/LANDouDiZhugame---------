import { NetworkManager } from './NetworkManager';
import { MessageType } from '../types';

describe('NetworkManager', () => {
  let serverManager: NetworkManager;
  let clientManager: NetworkManager;
  const TEST_PORT = 9999;

  beforeEach(() => {
    serverManager = new NetworkManager();
    clientManager = new NetworkManager();
  });

  afterEach(async () => {
    // Clean up
    clientManager.disconnect();
    serverManager.stopServer();
    serverManager.stopHeartbeat();
    clientManager.stopHeartbeat();
    
    // Wait a bit for cleanup
    await new Promise(resolve => setTimeout(resolve, 100));
  });

  describe('Server functionality', () => {
    test('should start server on specified port', async () => {
      await expect(serverManager.startServer(TEST_PORT)).resolves.toBeUndefined();
    });

    test('should track connected clients', async () => {
      await serverManager.startServer(TEST_PORT);
      
      expect(serverManager.getClientCount()).toBe(0);
      
      await clientManager.connect('localhost', TEST_PORT);
      
      // Wait for connection to be established
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(serverManager.getClientCount()).toBe(1);
    });

    test('should broadcast messages to all clients', async () => {
      await serverManager.startServer(TEST_PORT);
      
      const receivedMessages: any[] = [];
      clientManager.onMessageReceived((msg) => {
        receivedMessages.push(msg);
      });
      
      await clientManager.connect('localhost', TEST_PORT);
      await new Promise(resolve => setTimeout(resolve, 100));
      
      serverManager.broadcastMessage({
        type: MessageType.ROOM_UPDATE,
        payload: { test: 'data' },
        timestamp: new Date()
      });
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(receivedMessages.length).toBeGreaterThan(0);
      expect(receivedMessages[0].type).toBe(MessageType.ROOM_UPDATE);
    });
  });

  describe('Client functionality', () => {
    test('should connect to server', async () => {
      await serverManager.startServer(TEST_PORT);
      
      await expect(clientManager.connect('localhost', TEST_PORT)).resolves.toBeUndefined();
      expect(clientManager.isConnected()).toBe(true);
    });

    test('should send messages to server', async () => {
      await serverManager.startServer(TEST_PORT);
      
      const receivedMessages: any[] = [];
      serverManager.onMessageReceived((msg) => {
        receivedMessages.push(msg);
      });
      
      await clientManager.connect('localhost', TEST_PORT);
      await new Promise(resolve => setTimeout(resolve, 100));
      
      clientManager.sendMessage({
        type: MessageType.JOIN_ROOM,
        payload: { roomId: '123' },
        timestamp: new Date()
      });
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(receivedMessages.length).toBeGreaterThan(0);
      expect(receivedMessages[0].type).toBe(MessageType.JOIN_ROOM);
    });

    test('should detect disconnection', async () => {
      await serverManager.startServer(TEST_PORT);
      await clientManager.connect('localhost', TEST_PORT);
      
      expect(clientManager.isConnected()).toBe(true);
      
      clientManager.disconnect();
      
      expect(clientManager.isConnected()).toBe(false);
    });
  });

  describe('Reconnection support', () => {
    test('should save and restore player state', () => {
      const playerId = 'player123';
      const state = { score: 100, hand: [] };
      
      serverManager.savePlayerState(playerId, state);
      
      const restoredState = serverManager.reconnectPlayer(playerId, 'newClientId');
      expect(restoredState).toEqual(state);
    });

    test('should return null for expired reconnection', async () => {
      const playerId = 'player123';
      const state = { score: 100 };
      
      serverManager.savePlayerState(playerId, state);
      
      // Manually set disconnect time to past
      const disconnectedPlayers = (serverManager as any).disconnectedPlayers;
      const data = disconnectedPlayers.get(playerId);
      data.disconnectTime = Date.now() - 70000; // 70 seconds ago
      
      const restoredState = serverManager.reconnectPlayer(playerId, 'newClientId');
      expect(restoredState).toBeNull();
    });

    test('should list disconnected players', () => {
      serverManager.savePlayerState('player1', {});
      serverManager.savePlayerState('player2', {});
      
      const disconnected = serverManager.getDisconnectedPlayers();
      expect(disconnected).toContain('player1');
      expect(disconnected).toContain('player2');
    });
  });
});
