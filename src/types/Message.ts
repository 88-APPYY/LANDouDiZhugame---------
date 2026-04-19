/**
 * Network message types
 */
export enum MessageType {
  // Connection related
  CONNECT = 'connect',
  DISCONNECT = 'disconnect',
  HEARTBEAT = 'heartbeat',
  
  // Room related
  CREATE_ROOM = 'create_room',
  JOIN_ROOM = 'join_room',
  LEAVE_ROOM = 'leave_room',
  ROOM_UPDATE = 'room_update',
  
  // Game related
  START_GAME = 'start_game',
  DEAL_CARDS = 'deal_cards',
  BID = 'bid',
  PLAY_CARDS = 'play_cards',
  PASS = 'pass',
  GAME_STATE_UPDATE = 'game_state_update',
  GAME_END = 'game_end',
  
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
