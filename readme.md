# Minecraft Web Chat mod

![Mod Icon](src/main/resources/assets/web-chat/icon.png)

Fork of [Tildes-MC/minecraft-web-chat](https://github.com/Tildes-MC/minecraft-web-chat) maintained at [lonelyowl007/minecraft-web-chat](https://github.com/lonelyowl007/minecraft-web-chat).

Upstream downloads: [[Modrinth]](https://modrinth.com/mod/web-chat) [[GitHub releases]](https://github.com/Tildes-MC/minecraft-web-chat/releases)

Web chat is a **client only** mod that gives you access to the Minecraft chat of your running game window. This allows you to chat with other players while having Minecraft in the background.

Licensed under **Apache License 2.0** (same as upstream).

# Features

- Access chat through any web browser
- Chat history is stored and available when you are on a server and open chat in a browser
- Tab completion for commands (Minecraft suggestions) and player names
- Tab icon notification for new messages when the browser isn't focused
- Fully client side, works on any server
- Ping support for your username and configurable keywords
- Send **any** chat message or `/command` from the browser (same as in-game chat)
- Full support for Minecraft's text formatting (colors, bold, italic, translation, etc.)
- Support for official click and hover interactions (opening URLs, achievement details, etc.)
- Auth token required for the web UI and websocket
- Localhost-only by default (optional LAN access still available)
- In-game helpers: `/webchat`, `/webchat open`, `/webchat copy`, …

![Demo screenshot](media/screenshot-1.5.0.jpeg)

# Availability

- Minecraft **26.3** (this fork targets 26.3 / Fabric)
- Mod loader: Fabric only

# Usage

## Requirements

- [Fabric API](https://modrinth.com/mod/fabric-api) (required)
- [YACL](https://modrinth.com/mod/yacl) (required)
- [Mod Menu](https://modrinth.com/mod/modmenu) (optional, needed for configuration)

## Installation

1. Build this fork (`./gradlew build`) or install a release jar into `.minecraft/mods`.
2. Start Minecraft with Fabric + Fabric API + YACL.
3. Join a world/server.
4. Run `/webchat open` (or `/webchat` for a clickable authenticated link).
5. Chat from the browser.

### Commands

| Command | Action |
| --- | --- |
| `/webchat` | Status + clickable authenticated URL |
| `/webchat open` | Open the web UI in your browser |
| `/webchat url` | Show the clickable URL again |
| `/webchat copy` | Copy the authenticated URL |
| `/webchat token` | Show the auth token |
| `/webchat retoken` | Rotate the auth token |
| `/webchat help` | List commands |

## Settings

### Message settings

- `Ping on Username` - Ping the browser window when a player's username appears in chat.
- `Extra Ping keywords` - Extra words that also trigger a browser ping.

### Network settings

- `HTTP Port` - Port used to serve the web interface (`8080` by default).
- `Open Chat to LAN` - When enabled, other devices on your LAN can connect (QR button). **Disabled by default** in this fork.
- `Auth Token` - Secret required for page + websocket access (auto-generated).
- `Send Rate Limit` - Max messages/second accepted from the web UI.

# Security & Privacy

- The web server binds to **localhost** unless you enable LAN access.
- Every HTTP and websocket request requires the **auth token**.
- Outbound chat from the browser is rate-limited.
- Existing Origin checks for websocket connections are kept.
- No chat data is sent over the internet beyond normal Minecraft traffic.

**Important:** Do **not** expose the web chat port to the internet. For remote access, use a VPN (for example [Tailscale](https://tailscale.com/)).

# Develop

```bash
./gradlew build
./gradlew runClient
```

Jar output: `build/libs/web-chat-<version>.jar`
