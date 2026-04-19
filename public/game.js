// ==================== 游戏状态 ====================
let ws = null;
let playerId = null;
let playerName = null;
let currentRoom = null;
let selectedCards = [];
let selectedRoom = null;
let roomListRefreshInterval = null;
let confirmCallback = null;

// ==================== Toast 提示系统 ====================
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    
    const toast = document.createElement('div');
    
    const icons = {
        success: '✓',
        error: '✗',
        info: 'ℹ'
    };
    
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${icons[type]}</span><span>${message}</span>`;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.add('toast-out');
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 400);
    }, 3500);
}

// ==================== 输入验证系统 ====================
function validatePlayerName(input) {
    const value = input.value.trim();
    const errorDiv = document.getElementById('playerNameError');
    const errorText = document.getElementById('playerNameErrorText');
    
    if (value.length === 0) {
        input.classList.remove('input-success');
        input.classList.remove('input-error');
        if (errorDiv) errorDiv.classList.remove('visible');
        return false;
    }
    
    if (value.length < 2) {
        input.classList.add('input-error');
        input.classList.remove('input-success');
        if (errorText) errorText.textContent = '昵称至少需要2个字符';
        if (errorDiv) errorDiv.classList.add('visible');
        return false;
    }
    
    if (value.length > 20) {
        input.classList.add('input-error');
        input.classList.remove('input-success');
        if (errorText) errorText.textContent = '昵称不能超过20个字符';
        if (errorDiv) errorDiv.classList.add('visible');
        return false;
    }
    
    input.classList.remove('input-error');
    input.classList.add('input-success');
    if (errorDiv) errorDiv.classList.remove('visible');
    return true;
}

function validateRoomName(input) {
    const value = input.value.trim();
    
    if (value.length === 0) {
        input.classList.remove('input-success');
        input.classList.remove('input-error');
        return true;
    }
    
    if (value.length > 20) {
        input.classList.add('input-error');
        input.classList.remove('input-success');
        showToast('房间名称不能超过20个字符', 'error');
        return false;
    }
    
    input.classList.remove('input-error');
    input.classList.add('input-success');
    return true;
}

function validateRoomId(input) {
    const value = input.value.trim();
    const errorDiv = document.getElementById('roomIdError');
    const errorText = document.getElementById('roomIdErrorText');
    
    if (value.length === 0) {
        input.classList.remove('input-success');
        input.classList.remove('input-error');
        if (errorDiv) errorDiv.classList.remove('visible');
        return false;
    }
    
    if (!/^\d+$/.test(value)) {
        input.classList.add('input-error');
        input.classList.remove('input-success');
        if (errorText) errorText.textContent = '房间ID只能是数字';
        if (errorDiv) errorDiv.classList.add('visible');
        return false;
    }
    
    if (value.length !== 6) {
        input.classList.add('input-error');
        input.classList.remove('input-success');
        if (errorText) errorText.textContent = '房间ID必须是6位数字';
        if (errorDiv) errorDiv.classList.add('visible');
        return false;
    }
    
    input.classList.remove('input-error');
    input.classList.add('input-success');
    if (errorDiv) errorDiv.classList.remove('visible');
    return true;
}

// ==================== 确认对话框 ====================
function showConfirm(title, message, callback, yesText = '确定') {
    confirmCallback = callback;
    
    const confirmTitle = document.getElementById('confirmTitle');
    const confirmMessage = document.getElementById('confirmMessage');
    const confirmYesBtn = document.getElementById('confirmYesBtn');
    const confirmModal = document.getElementById('confirmModal');
    
    if (confirmTitle) confirmTitle.textContent = title;
    if (confirmMessage) confirmMessage.textContent = message;
    if (confirmYesBtn) confirmYesBtn.textContent = yesText;
    if (confirmModal) confirmModal.classList.add('active');
}

function closeConfirmModal() {
    const confirmModal = document.getElementById('confirmModal');
    if (confirmModal) confirmModal.classList.remove('active');
    confirmCallback = null;
}

function confirmModalYes() {
    if (confirmCallback) {
        confirmCallback();
    }
    closeConfirmModal();
}

// ==================== 显示游戏内消息 ====================
function showGameMessage(text, type = 'info') {
    const msgDiv = document.getElementById('gameMessage');
    if (!msgDiv) return;
    
    msgDiv.textContent = text;
    msgDiv.className = `message-box ${type}`;
    msgDiv.style.display = 'block';
    
    setTimeout(() => {
        msgDiv.style.display = 'none';
    }, 3500);
}

// ==================== 屏幕切换 ====================
function showScreen(screenId) {
    const screens = document.querySelectorAll('.screen');
    screens.forEach(screen => {
        screen.classList.remove('active');
    });
    
    const targetScreen = document.getElementById(screenId);
    if (targetScreen) {
        targetScreen.classList.add('active');
    }
}

// ==================== WebSocket 连接 ====================
function connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;
    
    ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
        console.log('✅ WebSocket connected');
        showToast('已连接到服务器', 'success');
    };
    
    ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        console.log('📨 Received:', message.type);
        handleMessage(message);
    };
    
    ws.onclose = () => {
        console.log('❌ WebSocket disconnected');
        showToast('连接已断开，请刷新页面重新连接', 'error');
    };
    
    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        showToast('连接错误，请检查网络', 'error');
    };
}

// ==================== 发送消息 ====================
function sendMessage(type, payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
            type,
            payload,
            timestamp: new Date()
        }));
    } else {
        showToast('连接已断开，请刷新页面', 'error');
    }
}

// ==================== 处理消息 ====================
function handleMessage(message) {
    switch (message.type) {
        case 'room_list':
            handleRoomList(message.payload);
            break;
        case 'room_update':
            handleRoomUpdate(message.payload);
            break;
        case 'reconnect_success':
            handleRoomUpdate(message.payload);
            showToast(message.payload.message || '重连成功！', 'success');
            break;
        case 'start_game':
            handleGameStart(message.payload);
            break;
        case 'game_state_update':
            handleGameStateUpdate(message.payload);
            break;
        case 'game_end':
            handleGameEnd(message.payload);
            break;
        case 'error':
            handleErrorMessage(message.payload);
            break;
    }
}

// ==================== 处理错误消息 ====================
function handleErrorMessage(payload) {
    const errorMsg = payload.message;
    
    if (errorMsg.includes('房间不存在')) {
        showToast('❌ 房间不存在，请检查房间ID是否正确', 'error');
    } else if (errorMsg.includes('密码错误')) {
        showToast('🔒 密码错误，请重新输入', 'error');
    } else if (errorMsg.includes('房间已满')) {
        showToast('🚫 房间已满，请选择其他房间', 'error');
    } else if (errorMsg.includes('玩家已在房间中')) {
        showToast('⚠️ 你已在该房间中', 'info');
    } else if (errorMsg.includes('游戏中') || errorMsg.includes('正在游戏')) {
        showToast('🎮 房间正在游戏中，无法加入', 'error');
    } else if (errorMsg.includes('需要3名玩家')) {
        showToast('👥 需要3名玩家才能开始游戏', 'info');
    } else if (errorMsg.includes('房主')) {
        showToast('🔑 只有房主可以开始游戏', 'error');
    } else if (errorMsg.includes('出牌失败')) {
        showToast('❌ 出牌失败，请选择合法的牌型', 'error');
    } else if (errorMsg.includes('不能过牌')) {
        showToast('⚠️ 你是第一个出牌的玩家，不能过牌', 'error');
    } else {
        showToast(errorMsg, 'error');
    }
}

// ==================== 登录 ====================
function login() {
    const nameInput = document.getElementById('playerName');
    playerName = nameInput.value.trim();
    
    if (!playerName) {
        showToast('请输入昵称', 'error');
        nameInput.focus();
        nameInput.classList.add('input-error');
        return;
    }
    
    if (playerName.length < 2) {
        showToast('昵称至少需要2个字符', 'error');
        nameInput.focus();
        nameInput.classList.add('input-error');
        return;
    }
    
    playerId = `player_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    
    const welcomeNameEl = document.getElementById('welcomeName');
    if (welcomeNameEl) {
        welcomeNameEl.textContent = playerName;
    }
    
    connectWebSocket();
    showScreen('lobbyScreen');
    
    setTimeout(() => {
        refreshRoomList();
        roomListRefreshInterval = setInterval(() => {
            const lobbyScreen = document.getElementById('lobbyScreen');
            if (lobbyScreen && lobbyScreen.classList.contains('active')) {
                refreshRoomList(true);
            }
        }, 10000);
    }, 500);
    
    showToast(`欢迎，${playerName}！`, 'success');
}

// ==================== 房间列表 ====================
function refreshRoomList(silent = false) {
    if (!silent) {
        showToast('正在刷新房间列表...', 'info');
    }
    sendMessage('list_rooms', {});
}

function handleRoomList(payload) {
    const rooms = payload.rooms;
    const roomListDiv = document.getElementById('roomList');
    
    if (!roomListDiv) return;
    
    if (!rooms || rooms.length === 0) {
        roomListDiv.innerHTML = `
            <div class="room-list-empty">
                <div class="icon">🏠</div>
                <div class="empty-title">暂无可用房间</div>
                <div class="empty-hint">点击下方"创建房间"创建一个新房间<br>或等待其他玩家创建房间</div>
            </div>
        `;
        return;
    }
    
    let html = '';
    rooms.forEach((room, index) => {
        const isLocked = room.hasPassword;
        const isFull = room.players.length >= 3;
        const statusClass = room.status === 'waiting' ? 'status-waiting' : 'status-playing';
        const statusText = room.status === 'waiting' ? '等待中' : 
                         room.status === 'bidding' ? '叫地主中' :
                         room.status === 'playing' ? '游戏中' : '已结束';
        const playerCountClass = isFull ? 'full' : '';
        const canJoin = room.status === 'waiting' && !isFull;
        
        html += `
            <div class="room-item" onclick="selectRoom(${index})" data-index="${index}">
                ${isLocked ? '<div class="room-lock">🔒</div>' : ''}
                <div class="room-item-header">
                    <div class="room-item-name">${room.name}</div>
                    <div class="room-item-id">${room.id}</div>
                </div>
                <div class="room-item-info">
                    <span>
                        <span class="room-players">
                            👥 
                            <span class="count ${playerCountClass}">${room.players.length}</span>
                            /${room.maxPlayers || 3}
                        </span>
                    </span>
                    <span class="room-item-status ${statusClass}">${statusText}</span>
                    <span>${isLocked ? '🔒 私密' : '🌐 公开'}</span>
                    <span>${canJoin ? '✅ 可加入' : (isFull ? '🚫 已满' : '🎮 游戏中')}</span>
                </div>
            </div>
        `;
    });
    
    roomListDiv.innerHTML = html;
    
    window.roomData = rooms;
}

// ==================== 选择房间 ====================
function selectRoom(index) {
    if (!window.roomData || !window.roomData[index]) {
        return;
    }
    
    selectedRoom = window.roomData[index];
    
    const roomItems = document.querySelectorAll('.room-item');
    roomItems.forEach((item, i) => {
        if (i === index) {
            item.classList.add('selected');
        } else {
            item.classList.remove('selected');
        }
    });
    
    const joinContainer = document.getElementById('joinRoomContainer');
    if (joinContainer) {
        joinContainer.style.display = 'block';
    }
    
    const selectedRoomNameEl = document.getElementById('selectedRoomName');
    const selectedRoomHintEl = document.getElementById('selectedRoomHint');
    const passwordInputGroup = document.getElementById('passwordInputGroup');
    const joinBtn = document.getElementById('joinRoomBtn');
    
    if (selectedRoomNameEl) {
        selectedRoomNameEl.textContent = `${selectedRoom.name} (ID: ${selectedRoom.id})`;
    }
    
    const isFull = selectedRoom.players.length >= (selectedRoom.maxPlayers || 3);
    const isJoinable = selectedRoom.status === 'waiting';
    
    if (selectedRoomHintEl) {
        if (isFull) {
            selectedRoomHintEl.textContent = `房间已满 (${selectedRoom.players.length}/${selectedRoom.maxPlayers || 3})`;
        } else if (!isJoinable) {
            selectedRoomHintEl.textContent = '房间正在游戏中，无法加入';
        } else {
            selectedRoomHintEl.textContent = 
                `${selectedRoom.players.length}/${selectedRoom.maxPlayers || 3} 玩家 · ${selectedRoom.hasPassword ? '🔒 需要密码' : '🌐 公开房间'}`;
        }
    }
    
    if (passwordInputGroup) {
        passwordInputGroup.style.display = selectedRoom.hasPassword && isJoinable && !isFull ? 'block' : 'none';
    }
    
    if (joinBtn) {
        joinBtn.disabled = isFull || !isJoinable;
    }
    
    if (isFull) {
        showToast('房间已满，请选择其他房间', 'error');
    } else if (!isJoinable) {
        showToast('房间正在游戏中，无法加入', 'error');
    }
}

function cancelRoomSelection() {
    selectedRoom = null;
    
    const roomItems = document.querySelectorAll('.room-item');
    roomItems.forEach(item => {
        item.classList.remove('selected');
    });
    
    const joinContainer = document.getElementById('joinRoomContainer');
    if (joinContainer) {
        joinContainer.style.display = 'none';
    }
}

// ==================== 创建房间 ====================
function createRoom() {
    const roomNameInput = document.getElementById('createRoomName');
    const passwordInput = document.getElementById('createRoomPassword');
    
    const roomName = roomNameInput ? roomNameInput.value.trim() : '';
    const password = passwordInput ? passwordInput.value : '';
    
    if (roomName.length > 20) {
        showToast('房间名称不能超过20个字符', 'error');
        return;
    }
    
    if (password.length > 16) {
        showToast('房间密码不能超过16个字符', 'error');
        return;
    }
    
    sendMessage('create_room', {
        playerId,
        playerName,
        roomName: roomName || undefined,
        password: password || undefined
    });
    
    showToast('正在创建房间...', 'info');
}

// ==================== 加入房间 ====================
function joinSelectedRoom() {
    if (!selectedRoom) {
        showToast('请先选择一个房间', 'error');
        return;
    }
    
    const passwordInput = document.getElementById('joinRoomPassword');
    const password = passwordInput ? passwordInput.value : '';
    
    if (selectedRoom.hasPassword && !password) {
        showToast('请输入房间密码', 'error');
        return;
    }
    
    const isFull = selectedRoom.players.length >= (selectedRoom.maxPlayers || 3);
    if (isFull) {
        showToast('房间已满，请选择其他房间', 'error');
        refreshRoomList();
        return;
    }
    
    sendMessage('join_room', {
        roomId: selectedRoom.id,
        playerId,
        playerName,
        password: password || undefined
    });
    
    showToast('正在加入房间...', 'info');
}

function joinRoomManually() {
    const roomIdInput = document.getElementById('manualRoomId');
    const roomId = roomIdInput ? roomIdInput.value.trim() : '';
    
    if (!roomId) {
        showToast('请输入房间ID', 'error');
        roomIdInput.focus();
        roomIdInput.classList.add('input-error');
        return;
    }
    
    if (!/^\d{6}$/.test(roomId)) {
        showToast('房间ID必须是6位数字', 'error');
        roomIdInput.focus();
        roomIdInput.classList.add('input-error');
        return;
    }
    
    sendMessage('join_room', {
        roomId,
        playerId,
        playerName
    });
    
    showToast('正在加入房间...', 'info');
}

// ==================== 确认离开房间 ====================
function confirmLeaveRoom() {
    showConfirm(
        '确认离开房间',
        '确定要离开当前房间吗？',
        leaveRoom,
        '离开'
    );
}

// ==================== 密码弹窗 ====================
function showPasswordModal(roomId) {
    window.pendingRoomId = roomId;
    const modal = document.getElementById('passwordModal');
    if (modal) {
        modal.classList.add('active');
    }
    const passwordInput = document.getElementById('modalPassword');
    if (passwordInput) {
        passwordInput.value = '';
        passwordInput.focus();
    }
}

function closePasswordModal() {
    const modal = document.getElementById('passwordModal');
    if (modal) {
        modal.classList.remove('active');
    }
    window.pendingRoomId = null;
}

function submitModalPassword() {
    const passwordInput = document.getElementById('modalPassword');
    const password = passwordInput ? passwordInput.value : '';
    
    if (!password) {
        showToast('请输入密码', 'error');
        return;
    }
    
    if (window.pendingRoomId) {
        sendMessage('join_room', {
            roomId: window.pendingRoomId,
            playerId,
            playerName,
            password
        });
    }
    
    closePasswordModal();
}

// ==================== 房间更新 ====================
function handleRoomUpdate(payload) {
    currentRoom = payload.room;
    
    const currentRoomIdEl = document.getElementById('currentRoomId');
    if (currentRoomIdEl) {
        currentRoomIdEl.textContent = currentRoom.id;
    }
    
    const playerCountEl = document.getElementById('playerCount');
    if (playerCountEl) {
        playerCountEl.textContent = currentRoom.players.length;
    }
    
    const roomStatusEl = document.getElementById('roomStatus');
    if (roomStatusEl) {
        const statusMap = {
            'waiting': '等待中',
            'bidding': '叫地主中',
            'playing': '游戏中',
            'finished': '已结束'
        };
        roomStatusEl.textContent = statusMap[currentRoom.status] || currentRoom.status;
    }
    
    const roomHintText = document.getElementById('roomHintText');
    if (roomHintText) {
        const remaining = 3 - currentRoom.players.length;
        if (remaining > 0) {
            roomHintText.textContent = `等待其他玩家加入（还需要 ${remaining} 人才能开始游戏）`;
        } else {
            const myPlayer = currentRoom.players.find(p => p.id === playerId);
            if (myPlayer?.isHost) {
                roomHintText.textContent = '玩家已齐，点击"开始游戏"开始斗地主！';
            } else {
                roomHintText.textContent = '玩家已齐，等待房主开始游戏...';
            }
        }
    }
    
    const playersListEl = document.getElementById('playersList');
    if (playersListEl) {
        playersListEl.innerHTML = '';
        
        currentRoom.players.forEach((player, index) => {
            const isHost = player.isHost;
            const isMe = player.id === playerId;
            const isConnected = player.isConnected !== false;
            
            const li = document.createElement('li');
            li.className = 'player-item' + (isMe ? ' selected' : '');
            
            const avatarClass = player.role === 'landlord' ? '' : 'farmer';
            let badgesHtml = '';
            
            if (isHost) {
                badgesHtml += '<span class="badge badge-host">🏠 房主</span>';
            }
            if (player.role === 'landlord') {
                badgesHtml += '<span class="badge badge-landlord">🎩 地主</span>';
            } else if (player.role === 'farmer') {
                badgesHtml += '<span class="badge badge-farmer">👨‍🌾 农民</span>';
            }
            
            li.innerHTML = `
                <div class="player-info">
                    <div class="player-avatar ${avatarClass}">${index + 1}</div>
                    <div class="player-details">
                        <div class="player-name">${player.name} ${isMe ? '<span style="color: var(--gold);">(我)</span>' : ''}</div>
                        <div class="player-status ${isConnected ? '' : 'disconnected'}">
                            ${isConnected ? '在线' : '断线，等待重连...'}
                        </div>
                    </div>
                </div>
                <div class="player-badges">${badgesHtml}</div>
            `;
            
            playersListEl.appendChild(li);
        });
    }
    
    const myPlayer = currentRoom.players.find(p => p.id === playerId);
    const isHost = myPlayer?.isHost;
    const isFull = currentRoom.players.length === 3;
    const isWaiting = currentRoom.status === 'waiting';
    
    const startBtn = document.getElementById('startGameBtn');
    if (startBtn) {
        startBtn.disabled = !(isHost && isFull && isWaiting);
    }
    
    if (currentRoom.status === 'waiting') {
        showScreen('roomScreen');
    }
    
    if (payload.message) {
        showToast(payload.message, 'info');
    }
}

// ==================== 离开房间 ====================
function leaveRoom() {
    sendMessage('leave_room', {});
    currentRoom = null;
    selectedRoom = null;
    showScreen('lobbyScreen');
    showToast('已离开房间', 'info');
    setTimeout(() => refreshRoomList(), 100);
}

// ==================== 开始游戏 ====================
function startGame() {
    sendMessage('start_game', {});
    showToast('正在开始游戏...', 'info');
}

// ==================== 叫地主 ====================
function bid(bidType) {
    sendMessage('bid', { bidType });
}

// ==================== 出牌 ====================
function playCards() {
    if (selectedCards.length === 0) {
        showToast('请选择要出的牌', 'error');
        return;
    }
    
    const player = currentRoom.players.find(p => p.id === playerId);
    if (!player) return;
    
    const cards = selectedCards.map(index => player.hand[index]);
    
    sendMessage('play_cards', { cards });
    selectedCards = [];
}

// ==================== 不出 ====================
function pass() {
    sendMessage('pass', {});
}

// ==================== 游戏开始 ====================
function handleGameStart(payload) {
    currentRoom = payload.room;
    showScreen('gameScreen');
    updateGameUI();
    showToast('游戏开始！叫地主阶段', 'success');
    
    const biddingActions = document.getElementById('biddingActions');
    if (biddingActions) {
        biddingActions.style.display = 'flex';
    }
}

// ==================== 游戏状态更新 ====================
function handleGameStateUpdate(payload) {
    currentRoom = payload.room;
    updateGameUI();
}

// ==================== 游戏结束 ====================
function handleGameEnd(payload) {
    const result = payload.result;
    const myPlayer = currentRoom.players.find(p => p.id === playerId);
    
    if (!myPlayer) return;
    
    const isWinner = (result.winner === 'landlord' && myPlayer.role === 'landlord') ||
                     (result.winner === 'farmers' && myPlayer.role === 'farmer');
    
    const resultIcon = document.getElementById('resultIcon');
    const resultTitle = document.getElementById('resultTitle');
    const resultWinner = document.getElementById('resultWinner');
    const resultMultiplier = document.getElementById('resultMultiplier');
    const resultBombCount = document.getElementById('resultBombCount');
    
    if (resultIcon) {
        resultIcon.textContent = isWinner ? '🏆' : '😢';
    }
    
    if (resultTitle) {
        resultTitle.textContent = isWinner ? '🎉 胜利！' : '😢 失败';
        resultTitle.className = 'result-title ' + (isWinner ? 'winner' : 'loser');
    }
    
    if (resultWinner) {
        resultWinner.textContent = result.winner === 'landlord' ? '地主' : '农民';
    }
    
    if (resultMultiplier) {
        resultMultiplier.textContent = result.multiplier;
    }
    
    if (resultBombCount) {
        resultBombCount.textContent = result.bombCount;
    }
    
    showScreen('resultScreen');
}

// ==================== 更新游戏UI ====================
function updateGameUI() {
    if (!currentRoom || !currentRoom.gameState) return;
    
    const gs = currentRoom.gameState;
    const myPlayer = currentRoom.players.find(p => p.id === playerId);
    const myIndex = currentRoom.players.findIndex(p => p.id === playerId);
    
    if (!myPlayer) return;
    
    const otherPlayers = currentRoom.players.filter((_, i) => i !== myIndex);
    
    if (otherPlayers[0]) {
        updateOpponentUI('left', otherPlayers[0], 2);
    }
    
    if (otherPlayers[1]) {
        updateOpponentUI('right', otherPlayers[1], 3);
    }
    
    const myRoleBadge = document.getElementById('myRoleBadge');
    if (myRoleBadge) {
        myRoleBadge.textContent = getRoleText(myPlayer.role);
        myRoleBadge.className = 'my-role-badge ' + 
            (myPlayer.role === 'landlord' ? 'badge-landlord' : 'badge-farmer');
    }
    
    const currentPlayer = currentRoom.players[gs.currentPlayerIndex];
    const currentTurnEl = document.getElementById('currentTurn');
    if (currentTurnEl) {
        currentTurnEl.textContent = currentPlayer.name;
    }
    
    const lastPlayArea = document.getElementById('lastPlayArea');
    const lastPlayCards = document.getElementById('lastPlayCards');
    
    if (gs.lastPlay && lastPlayCards) {
        if (lastPlayArea) {
            lastPlayArea.style.display = 'block';
        }
        lastPlayCards.innerHTML = '';
        gs.lastPlay.cards.forEach(card => {
            lastPlayCards.appendChild(createCardElement(card, false));
        });
    } else {
        if (lastPlayArea) {
            lastPlayArea.style.display = 'none';
        }
    }
    
    renderHand(myPlayer.hand);
    
    const isMyTurn = currentPlayer.id === playerId;
    const biddingActions = document.getElementById('biddingActions');
    const playingActions = document.getElementById('playingActions');
    
    if (currentRoom.status === 'bidding') {
        if (biddingActions) {
            biddingActions.style.display = isMyTurn ? 'flex' : 'none';
        }
        if (playingActions) {
            playingActions.style.display = 'none';
        }
    } else if (currentRoom.status === 'playing') {
        if (biddingActions) {
            biddingActions.style.display = 'none';
        }
        if (playingActions) {
            playingActions.style.display = isMyTurn ? 'flex' : 'none';
        }
    }
    
    if (isMyTurn) {
        showGameMessage('轮到你了！', 'info');
    }
}

// ==================== 更新对手UI ====================
function updateOpponentUI(side, player, defaultNum) {
    const nameEl = document.getElementById(`${side}PlayerName`);
    const roleEl = document.getElementById(`${side}PlayerRole`);
    const cardCountEl = document.getElementById(`${side}PlayerCardCount`);
    const avatarEl = document.getElementById(`${side}PlayerAvatar`);
    const cardsContainer = document.getElementById(`${side}PlayerCards`);
    
    if (nameEl) {
        nameEl.textContent = player.name;
    }
    
    if (roleEl) {
        roleEl.textContent = getRoleText(player.role);
        roleEl.className = 'opponent-role ' + 
            (player.role === 'landlord' ? 'badge-landlord' : 'badge-farmer');
    }
    
    if (cardCountEl) {
        cardCountEl.textContent = player.hand.length;
    }
    
    if (avatarEl) {
        const avatarClass = player.role === 'landlord' ? '' : 'farmer';
        avatarEl.className = `player-avatar ${avatarClass}`;
        avatarEl.textContent = defaultNum;
    }
    
    if (cardsContainer) {
        cardsContainer.innerHTML = '';
        const displayCount = Math.min(player.hand.length, 10);
        for (let i = 0; i < displayCount; i++) {
            const cardBack = document.createElement('div');
            cardBack.className = 'card-back';
            cardsContainer.appendChild(cardBack);
        }
    }
}

// ==================== 渲染手牌 ====================
function renderHand(hand) {
    const handDiv = document.getElementById('myHand');
    if (!handDiv) return;
    
    handDiv.innerHTML = '';
    selectedCards = [];
    
    if (!hand || hand.length === 0) {
        handDiv.innerHTML = '<div class="hand-empty">手牌已出完</div>';
        return;
    }
    
    hand.forEach((card, index) => {
        const cardEl = createCardElement(card, true);
        cardEl.onclick = () => toggleCardSelection(index, cardEl);
        handDiv.appendChild(cardEl);
    });
}

// ==================== 创建卡牌元素 ====================
function createCardElement(card, selectable) {
    const cardEl = document.createElement('div');
    
    const suit = getSuitSymbol(card.suit);
    const rank = getRankText(card.rank);
    const color = (card.suit === 'heart' || card.suit === 'diamond') ? 'red' : 'black';
    
    cardEl.className = 'card';
    cardEl.classList.add(color);
    
    if (card.suit === 'joker') {
        cardEl.classList.add('joker');
        if (card.rank === 17) {
            cardEl.classList.add('joker-big');
        } else {
            cardEl.classList.add('joker-small');
        }
    }
    
    if (card.suit === 'joker') {
        cardEl.innerHTML = `<div class="rank-center">${rank}</div>`;
    } else {
        cardEl.innerHTML = `
            <div class="suit-top">${suit}</div>
            <div class="rank-center">${rank}</div>
            <div class="suit-bottom">${suit}</div>
        `;
    }
    
    return cardEl;
}

// ==================== 切换卡牌选择 ====================
function toggleCardSelection(index, cardEl) {
    const idx = selectedCards.indexOf(index);
    if (idx > -1) {
        selectedCards.splice(idx, 1);
        cardEl.classList.remove('selected');
    } else {
        selectedCards.push(index);
        cardEl.classList.add('selected');
    }
}

// ==================== 获取花色符号 ====================
function getSuitSymbol(suit) {
    const symbols = {
        'spade': '♠',
        'heart': '♥',
        'diamond': '♦',
        'club': '♣',
        'joker': '🃏'
    };
    return symbols[suit] || '';
}

// ==================== 获取点数文本 ====================
function getRankText(rank) {
    const ranks = {
        3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
        11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2',
        16: '小王', 17: '大王'
    };
    return ranks[rank] || '';
}

// ==================== 获取角色文本 ====================
function getRoleText(role) {
    if (role === 'landlord') return '🎩 地主';
    if (role === 'farmer') return '👨‍🌾 农民';
    return '';
}

// ==================== 返回大厅 ====================
function backToLobby() {
    currentRoom = null;
    selectedCards = [];
    showScreen('lobbyScreen');
    setTimeout(() => refreshRoomList(), 100);
}
