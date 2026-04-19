import * as fs from 'fs';
import * as path from 'path';
import { Room } from '../types';

/**
 * PersistenceManager handles saving and loading game state to/from disk
 */
export class PersistenceManager {
  private saveInterval: NodeJS.Timeout | null = null;
  private readonly SAVE_INTERVAL = 30000; // 30 seconds
  private readonly SAVE_DIR = path.join(process.cwd(), 'saves');
  private readonly SAVE_FILE = path.join(this.SAVE_DIR, 'game_state.json');

  constructor() {
    this.ensureSaveDirExists();
  }

  /**
   * Ensures the save directory exists
   */
  private ensureSaveDirExists(): void {
    if (!fs.existsSync(this.SAVE_DIR)) {
      fs.mkdirSync(this.SAVE_DIR, { recursive: true });
    }
  }

  /**
   * Starts automatic periodic saving
   * @param getRoomsCallback - Callback to get current rooms
   */
  startAutoSave(getRoomsCallback: () => Room[]): void {
    this.saveInterval = setInterval(() => {
      try {
        const rooms = getRoomsCallback();
        this.saveRooms(rooms);
        console.log(`💾 自动保存完成，共保存 ${rooms.length} 个房间`);
      } catch (err) {
        console.error('自动保存失败:', err);
      }
    }, this.SAVE_INTERVAL);

    console.log(`⏰ 自动保存已启动，间隔: ${this.SAVE_INTERVAL / 1000} 秒`);
  }

  /**
   * Stops automatic saving
   */
  stopAutoSave(): void {
    if (this.saveInterval) {
      clearInterval(this.saveInterval);
      this.saveInterval = null;
      console.log('🛑 自动保存已停止');
    }
  }

  /**
   * Saves rooms to file
   * @param rooms - Array of rooms to save
   */
  saveRooms(rooms: Room[]): void {
    const data = {
      timestamp: new Date().toISOString(),
      rooms: rooms.map(room => ({
        ...room,
        password: undefined  // 不保存密码，或者加密保存
      }))
    };

    const jsonStr = JSON.stringify(data, null, 2);
    fs.writeFileSync(this.SAVE_FILE, jsonStr, 'utf-8');
  }

  /**
   * Loads rooms from file
   * @returns Array of rooms or empty array if no save file exists
   */
  loadRooms(): Room[] {
    if (!fs.existsSync(this.SAVE_FILE)) {
      console.log('📭 未找到保存文件');
      return [];
    }

    try {
      const jsonStr = fs.readFileSync(this.SAVE_FILE, 'utf-8');
      const data = JSON.parse(jsonStr);
      
      console.log(`📂 从保存文件加载，时间戳: ${data.timestamp}`);
      
      // 恢复 Date 对象
      const rooms: Room[] = data.rooms.map((room: any) => ({
        ...room,
        createdAt: new Date(room.createdAt),
        gameState: room.gameState ? {
          ...room.gameState,
          playHistory: room.gameState.playHistory.map((play: any) => ({
            ...play,
            timestamp: new Date(play.timestamp)
          }))
        } : null
      }));

      console.log(`✅ 成功加载 ${rooms.length} 个房间`);
      return rooms;
    } catch (err) {
      console.error('加载保存文件失败:', err);
      return [];
    }
  }

  /**
   * Clears the save file
   */
  clearSave(): void {
    if (fs.existsSync(this.SAVE_FILE)) {
      fs.unlinkSync(this.SAVE_FILE);
      console.log('🗑️  保存文件已清除');
    }
  }

  /**
   * Gets the save file path
   */
  getSaveFilePath(): string {
    return this.SAVE_FILE;
  }
}
