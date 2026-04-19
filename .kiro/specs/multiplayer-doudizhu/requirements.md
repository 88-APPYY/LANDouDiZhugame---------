# 需求文档

## 简介

本系统是一个支持局域网联机的多人斗地主棋牌游戏。玩家可以在局域网内创建或加入游戏房间，进行经典的三人斗地主对战。系统需要实现完整的斗地主游戏规则、网络通信、房间管理和游戏状态同步功能。

## 术语表

- **Game_System**: 斗地主游戏系统，负责整体游戏逻辑和协调
- **Network_Manager**: 网络管理器，负责局域网通信和连接管理
- **Room**: 游戏房间，容纳3名玩家进行一局游戏
- **Player**: 玩家，参与游戏的用户
- **Landlord**: 地主，斗地主游戏中的特殊角色
- **Farmer**: 农民，斗地主游戏中对抗地主的角色
- **Card**: 扑克牌
- **Hand**: 手牌，玩家持有的牌
- **Play**: 出牌动作
- **Turn**: 回合，玩家的出牌机会

## 需求

### 需求 1: 网络连接管理

**用户故事:** 作为玩家，我想要在局域网内发现和连接其他玩家，以便能够开始多人游戏。

#### 验收标准

1. THE Network_Manager SHALL支持TCP/IP协议进行局域网通信
2. WHEN 玩家启动游戏 THEN THE Network_Manager SHALL允许玩家选择创建房间或加入房间
3. WHEN 玩家创建房间 THEN THE Network_Manager SHALL在指定端口上监听连接请求
4. WHEN 玩家加入房间 THEN THE Network_Manager SHALL通过IP地址和端口连接到主机
5. WHEN 连接建立 THEN THE Network_Manager SHALL验证连接状态并通知游戏系统
6. IF 连接失败或断开 THEN THE Network_Manager SHALL通知玩家并提供重连选项

### 需求 2: 房间管理

**用户故事:** 作为玩家，我想要创建或加入游戏房间，以便与其他玩家组队进行游戏。

#### 验收标准

1. THE Room SHALL容纳恰好3名玩家
2. WHEN 房间创建 THEN THE Room SHALL分配唯一的房间标识符
3. WHEN 玩家加入房间 THEN THE Room SHALL验证房间未满且玩家未重复
4. WHEN 房间人数达到3人 THEN THE Room SHALL自动准备开始游戏
5. WHEN 房间内玩家少于3人 THEN THE Room SHALL等待更多玩家加入
6. WHEN 玩家离开房间 THEN THE Room SHALL通知其他玩家并更新房间状态
7. IF 房主离开房间 THEN THE Room SHALL转移房主权限或解散房间

### 需求 3: 游戏初始化

**用户故事:** 作为玩家，我想要游戏能够正确初始化和发牌，以便开始一局公平的斗地主游戏。

#### 验收标准

1. WHEN 游戏开始 THEN THE Game_System SHALL使用标准54张扑克牌（含大小王）
2. WHEN 发牌 THEN THE Game_System SHALL随机洗牌并为每位玩家发17张牌
3. WHEN 发牌完成 THEN THE Game_System SHALL保留3张底牌
4. WHEN 发牌 THEN THE Game_System SHALL确保每位玩家收到的牌是唯一的
5. THE Game_System SHALL按照玩家顺序进行叫地主流程

### 需求 4: 叫地主流程

**用户故事:** 作为玩家，我想要参与叫地主流程，以便决定谁成为地主并获得底牌。

#### 验收标准

1. WHEN 叫地主开始 THEN THE Game_System SHALL按顺序询问每位玩家是否叫地主
2. WHEN 玩家叫地主 THEN THE Game_System SHALL允许玩家选择"叫地主"、"不叫"或"抢地主"
3. WHEN 有玩家叫地主 THEN THE Game_System SHALL记录叫地主的倍数
4. WHEN 确定地主 THEN THE Game_System SHALL将3张底牌发给地主并公开展示
5. WHEN 地主确定 THEN THE Game_System SHALL设置其他两名玩家为农民
6. IF 所有玩家都不叫地主 THEN THE Game_System SHALL重新洗牌并重新开始

### 需求 5: 出牌规则

**用户故事:** 作为玩家，我想要按照标准斗地主规则出牌，以便进行合法的游戏对战。

#### 验收标准

1. THE Game_System SHALL支持以下牌型：单张、对子、三张、三带一、三带二、顺子、连对、飞机、炸弹、王炸
2. WHEN 玩家出牌 THEN THE Game_System SHALL验证牌型是否合法
3. WHEN 玩家跟牌 THEN THE Game_System SHALL验证出牌是否大于上家的牌
4. WHEN 玩家出炸弹或王炸 THEN THE Game_System SHALL允许压过任何非炸弹牌型
5. WHEN 玩家无法出牌或选择不出 THEN THE Game_System SHALL允许玩家选择"过"
6. WHEN 连续两名玩家选择"过" THEN THE Game_System SHALL将出牌权交给最后出牌的玩家
7. THE Game_System SHALL按照地主、农民1、农民2的顺序轮流出牌

### 需求 6: 牌型比较

**用户故事:** 作为系统，我需要正确比较牌型大小，以便判断出牌是否有效。

#### 验收标准

1. THE Game_System SHALL按照3<4<5<6<7<8<9<10<J<Q<K<A<2<小王<大王的顺序比较单张牌
2. WHEN 比较相同牌型 THEN THE Game_System SHALL比较牌的点数大小
3. WHEN 比较不同牌型 THEN THE Game_System SHALL仅允许炸弹压过非炸弹牌型
4. WHEN 比较炸弹 THEN THE Game_System SHALL按照炸弹点数比较大小
5. THE Game_System SHALL识别王炸为最大的牌型

### 需求 7: 游戏状态同步

**用户故事:** 作为玩家，我想要实时看到其他玩家的操作，以便了解当前游戏进度。

#### 验收标准

1. WHEN 任何玩家执行操作 THEN THE Game_System SHALL立即同步状态到所有客户端
2. WHEN 玩家出牌 THEN THE Game_System SHALL广播出牌信息到所有玩家
3. WHEN 玩家手牌变化 THEN THE Game_System SHALL更新该玩家的手牌显示
4. WHEN 回合切换 THEN THE Game_System SHALL通知当前回合的玩家
5. THE Game_System SHALL显示每位玩家的剩余手牌数量
6. THE Game_System SHALL显示当前桌面上的牌

### 需求 8: 胜负判定

**用户故事:** 作为玩家，我想要系统能够正确判定游戏胜负，以便知道游戏结果。

#### 验收标准

1. WHEN 地主手牌出完 THEN THE Game_System SHALL判定地主获胜
2. WHEN 任一农民手牌出完 THEN THE Game_System SHALL判定农民方获胜
3. WHEN 游戏结束 THEN THE Game_System SHALL显示胜负结果和积分变化
4. WHEN 游戏结束 THEN THE Game_System SHALL询问玩家是否继续下一局
5. THE Game_System SHALL根据叫地主倍数和炸弹次数计算积分

### 需求 9: 用户界面

**用户故事:** 作为玩家，我想要清晰直观的游戏界面，以便轻松进行游戏操作。

#### 验收标准

1. THE Game_System SHALL显示玩家自己的手牌并允许选择和出牌
2. THE Game_System SHALL显示其他玩家的位置和剩余手牌数
3. THE Game_System SHALL显示当前桌面的出牌区域
4. THE Game_System SHALL提供"出牌"、"不出"、"提示"等操作按钮
5. WHEN 轮到玩家出牌 THEN THE Game_System SHALL高亮显示当前玩家
6. THE Game_System SHALL显示游戏历史记录和聊天功能
7. THE Game_System SHALL提供音效和动画效果增强游戏体验

### 需求 10: 错误处理和异常情况

**用户故事:** 作为玩家，我希望游戏能够妥善处理网络异常和错误情况，以便游戏体验流畅。

#### 验收标准

1. IF 玩家网络断开 THEN THE Game_System SHALL暂停游戏并等待重连
2. IF 玩家在规定时间内未重连 THEN THE Game_System SHALL判定该玩家弃权
3. WHEN 检测到非法操作 THEN THE Game_System SHALL拒绝操作并提示错误信息
4. WHEN 游戏状态不一致 THEN THE Game_System SHALL以服务器状态为准进行同步
5. THE Game_System SHALL记录游戏日志用于调试和问题追踪
6. IF 发生严重错误 THEN THE Game_System SHALL安全地终止游戏并保存状态

### 需求 11: 数据持久化

**用户故事:** 作为玩家，我希望我的游戏记录和统计数据能够被保存，以便查看历史战绩。

#### 验收标准

1. THE Game_System SHALL保存玩家的昵称和基本信息
2. WHEN 游戏结束 THEN THE Game_System SHALL记录游戏结果到本地数据库
3. THE Game_System SHALL统计玩家的胜率、总局数等数据
4. THE Game_System SHALL允许玩家查看历史战绩
5. THE Game_System SHALL支持导出游戏记录
