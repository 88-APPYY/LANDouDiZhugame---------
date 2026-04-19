import { WebServer } from './WebServer';
import * as os from 'os';

const DEFAULT_PORT = 3000;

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
  const localIP = getLocalIP();
  
  const server = new WebServer();
  
  try {
    await server.start(port);
    
    console.log(`📱 在其他设备上访问: http://${localIP}:${port}`);
    console.log(`💻 本机访问: http://localhost:${port}\n`);
    
    // Handle graceful shutdown
    process.on('SIGINT', () => {
      console.log('\n正在关闭服务器...');
      server.stop();
      process.exit(0);
    });
    
    process.on('SIGTERM', () => {
      console.log('\n正在关闭服务器...');
      server.stop();
      process.exit(0);
    });
    
  } catch (error) {
    console.error('❌ 服务器启动失败:', error);
    process.exit(1);
  }
}

main();
