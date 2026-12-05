package dev.creesch.config;

import com.google.gson.GsonBuilder;
import dev.creesch.util.AuthTokens;
import dev.isxander.yacl3.config.v2.api.ConfigClassHandler;
import dev.isxander.yacl3.config.v2.api.SerialEntry;
import dev.isxander.yacl3.config.v2.api.serializer.GsonConfigSerializerBuilder;
import java.util.Arrays;
import java.util.List;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.resources.Identifier;

public class ModConfig {

    public static ConfigClassHandler<ModConfig> HANDLER =
        ConfigClassHandler.createBuilder(ModConfig.class)
            .id(Identifier.fromNamespaceAndPath("web-chat", "web-config"))
            .serializer((config) ->
                GsonConfigSerializerBuilder.create(config)
                    .setPath(
                        FabricLoader.getInstance()
                            .getConfigDir()
                            .resolve("web-chat.json5")
                    )
                    .appendGsonBuilder(GsonBuilder::setPrettyPrinting)
                    .setJson5(true)
                    .build()
            )
            .build();

    @SerialEntry(comment = "Port number used to serve the webinterface")
    public int httpPortNumber = 8080;

    @SerialEntry(
        comment = "Open the web chat to your local network so other devices (like your phone) can connect. " +
            "When disabled the chat is only reachable from this computer through localhost. " +
            "Access always requires the auth token."
    )
    public boolean openChatToLan = false;

    @SerialEntry(
        comment = "Secret token required to open the web UI and connect the websocket. Auto-generated when empty."
    )
    public String authToken = "";

    @SerialEntry(comment = "Maximum chat messages accepted from the web UI per second")
    public int sendRateLimitPerSecond = 5;

    @SerialEntry(comment = "Enable ping on username")
    public boolean pingOnUsername = true;

    @SerialEntry(comment = "Extra ping keywords")
    public List<String> pingKeywords = Arrays.asList();

    @SerialEntry(comment = "Enable development mode")
    public boolean developmentMode = false;

    @SerialEntry(comment = "Web interface static files path")
    public String staticFilesPath = "";

    public static void init() {
        HANDLER.load();
        ModConfig config = HANDLER.instance();
        boolean changed = false;
        if (config.httpPortNumber < 1024 || config.httpPortNumber > 65535) {
            config.httpPortNumber = 8080;
            changed = true;
        }
        if (config.sendRateLimitPerSecond < 1) {
            config.sendRateLimitPerSecond = 1;
            changed = true;
        }
        if (config.sendRateLimitPerSecond > 20) {
            config.sendRateLimitPerSecond = 20;
            changed = true;
        }
        if (!AuthTokens.isValidFormat(config.authToken)) {
            config.authToken = AuthTokens.generate();
            changed = true;
        }
        if (changed) {
            HANDLER.save();
        }
    }

    public void regenerateAuthToken() {
        authToken = AuthTokens.generate();
        HANDLER.save();
    }

    public String authenticatedLocalUrl() {
        return "http://localhost:" + httpPortNumber + "/?token=" + authToken;
    }

    public String appendToken(String baseUrl) {
        if (baseUrl == null || baseUrl.isBlank()) {
            return null;
        }
        String separator = baseUrl.contains("?") ? "&" : "?";
        return baseUrl + separator + "token=" + authToken;
    }
}
