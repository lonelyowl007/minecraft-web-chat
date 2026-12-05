package dev.creesch.util;

import java.awt.Desktop;
import java.net.URI;
import java.util.Locale;

public final class BrowserOpener {

    private static final NamedLogger LOGGER = new NamedLogger("web-chat");

    private BrowserOpener() {}

    public static boolean open(String url) {
        try {
            URI uri = URI.create(url);
            if (Desktop.isDesktopSupported()) {
                Desktop desktop = Desktop.getDesktop();
                if (desktop.isSupported(Desktop.Action.BROWSE)) {
                    desktop.browse(uri);
                    return true;
                }
            }
        } catch (Exception exception) {
            LOGGER.debug(
                "Desktop browse failed, trying OS fallback: {}",
                exception.toString()
            );
        }

        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        try {
            if (os.contains("win")) {
                new ProcessBuilder(
                    "rundll32",
                    "url.dll,FileProtocolHandler",
                    url
                ).start();
                return true;
            }
            if (os.contains("mac")) {
                new ProcessBuilder("open", url).start();
                return true;
            }
            new ProcessBuilder("xdg-open", url).start();
            return true;
        } catch (Exception exception) {
            LOGGER.error("Failed to open browser for {}", url, exception);
            return false;
        }
    }
}
