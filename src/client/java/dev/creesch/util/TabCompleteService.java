package dev.creesch.util;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.ParseResults;
import com.mojang.brigadier.suggestion.Suggestion;
import com.mojang.brigadier.suggestion.Suggestions;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.CompletableFuture;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.multiplayer.ClientSuggestionProvider;
import net.minecraft.client.multiplayer.PlayerInfo;

public final class TabCompleteService {

    private TabCompleteService() {}

    public record Result(List<String> suggestions, int start, int end) {}

    public static CompletableFuture<Result> complete(String text, int cursor) {
        if (text == null) {
            text = "";
        }
        if (cursor < 0) {
            cursor = 0;
        }
        if (cursor > text.length()) {
            cursor = text.length();
        }

        Minecraft client = Minecraft.getInstance();
        if (client == null) {
            return CompletableFuture.completedFuture(
                new Result(List.of(), cursor, cursor)
            );
        }

        if (text.startsWith("/")) {
            return completeCommand(client, text, cursor);
        }
        return CompletableFuture.completedFuture(
            completePlayers(client, text, cursor)
        );
    }

    private static CompletableFuture<Result> completeCommand(
        Minecraft client,
        String text,
        int cursor
    ) {
        ClientPacketListener connection = client.getConnection();
        if (connection == null) {
            return CompletableFuture.completedFuture(
                completePlayers(client, text, cursor)
            );
        }

        String command = text.substring(1);
        int commandCursor = Math.max(0, cursor - 1);
        if (commandCursor > command.length()) {
            commandCursor = command.length();
        }

        CommandDispatcher<ClientSuggestionProvider> dispatcher =
            connection.getCommands();
        ClientSuggestionProvider provider = connection.getSuggestionsProvider();
        ParseResults<ClientSuggestionProvider> parse = dispatcher.parse(
            command,
            provider
        );

        return dispatcher
            .getCompletionSuggestions(parse, commandCursor)
            .thenApply((Suggestions suggestions) -> {
                List<String> values = new ArrayList<>();
                for (Suggestion suggestion : suggestions.getList()) {
                    values.add(suggestion.getText());
                }
                // Brigadier ranges are relative to the command string (no leading '/').
                int start = suggestions.getRange().getStart() + 1;
                int end = suggestions.getRange().getEnd() + 1;
                return new Result(values, start, end);
            })
            .exceptionally(error -> completePlayers(client, text, cursor));
    }

    private static Result completePlayers(
        Minecraft client,
        String text,
        int cursor
    ) {
        String before = text.substring(0, cursor);
        int start = before.length();
        while (start > 0) {
            char c = before.charAt(start - 1);
            if (Character.isWhitespace(c) || c == '/' || c == '@' || c == '[') {
                break;
            }
            start--;
        }
        String prefix = before.substring(start).toLowerCase(Locale.ROOT);
        List<String> matches = new ArrayList<>();

        ClientPacketListener connection = client.getConnection();
        if (connection != null) {
            for (PlayerInfo info : connection.getOnlinePlayers()) {
                String name = info.getProfile().name();
                if (name != null && name.toLowerCase(Locale.ROOT).startsWith(prefix)) {
                    matches.add(name);
                }
            }
            for (String custom : connection
                .getSuggestionsProvider()
                .getCustomTabSuggestions()) {
                if (
                    custom != null &&
                    custom.toLowerCase(Locale.ROOT).startsWith(prefix)
                ) {
                    if (!matches.contains(custom)) {
                        matches.add(custom);
                    }
                }
            }
        }

        matches.sort(String.CASE_INSENSITIVE_ORDER);
        if (matches.size() > 20) {
            matches = new ArrayList<>(matches.subList(0, 20));
        }
        return new Result(matches, start, cursor);
    }
}
