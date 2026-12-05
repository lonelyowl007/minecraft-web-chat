// @ts-check
'use strict';

import { querySelectorWithAssertion } from './utils.mjs';
import { initializeObfuscation } from './messages/message_parsing.mjs';
import { serverInfo } from './managers/server_info.mjs';
import { playerList, toggleSidebar } from './managers/player_list.mjs';
import { directMessageManager } from './managers/direct_message.mjs';
import { parseModServerMessage } from './messages/message_types.mjs';
import { faviconManager } from './managers/favicon_manager.mjs';
import { tabListManager } from './managers/tab_list_manager.mjs';
import { messageList } from './managers/message_list.mjs';
import { setupQrButton } from './managers/qr_button.mjs';
import {
    resolveAuthToken,
    websocketUrl,
} from './auth.mjs';

/**
 * Import all types we might need
 * @typedef {import('./messages/message_types.mjs').ChatMessage} ChatMessage
 * @typedef {import('./messages/message_types.mjs').ServerConnectionState} ServerConnectionState
 * @typedef {import('./messages/message_types.mjs').ServerInfo} ServerInfo
 */

/**
 * ======================
 *  Constants & Globals
 * ======================
 */

/** @type {string | null} */
let modVersion = null;

// WebSocket Management
/** @type {number} */
const maxReconnectAttempts = 300; // TODO: add a reconnect button after automatic retries are done.
/** @type {WebSocket | null} */
let ws = null;
/** @type {number} */
let reconnectAttempts = 0;

/** @type {string} */
const authToken = resolveAuthToken();

/** @type {number} */
let tabCompleteRequestCounter = 0;

/** @type {number | null} */
let tabCompleteDebounce = null;

/**
 * ======================
 *  HTML elements
 * ======================
 */

const statusElement = /** @type {HTMLDivElement} */ (
    querySelectorWithAssertion('#status')
);
const sidebarToggleElement = /** @type {HTMLImageElement} */ (
    querySelectorWithAssertion('#sidebar-toggle')
);

const inputAlertElement = /** @type {HTMLDivElement} */ (
    querySelectorWithAssertion('#input-alert')
);

const clearRecipientElement = /** @type {HTMLImageElement} */ (
    querySelectorWithAssertion('#direct-message-clear')
);

const chatInputElement = /** @type {HTMLTextAreaElement} */ (
    querySelectorWithAssertion('#message-input')
);

const messageSendButtonElement = /** @type {HTMLImageElement} */ (
    querySelectorWithAssertion('#message-send-button')
);

/**
 * ======================
 *  Event listeners and handlers
 * ======================
 */

sidebarToggleElement.addEventListener('click', () => {
    toggleSidebar();
});

// History requests need a server to target, so the message list delegates the
// actual send back to us here.
messageList.init((limit, before) => {
    const serverId = serverInfo.getId();
    if (!serverId) {
        return false;
    }
    sendWebsocketMessage('history', { serverId, limit, before });
    return true;
});

setupQrButton();

clearRecipientElement.addEventListener('click', () => {
    directMessageManager.clearPlayer();
});

// Clicked send button
messageSendButtonElement.addEventListener('click', () => {
    sendChatMessage();
});

// Focus input on load
chatInputElement.focus();

chatInputElement.addEventListener('keydown', function (e) {
    setChatInputError(false);

    if (tabListManager.visible()) {
        tabListManager.handleInputKeydown(e);
        if (e.key === 'Tab' || e.key === 'Enter' || e.key === 'Escape') {
            return;
        }
    }

    switch (e.key) {
        case 'Escape':
            chatInputElement.blur();
            return;
        case 'Tab':
            e.preventDefault();
            requestTabComplete(true);
            return;
        case 'Enter':
            e.preventDefault();
            sendChatMessage();
            return;
    }
});

chatInputElement.addEventListener('input', function () {
    setChatInputError(false);
    const value = chatInputElement.value;
    if (value.startsWith('/')) {
        if (tabCompleteDebounce !== null) {
            window.clearTimeout(tabCompleteDebounce);
        }
        tabCompleteDebounce = window.setTimeout(() => {
            requestTabComplete(false);
        }, 75);
    } else if (tabListManager.visible()) {
        tabListManager.hide();
    }
});

// Hide tablist when textarea loses focus
chatInputElement.addEventListener('blur', function () {
    window.setTimeout(() => tabListManager.hide(), 150);
});

/**
 * ======================
 *  Chat related functions
 * ======================
 */

/**
 * Handle different minecraft server connection states
 * @param {ServerConnectionState} message
 */
function handleMinecraftServerConnectionState(message) {
    switch (message.payload) {
        case 'init':
            // Note: Initially used to clear messageHistory. As it turns out init events can also happen when already on a server.
            // Leaving this message in for potential debugging purposes because it can indicate minecraft server or connection issues.
            console.log('Received init event. It is something, init?');
            break;
        case 'join':
            console.log('Received join event. Welcome welcome!');
            updateConnectionStatus('connected', message.server);
            break;
        case 'disconnect':
            console.log('Received disconnect event. Sad to see you go.');
            updateConnectionStatus('no-server');
            break;
    }
}

/**
 * ======================
 *  Websocket related functions
 * ======================
 */

/**
 * Update UI to match websocket and minecraft server connection state.
 * @param {'connected' | 'no-server' | 'disconnected' | 'error'} connectionStatus
 * @param {ServerInfo} [server]
 */
function updateConnectionStatus(connectionStatus, server) {
    switch (connectionStatus) {
        case 'connected':
            if (!server) {
                throw new Error('Server info is required for connected state.');
            }

            // First clear whatever is in history as well as the player list so the slate is clean.
            // Note: the join event often comes after the client already received messages.
            // This is not a problem as they are stored in the message history and will loaded again once history is requested.
            // The player list is also send every few seconds so this is also not an issue.
            // Doing it in a different way would make things more complex than needed.
            playerList.clearAll();
            messageList.clear();

            // Then we update server info.
            serverInfo.update(server.name, server.identifier);
            faviconManager.setConnectionState(connectionStatus);

            // Finally request message history
            messageList.requestRecentHistory();
            break;
        case 'no-server':
            faviconManager.setConnectionState(connectionStatus);
            serverInfo.clear();
            playerList.clearAll();
            break;
        case 'disconnected':
            faviconManager.setConnectionState(connectionStatus);
            serverInfo.clear();
            statusElement.dataset['status'] = 'disconnected';
            statusElement.textContent = 'Disconnected from Minecraft';
            break;
        case 'error':
            faviconManager.setConnectionState(connectionStatus);
            serverInfo.clear();
            statusElement.dataset['status'] = 'error';
            statusElement.textContent = 'Error: See browser console';
            break;
    }
}

function connect() {
    if (!authToken) {
        statusElement.dataset['status'] = 'error';
        statusElement.textContent =
            'Missing token. Use /webchat open in-game.';
        return;
    }

    ws = new WebSocket(websocketUrl(authToken));

    ws.onopen = function () {
        console.log('Connected to websocket server');
        // Connected to the mod, but not in a game until a join event arrives.
        updateConnectionStatus('no-server');
        reconnectAttempts = 0; // Reset attempts
    };

    ws.onclose = function () {
        console.log('Websocket connection closed. Attempting to reconnect...');
        updateConnectionStatus('disconnected');

        if (reconnectAttempts < maxReconnectAttempts) {
            reconnectAttempts++;
            setTimeout(connect, 2000);
        }
    };

    ws.onerror = function (error) {
        console.error('WebSocket error:', error);
        updateConnectionStatus('error');
    };

    ws.onmessage = function (event) {
        /** @type {string} */
        const rawJson = event.data;
        console.log('Got websocket message:', rawJson);

        try {
            const message = parseModServerMessage(rawJson);

            if (modVersion === null) {
                modVersion = message.modVersion;
                console.log('Mod version:', modVersion);
            } else if (modVersion !== message.modVersion) {
                console.warn(
                    'Mod version mismatch:',
                    modVersion,
                    message.modVersion,
                );
                location.reload();
            }

            switch (message.type) {
                case 'chatMessage': {
                    const isNew = messageList.addMessage(message);
                    // Notify only for genuinely new (non-duplicate) live
                    // messages, never for backfilled history.
                    if (isNew && !message.payload.history) {
                        faviconManager.handleNewMessage(message.payload.isPing);
                    }
                    break;
                }
                case 'historyMetaData':
                    messageList.handleHistoryMetaData(message);
                    break;
                case 'serverConnectionState':
                    handleMinecraftServerConnectionState(message);
                    break;
                case 'serverPlayerList':
                    playerList.updatePlayerList(message.payload);
                    break;
                case 'tabCompleteResult':
                    tabListManager.showSuggestions(
                        message.payload.suggestions || [],
                        message.payload.start,
                        message.payload.end,
                        message.payload.requestId,
                    );
                    break;
            }
        } catch (e) {
            console.error('Error processing message:', e);
        }
    };
}

/**
 * History request parameters
 * @typedef {Object} HistoryRequest
 * @property {string} serverId - Unix timestamp
 * @property {number} limit - Number of messages to return
 * @property {number} [before] - Message ID to fetch history before
 */

/**
 * Tab complete request parameters
 * @typedef {Object} TabCompleteRequest
 * @property {string} requestId
 * @property {string} text
 * @property {number} cursor
 */

/**
 * Send a message back to minecraft.
 * @param {'chat' | 'history' | 'tabComplete'} type
 * @param {string | HistoryRequest | TabCompleteRequest} payload
 */
function sendWebsocketMessage(type, payload) {
    if (ws?.readyState !== WebSocket.OPEN) {
        console.log('WebSocket is not connected');
        updateConnectionStatus('disconnected');
        return;
    }

    ws.send(
        JSON.stringify({
            type,
            payload,
        }),
    );
}

/**
 * @param {boolean} fromTabKey
 */
function requestTabComplete(fromTabKey) {
    const text = chatInputElement.value;
    const cursor = chatInputElement.selectionStart;

    if (!text.startsWith('/')) {
        if (fromTabKey) {
            tabListManager.openPlayerTabList(playerList.getAllPlayers());
        }
        return;
    }

    const requestId = `tc-${++tabCompleteRequestCounter}`;
    tabListManager.setActiveRequestId(requestId);
    sendWebsocketMessage('tabComplete', {
        requestId,
        text,
        cursor,
    });
}

/**
 * Set the chat input error state
 * @param {boolean} isError
 * @param {string} [message]
 */
function setChatInputError(isError, message = '') {
    const span = inputAlertElement.querySelector('span');
    if (!span) {
        return;
    }

    if (isError) {
        chatInputElement.classList.add('error');
        chatInputElement.ariaInvalid = 'true';
        inputAlertElement.style.display = 'flex';
        inputAlertElement.ariaHidden = 'false';
        span.textContent = message || 'Could not send message.';
    } else {
        chatInputElement.classList.remove('error');
        chatInputElement.ariaInvalid = 'false';
        inputAlertElement.style.display = 'none';
        inputAlertElement.ariaHidden = 'true';
        span.textContent = '';
    }
}

function sendChatMessage() {
    let message = chatInputElement.value;
    if (!message.trim()) {
        return;
    }

    const player = directMessageManager.getPlayer();
    if (player) {
        message = `/w ${player.playerName} ${message}`;
    }

    console.log(`Sending chat message: ${message}`);

    sendWebsocketMessage('chat', message);
    chatInputElement.value = '';
    tabListManager.hide();

    // Keep focus on input to prevent keyboard from disappearing on mobile
    chatInputElement.focus();
}

/**
 * ======================
 *  Init
 * ======================
 */

connect();
initializeObfuscation();
