import { Client } from './Client';
import * as readline from 'readline';

const DEFAULT_HOST = 'localhost';
const DEFAULT_PORT = 8888;

async function main() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  console.log('🎮 斗地主游戏客户端\n');

  // Get player info
  const playerName = await new Promise<string>((resolve) => {
    rl.question('请输入你的名字: ', (name) => {
      resolve(name || `玩家${Math.floor(Math.random() * 1000)}`);
    });
  });

  const playerId = `player_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

  // Get server info
  const host = await new Promise<string>((resolve) => {
    rl.question(`服务器地址 (默认: ${DEFAULT_HOST}): `, (h) => {
      resolve(h || DEFAULT_HOST);
    });
  });

  const portStr = await new Promise<string>((resolve) => {
    rl.question(`服务器端口 (默认: ${DEFAULT_PORT}): `, (p) => {
      resolve(p || DEFAULT_PORT.toString());
    });
  });

  const port = parseInt(portStr);

  rl.close();

  // Create and connect client
  const client = new Client(playerId, playerName);

  try {
    await client.connect(host, port);
    client.startInteractive();
  } catch (error) {
    console.error('❌ 连接失败:', error);
    process.exit(1);
  }
}

main();
