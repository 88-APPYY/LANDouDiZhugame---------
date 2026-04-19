import { Card } from './Card';

/**
 * Card pattern types in Doudizhu
 */
export enum PatternType {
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

/**
 * Card pattern interface representing a valid card combination
 */
export interface CardPattern {
  type: PatternType;
  cards: Card[];
  value: number;      // Value for comparison
  length?: number;    // Length for straights, consecutive pairs, etc.
}

/**
 * Card play record
 */
export interface CardPlay {
  playerId: string;
  cards: Card[];
  pattern: CardPattern;
  timestamp: Date;
}
