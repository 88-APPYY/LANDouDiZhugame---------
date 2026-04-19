// Game state
let ws = null;
let playerId = null;
let playerName = null;
let currentRoom = null;
let selectedCards = [];

// Initialize WebSocket connection
function connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;
    
    ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
        console.log('✅ WebSocket connected');
    };
    
    ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        handleMessage(message);
    };
    
    ws.onclose = () => {
        console.log('❌ WebSocket disconnected');
        showMessage('连接已断开', 'error');
    };
    
    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        showMessage('连接错误', 'error');
    };
}

// Handle incoming messages
function handleMessage(message) {
    console.log('📨 Received:', message.type);
    
    switch (message.type) {
        case 'room_update':
            handleRoomUpdate(message.payload);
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
            showMessage(message.payload.message, 'error');
            break;
    }
}

// Send message to server
function sendMessage(type, payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
            type,
            payload,
            timestamp: new Date()
        }));
    }
}

// Login
function login() {
    const nameInput = document.getElementById('playerName');
    playerName = nameInput.value.trim();
    
    if (!playerName) {
        alert('请输入名字');
        return;
    }
    
    playerId = `player_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    document.getElementById('welcomeName').textContent = playerName;
    
    connectWebSocket();
    showScreen('lobbyScreen');
}

// Create room
function createRoom() {
    sendMessage('create_room', {
        playerId,
        playerName
    });
}

// Join room
function joinRoom() {
    const roomId = document.getElementById('roomId').value.trim();
    if (!roomId) {
        alert('请输入房间ID');
        return;
    }
    
    sendMessage('join_room', {
        roomId,
        playerId,
        playerName
    });
}

// Leave room
function leaveRoom() {
    sendMessage('leave_room', {});
    currentRoom = null;
    showScreen('lobbyScreen');
}

// Start game
function startGame() {
    sendMessage('start_game', {});
}

// Bid
function bid(bidType) {
    sendMessage('bid', { bidType });
}

// Play cards
function playCards() {
    if (selectedCards.length === 0) {
        showMessage('请选择要出的牌', 'error');
        return;
    }
    
    const cards = selectedCards.map(index => {
        const player = currentRoom.players.find(p => p.id === playerId);
        return player.hand[index];
    });
    
    sendMessage('play_cards', { cards });
    selectedCards = [];
}

// Pass
function pass() {
    sendMessage('pass', {});
}

// Handle room update
function handleRoomUpdate(payload) {
    currentRoom = payload.room;
    
    document.getElementById('currentRoomId').textContent = currentRoom.id;
    document.getElementById('playerCount').textContent = currentRoom.players.length;
    
    const playersList = document.getElementById('playersList');
    playersList.innerHTML = '';
    
    currentRoom.players.forEach(player => {
        const li = document.createElement('li');
        li.innerHTML = `
            <span>${player.name}</span>
            ${player.isHost ? '<span class="badge">房主</span>' : ''}
        `;
        playersList.appendChild(li);
    });
    
    // Enable start button if host and room is full
    const isHost = currentRoom.players.find(p => p.id === playerId)?.isHost;
    const startBtn = document.getElementById('startGameBtn');
    startBtn.disabled = !(isHost && currentRoom.players.length === 3);
    
    showScreen('roomScreen');
    
    if (payload.message) {
        showMessage(payload.message, 'info');
    }
}

// Handle game start
function handleGameStart(payload) {
    currentRoom = payload.room;
    showScreen('gameScreen');
    updateGameUI();
    showMessage('游戏开始！叫地主阶段', 'success');
    document.getElementById('biddingActions').style.display = 'flex';
}

// Handle game state update
function handleGameStateUpdate(payload) {
    currentRoom = payload.room;
    updateGameUI();
}

// Handle game end
function handleGameEnd(payload) {
    const result = payload.result;
    const myPlayer = currentRoom.players.find(p => p.id === playerId);
    const isWinner = (result.winner === 'landlord' && myPlayer.role === 'landlord') ||
                     (result.winner === 'farmers' && myPlayer.role === 'farmer');
    
    document.getElementById('resultTitle').textContent = isWinner ? '🎉 胜利！' : '😢 失败';
    document.getElementById('resultTitle').className = isWinner ? 'winner' : 'loser';
    document.getElementById('resultDetails').innerHTML = `
        获胜方: ${result.winner === 'landlord' ? '地主' : '农民'}<br>
        倍数: ${result.multiplier}<br>
        炸弹数: ${result.bombCount}
    `;
    
    showScreen('resultScreen');
}

// Update game UI
function updateGameUI() {
    if (!currentRoom || !currentRoom.gameState) return;
    
    const gs = currentRoom.gameState;
    const myPlayer = currentRoom.players.find(p => p.id === playerId);
    const myIndex = currentRoom.players.findIndex(p => p.id === playerId);
    
    // Update player info
    const otherPlayers = currentRoom.players.filter((_, i) => i !== myIndex);
    
    if (otherPlayers[0]) {
        document.getElementById('leftPlayerName').textContent = otherPlayers[0].name;
        document.getElementById('leftPlayerCards').textContent = otherPlayers[0].hand.length;
        document.getElementById('leftPlayerRole').textContent = getRoleText(otherPlayers[0].role);
    }
    
    if (otherPlayers[1]) {
        document.getElementById('rightPlayerName').textContent = otherPlayers[1].name;
        document.getElementById('rightPlayerCards').textContent = otherPlayers[1].hand.length;
        document.getElementById('rightPlayerRole').textContent = getRoleText(otherPlayers[1].role);
    }
    
    // Update my role
    document.getElementById('myRole').textContent = getRoleText(myPlayer.role);
    
    // Update current turn
    const currentPlayer = currentRoom.players[gs.currentPlayerIndex];
    document.getElementById('currentTurn').textContent = `当前玩家: ${currentPlayer.name}`;
    
    // Update last play
    if (gs.lastPlay) {
        document.getElementById('lastPlay').style.display = 'block';
        const lastPlayCards = document.getElementById('lastPlayCards');
        lastPlayCards.innerHTML = '';
        gs.lastPlay.cards.forEach(card => {
            lastPlayCards.appendChild(createCardElement(card, false));
        });
    } else {
        document.getElementById('lastPlay').style.display = 'none';
    }
    
    // Update my hand
    renderHand(myPlayer.hand);
    
    // Update actions
    const isMyTurn = currentPlayer.id === playerId;
    
    if (currentRoom.status === 'bidding') {
        document.getElementById('biddingActions').style.display = isMyTurn ? 'flex' : 'none';
        document.getElementById('playingActions').style.display = 'none';
    } else if (currentRoom.status === 'playing') {
        document.getElementById('biddingActions').style.display = 'none';
        document.getElementById('playingActions').style.display = isMyTurn ? 'flex' : 'none';
    }
    
    if (isMyTurn) {
        showMessage('轮到你了！', 'info');
    }
}

// Render hand
function renderHand(hand) {
    const handDiv = document.getElementById('myHand');
    handDiv.innerHTML = '';
    selectedCards = [];
    
    hand.forEach((card, index) => {
        const cardEl = createCardElement(card, true);
        cardEl.onclick = () => toggleCardSelection(index, cardEl);
        handDiv.appendChild(cardEl);
    });
}

// Create card element
function createCardElement(card, selectable) {
    const cardEl = document.createElement('div');
    cardEl.className = 'card';
    
    const suit = getSuitSymbol(card.suit);
    const rank = getRankText(card.rank);
    const color = (card.suit === 'heart' || card.suit === 'diamond') ? 'red' : 'black';
    
    cardEl.classList.add(color);
    cardEl.innerHTML = `<div>${suit}</div><div>${rank}</div>`;
    
    return cardEl;
}

// Toggle card selection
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

// Get suit symbol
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

// Get rank text
function getRankText(rank) {
    const ranks = {
        3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
        11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2',
        16: '小王', 17: '大王'
    };
    return ranks[rank] || '';
}

// Get role text
function getRoleText(role) {
    if (role === 'landlord') return '🎩 地主';
    if (role === 'farmer') return '👨‍🌾 农民';
    return '';
}

// Show screen
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    document.getElementById(screenId).classList.add('active');
}

// Show message
function showMessage(text, type) {
    const msgDiv = document.getElementById('gameMessage');
    msgDiv.textContent = text;
    msgDiv.className = `message ${type}`;
    msgDiv.style.display = 'block';
    
    setTimeout(() => {
        msgDiv.style.display = 'none';
    }, 3000);
}

// Back to lobby
function backToLobby() {
    currentRoom = null;
    selectedCards = [];
    showScreen('lobbyScreen');
}
