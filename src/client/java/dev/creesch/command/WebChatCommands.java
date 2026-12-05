package dev.creesch.command;

import dev.creesch.WebchatClient;
import dev.creesch.config.ModConfig;
import dev.creesch.util.BrowserOpener;
import net.fabricmc.fabric.api.client.command.v2.ClientCommandRegistrationCallback;
import net.fabricmc.fabric.api.client.command.v2.ClientCommands;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import java.net.URI;

public final class WebChatCommands {

    private WebChatCommands() {}

    public static void register() {
        ClientCommandRegistrationCallback.EVENT.register(
            (dispatcher, buildContext) ->
                dispatcher.register(
                    ClientCommands.literal("webchat")
                        .executes(context -> {
                            sendStatus();
                            return 1;
                        })
                        .then(
                            ClientCommands.literal("open").executes(context -> {
                                String url = authenticatedUrl();
                                boolean opened = BrowserOpener.open(url);
                                Minecraft client = Minecraft.getInstance();
                                if (client.player == null) {
                                    return 0;
                                }
                                if (opened) {
                                    client.player.sendSystemMessage(
                                        Component.literal(
                                            "Opening web chat in your browser..."
                                        ).withStyle(ChatFormatting.GREEN)
                                    );
                                    return 1;
                                }
                                client.player.sendSystemMessage(
                                    Component.literal(
                                        "Could not open the browser. Use /webchat copy."
                                    ).withStyle(ChatFormatting.RED)
                                );
                                return 0;
                            })
                        )
                        .then(
                            ClientCommands.literal("url").executes(context -> {
                                sendClickableUrl();
                                return 1;
                            })
                        )
                        .then(
                            ClientCommands.literal("copy").executes(context -> {
                                Minecraft client = Minecraft.getInstance();
                                if (client.player == null) {
                                    return 0;
                                }
                                client.keyboardHandler.setClipboard(
                                    authenticatedUrl()
                                );
                                client.player.sendSystemMessage(
                                    Component.literal(
                                        "Copied authenticated web chat URL to clipboard."
                                    ).withStyle(ChatFormatting.GREEN)
                                );
                                return 1;
                            })
                        )
                        .then(
                            ClientCommands.literal("token").executes(context -> {
                                Minecraft client = Minecraft.getInstance();
                                if (client.player == null) {
                                    return 0;
                                }
                                ModConfig config = ModConfig.HANDLER.instance();
                                client.player.sendSystemMessage(
                                    Component.literal("Auth token: ")
                                        .withStyle(ChatFormatting.GRAY)
                                        .append(
                                            Component.literal(config.authToken)
                                                .withStyle(ChatFormatting.YELLOW)
                                        )
                                );
                                return 1;
                            })
                        )
                        .then(
                            ClientCommands.literal("retoken").executes(
                                context -> {
                                    ModConfig config =
                                        ModConfig.HANDLER.instance();
                                    config.regenerateAuthToken();
                                    Minecraft client = Minecraft.getInstance();
                                    if (client.player != null) {
                                        client.player.sendSystemMessage(
                                            Component.literal(
                                                "New auth token generated."
                                            ).withStyle(ChatFormatting.GREEN)
                                        );
                                    }
                                    sendClickableUrl();
                                    return 1;
                                }
                            )
                        )
                        .then(
                            ClientCommands.literal("help").executes(context -> {
                                Minecraft client = Minecraft.getInstance();
                                if (client.player == null) {
                                    return 0;
                                }
                                client.player.sendSystemMessage(
                                    Component.literal(
                                        "Web Chat commands:"
                                    ).withStyle(ChatFormatting.GOLD)
                                );
                                client.player.sendSystemMessage(
                                    Component.literal(
                                        "/webchat — status + clickable link"
                                    )
                                );
                                client.player.sendSystemMessage(
                                    Component.literal(
                                        "/webchat open — open the site"
                                    )
                                );
                                client.player.sendSystemMessage(
                                    Component.literal(
                                        "/webchat copy — copy authenticated URL"
                                    )
                                );
                                client.player.sendSystemMessage(
                                    Component.literal(
                                        "/webchat token — show auth token"
                                    )
                                );
                                client.player.sendSystemMessage(
                                    Component.literal(
                                        "/webchat retoken — rotate auth token"
                                    )
                                );
                                return 1;
                            })
                        )
                )
        );
    }

    private static String authenticatedUrl() {
        WebchatClient client = WebchatClient.getInstance();
        if (client != null && client.getWebInterface() != null) {
            return client.getWebInterface().getAuthenticatedLocalUrl();
        }
        return ModConfig.HANDLER.instance().authenticatedLocalUrl();
    }

    private static void sendStatus() {
        Minecraft client = Minecraft.getInstance();
        if (client.player == null) {
            return;
        }
        ModConfig config = ModConfig.HANDLER.instance();
        client.player.sendSystemMessage(
            Component.literal("Web Chat")
                .withStyle(ChatFormatting.GOLD, ChatFormatting.BOLD)
        );
        client.player.sendSystemMessage(
            Component.literal(
                "Status: online on port " +
                    config.httpPortNumber +
                    (config.openChatToLan ? " (LAN open)" : " (localhost only)")
            ).withStyle(ChatFormatting.GREEN)
        );
        sendClickableUrl();
        client.player.sendSystemMessage(
            Component.literal("Tip: /webchat open").withStyle(
                ChatFormatting.DARK_GRAY
            )
        );
    }

    private static void sendClickableUrl() {
        Minecraft client = Minecraft.getInstance();
        if (client.player == null) {
            return;
        }
        String url = authenticatedUrl();
        client.player.sendSystemMessage(
            Component.literal("Open web chat: ")
                .withStyle(ChatFormatting.GRAY)
                .append(
                    Component.literal(url).withStyle(style ->
                        style
                            .withColor(ChatFormatting.AQUA)
                            .withUnderlined(true)
                            .withClickEvent(
                                new ClickEvent.OpenUrl(URI.create(url))
                            )
                            .withHoverEvent(
                                new HoverEvent.ShowText(
                                    Component.literal(
                                        "Click to open in browser"
                                    )
                                )
                            )
                    )
                )
        );
    }
}
