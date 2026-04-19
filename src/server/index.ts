import { WebServer } from './WebServer';
import { RelayServer } from './RelayServer';
import { PersistenceManager } from '../managers/PersistenceManager';
import * as os from 'os';

const DEFAULT_PORT = 3000;
const DEFAULT_RELAY_PORT = 8889;

function getLocalIP(): string {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    const iface = interfaces[name];
    if (!iface) continue;
    
    for (const alias of iface) {
      if (alias.family === 'IPv4' && !alias.internal) {
        return alias.address;
      }
    }
  }
  return 'localhost';
}

async function main() {
  const port = process.env.PORT ? parseInt(process.env.PORT) : DEFAULT_PORT;
  const relayPort = process.env.RELAY_PORT ? parseInt(process.env.RELAY_PORT) : DEFAULT_RELAY_PORT;
  const enableRelay = process.env.ENABLE_RELAY === 'true' || process.argv.includes('--relay');
  const localIP = getLocalIP();
  
  console.log('========================================');
  console.log('🎮 斗地主游戏服务器');
  console.log('========================================\n');
  
  // Create persistence manager
  const persistenceManager = new PersistenceManager();
  
  // Load saved state
  const savedRooms = persistenceManager.loadRooms();
  console.log(`📂 加载了 ${savedRooms.length} 个保存的房间\n`);
  
  // Create and start main server
  const server = new WebServer();
  
  // Create relay server if enabled
  let relayServer: RelayServer | null = null;
  
  try {
    // Start main server
    await server.start(port);
    
    console.log(`✅ 游戏服务器已启动！`);
    console.log(`� 局域网地址: http://${localIP}:${port}`);
    console.log(`💻 本机访问: http://localhost:${port}`);
    
    // Start relay server if enabled
    if (enableRelay) {
      relayServer = new RelayServer(relayPort);
      await relayServer.start();
      
      console.log(`\n🔄 中继服务器已启动！`);
      console.log(`📡 中继地址: ${localIP}:${relayPort}`);
    }
    
    console.log('\n💡 提示: 使用 ipconfig (Windows) 或 ifconfig (Mac/Linux) 查看你的IP地址');
    console.log('💡 提示: 要启用中继服务，请使用 --relay 参数或设置 ENABLE_RELAY=true\n');
    
    // Handle graceful shutdown
    const shutdown = () => {
      console.log('\n正在关闭服务器...');
      
      // Save state before shutdown
      // Note: WebServer doesn't expose rooms directly, but in a real implementation
      // we would save the state here
      
      if (relayServer) {
        relayServer.stop();
      }
      server.stop();
      process.exit(0);
    };
    
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
    
    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      console.error('❌ 未捕获的异常:', error);
      shutdown();
    });
    
  } catch (error) {
    console.error('❌ 服务器启动失败:', error);
    process.exit(1);
  }
}

main();
