// @ts-check
'use strict';

import { querySelectorWithAssertion } from '../utils.mjs';

const tabListElement = /** @type {HTMLDivElement} */ (
    querySelectorWithAssertion('#tab-list')
);

const chatInputElement = /** @type {HTMLTextAreaElement} */ (
    querySelectorWithAssertion('#message-input')
);

/**
 * @typedef {{ text: string, label?: string }} SuggestionItem
 */

class TabListManager {
    /** @type {number} */
    #selectedIndex;

    /** @type {SuggestionItem[]} */
    #items;

    /** @type {number} */
    #replaceStart;

    /** @type {number} */
    #replaceEnd;

    /** @type {string} */
    #activeRequestId;

    constructor() {
        this.#selectedIndex = 0;
        this.#items = [];
        this.#replaceStart = 0;
        this.#replaceEnd = 0;
        this.#activeRequestId = '';
    }

    /**
     * @param {string} requestId
     */
    setActiveRequestId(requestId) {
        this.#activeRequestId = requestId;
    }

    /**
     * @returns {string}
     */
    getActiveRequestId() {
        return this.#activeRequestId;
    }

    /**
     * Show generic suggestions returned by the mod.
     * @param {string[]} suggestions
     * @param {number} start
     * @param {number} end
     * @param {string} [requestId]
     */
    showSuggestions(suggestions, start, end, requestId) {
        if (requestId && requestId !== this.#activeRequestId) {
            return;
        }
        if (!suggestions || suggestions.length === 0) {
            this.hide();
            return;
        }

        this.#replaceStart = Math.max(0, start);
        this.#replaceEnd = Math.max(this.#replaceStart, end);
        this.#populateList(
            suggestions.map((text) => ({
                text,
                label: text,
            })),
        );
        this.show();
    }

    /**
     * Local player-name completion fallback for plain chat.
     * @param {import('../messages/message_types.mjs').PlayerInfo[]} players
     */
    openPlayerTabList(players) {
        const cursorPos = chatInputElement.selectionStart;
        const textBefore = chatInputElement.value.substring(0, cursorPos);
        const match = textBefore.match(/(.*?)([^\s/]*)$/);
        if (!match) {
            return;
        }

        const prefix = (match[2] ?? '').toLocaleLowerCase();
        if (!prefix) {
            return;
        }

        const matches = players
            .filter(
                (player) =>
                    player.playerName
                        .toLocaleLowerCase()
                        .startsWith(prefix) ||
                    (typeof player.playerDisplayName === 'object' &&
                        JSON.stringify(player.playerDisplayName)
                            .toLocaleLowerCase()
                            .includes(prefix)),
            )
            .map((player) => {
                const useName = textBefore.match(/^\/(tell|msg|w)\s+\S*$/i)
                    ? player.playerName
                    : player.playerName;
                return {
                    text: useName,
                    label: player.playerName,
                };
            });

        if (matches.length === 0) {
            this.hide();
            return;
        }

        this.#replaceStart = cursorPos - prefix.length;
        this.#replaceEnd = cursorPos;
        this.#populateList(matches);
        this.show();
    }

    /**
     * @param {KeyboardEvent} e
     */
    handleInputKeydown(e) {
        if (!this.visible()) {
            return;
        }

        switch (e.key) {
            case 'Tab':
                e.preventDefault();
                if (this.#items.length === 1) {
                    this.#insertSelected();
                } else if (e.shiftKey) {
                    this.#selectPrev();
                } else {
                    this.#selectNext();
                }
                return;
            case 'ArrowDown':
                e.preventDefault();
                this.#selectNext();
                return;
            case 'ArrowUp':
                e.preventDefault();
                this.#selectPrev();
                return;
            case 'Enter':
                e.preventDefault();
                this.#insertSelected();
                return;
            case 'Escape':
                e.preventDefault();
                this.hide();
                return;
            case 'Shift':
            case 'Control':
            case 'Alt':
            case 'Meta':
                return;
            default:
                break;
        }
    }

    show() {
        tabListElement.style.display = 'flex';
        const inputAreaElement = querySelectorWithAssertion('#input-area');
        const inputRect = inputAreaElement.getBoundingClientRect();
        tabListElement.style.bottom = `${window.innerHeight - inputRect.bottom + inputRect.height + 5}px`;
        const style = window.getComputedStyle(chatInputElement);
        const paddingLeft = style.paddingLeft || '0px';
        tabListElement.style.left = `calc(${this.#getPixelsToCursor()}px + ${paddingLeft})`;
    }

    hide() {
        tabListElement.style.display = 'none';
        this.#items = [];
        this.#activeRequestId = '';
        const ul = tabListElement.querySelector('ul');
        if (ul) {
            ul.replaceChildren();
        }
    }

    visible() {
        return tabListElement.style.display !== 'none';
    }

    /**
     * @param {SuggestionItem[]} matches
     */
    #populateList(matches) {
        this.#items = matches.slice(0, 20);
        const ul = tabListElement.querySelector('ul');
        if (!ul) {
            return;
        }

        ul.replaceChildren(
            ...this.#items.map((match, index) => {
                const li = document.createElement('li');
                li.addEventListener('mousedown', (event) => {
                    event.preventDefault();
                    this.#updateSelection(index);
                    this.#insertSelected();
                });
                li.addEventListener('mouseenter', () => {
                    this.#updateSelection(index);
                });
                li.textContent = match.label || match.text;
                return li;
            }),
        );

        this.#updateSelection(0);
    }

    /**
     * @param {number} newIndex
     */
    #updateSelection(newIndex) {
        const ul = tabListElement.querySelector('ul');
        if (!ul) {
            return;
        }
        const items = ul.querySelectorAll('li');
        items.forEach((item, index) => {
            item.classList.toggle('selected', index === newIndex);
        });
        this.#selectedIndex = newIndex;
    }

    #selectNext() {
        if (this.#items.length === 0) {
            return;
        }
        this.#updateSelection((this.#selectedIndex + 1) % this.#items.length);
    }

    #selectPrev() {
        if (this.#items.length === 0) {
            return;
        }
        this.#updateSelection(
            (this.#selectedIndex - 1 + this.#items.length) % this.#items.length,
        );
    }

    #insertSelected() {
        const selected = this.#items[this.#selectedIndex];
        if (!selected) {
            return;
        }

        const value = chatInputElement.value;
        const before = value.substring(0, this.#replaceStart);
        const after = value.substring(this.#replaceEnd);
        const insertion = selected.text;
        const needsSpace =
            after.length === 0 ||
            (!after.startsWith(' ') && !insertion.endsWith(' '));
        const newBefore =
            before + insertion + (needsSpace && after.length === 0 ? ' ' : '');
        chatInputElement.value = newBefore + after;
        chatInputElement.selectionStart = newBefore.length;
        chatInputElement.selectionEnd = newBefore.length;
        this.hide();
        chatInputElement.focus();
    }

    #getPixelsToCursor() {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (!context) {
            return 0;
        }

        const style = window.getComputedStyle(chatInputElement);
        context.font =
            style.font ||
            [
                style.fontStyle,
                style.fontVariant,
                style.fontWeight,
                `${style.fontSize}/${style.lineHeight}`,
                style.fontFamily,
            ].join(' ');

        const beforeCursor = chatInputElement.value.substring(
            0,
            chatInputElement.selectionStart,
        );
        const currentLine = beforeCursor.split(/\r?\n/).pop() ?? '';
        return context.measureText(currentLine).width;
    }
}

export const tabListManager = new TabListManager();
