/**
 * Network message types
 */
export enum MessageType {
  // Connection related
  CONNECT = 'connect',
  DISCONNECT = 'disconnect',
  HEARTBEAT = 'heartbeat',
  RECONNECT = 'reconnect',        // 重新连接
  RECONNECT_SUCCESS = 'reconnect_success',  // 重连成功
  
  // Room related
  CREATE_ROOM = 'create_room',
  JOIN_ROOM = 'join_room',
  LEAVE_ROOM = 'leave_room',
  ROOM_UPDATE = 'room_update',
  LIST_ROOMS = 'list_rooms',       // 请求房间列表
  ROOM_LIST = 'room_list',          // 房间列表响应
  QUICK_JOIN = 'quick_join',        // 快速加入
  
  // Game related
  START_GAME = 'start_game',
  DEAL_CARDS = 'deal_cards',
  BID = 'bid',
  PLAY_CARDS = 'play_cards',
  PASS = 'pass',
  GAME_STATE_UPDATE = 'game_state_update',
  GAME_END = 'game_end',
  SYNC_STATE = 'sync_state',        // 同步游戏状态
  
  // Error
  ERROR = 'error'
}

/**
 * Network message interface
 */
export interface Message {
  type: MessageType;
  payload: any;
  timestamp: Date;
  senderId?: string;
}
