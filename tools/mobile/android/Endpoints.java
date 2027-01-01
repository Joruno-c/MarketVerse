package io.github.jorunoc.marketverse.preview;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.charset.CharacterCodingException;
import java.util.Map;
import java.util.HashMap;
import java.util.Set;
import java.util.HashSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Translate a bundled catalogue key to a public request. Never proxy a URL. */
final class Endpoints {
    private static final Pattern STOCK = Pattern.compile(
        "stock/(us[A-Z][A-Z0-9]{0,8}(?:\\.[A-Z])?|hk[0-9]{5}|(?:sh|sz|bj)[0-9]{6})");
    private static final Pattern OHLC = Pattern.compile(
        "ohlc/([A-Z0-9]{1,14})/(5|15|60|240|1440)/([0-9]{10})");

    private static final class Entry {
        final long time;
        final Set<String> keys;
        Entry(long time, Set<String> keys) { this.time = time; this.keys = keys; }
    }

    // This gate only constrains the destination. TypeScript checks the full
    // row, status, issuer class, currency and duplicates before displaying it.
    // No row from a downloaded file can grant general stock or group access.
    static final class Directories {
        private final Map<String,Entry> entries = new HashMap<>();
        private final Map<String,Long> generations = new HashMap<>();
        private long serial;
        private static final Pattern US = Pattern.compile("(?m)^Y\\|([A-Z][A-Z0-9]{0,8}(?:[.\\-][A-Z])?)\\|[^|\\r\\n]+\\|[QNAPZVFM]\\|[^|\\r\\n]*\\|N\\|[^|\\r\\n]*\\|N\\|");
        private static final Pattern HK = Pattern.compile("([0-9]{4,5})\\.HK");
        private static final Pattern CN = Pattern.compile("\"code\"\\s*:\\s*\"((?:60|68|30|00|92)[0-9]{4})\"");
        // Project only short identity fields. Company descriptions can contain
        // quoted commas, line breaks, or even what looks like another record.
        private static boolean hongKong(String text, Set<String> allowed) {
            int width = 0, col = 0, size = 0;
            boolean quoted = false, ended = false;
            String[] row = new String[65];
            StringBuilder field = new StringBuilder();
            Set<String> seen = new HashSet<>();
            for (int i = 0; i <= text.length(); i++) {
                char c = i == text.length() ? '\n' : text.charAt(i);
                if (++size > 100000 || col >= row.length) return false;
                if (c == '"') {
                    if (quoted && i+1 < text.length() && text.charAt(i+1) == '"') {
                        if (field.length() < 20) field.append('"');
                        i++;
                    } else if (quoted) {
                        quoted = false;
                        ended = true;
                    } else if (field.length() == 0 && !ended) quoted = true;
                    else return false;
                } else if (!quoted && (c == ',' || c == '\n' || c == '\r')) {
                    row[col++] = field.toString();
                    ended = false;
                    field.setLength(0);
                    if (c == ',') continue;
                    size = 0;
                    if (width == 0) {
                        width = col;
                        if ((width != 22 && width != 24) || !"symbol".equals(row[0])
                            || !"currency".equals(row[3]) || !"exchange".equals(row[7])
                            || !"mic".equals(row[8]) || !"delisted".equals(row[width-1])) return false;
                    } else {
                        Matcher match = HK.matcher(row[0]);
                        if (match.matches()) {
                            String number = match.group(1);
                            if (number.length() == 4) number = "0" + number;
                            String code = "hk" + number;
                            if (!seen.add(code)) allowed.remove(code);
                            else if (col == width && !number.startsWith("8") && !number.equals("00000")
                                && "HKD".equals(row[3]) && "HKG".equals(row[7]) && "XHKG".equals(row[8])
                                && "False".equals(row[width-1])) allowed.add(code);
                            if (seen.size() > 20000) return false;
                        }
                    }
                    col = 0;
                } else {
                    if (ended) return false;
                    if (field.length() < 20) field.append(c);
                }
            }
            return !quoted && !allowed.isEmpty();
        }

        synchronized long begin(String market) {
            generations.put(market, ++serial);
            return serial;
        }
        boolean install(String market, long index, byte[] raw, long now) {
            if (raw.length > 8388608) return false;
            final String text;
            try { text = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(raw)).toString(); }
            catch (CharacterCodingException e) { return false; }
            if (!("US".equals(market) || "HK".equals(market) || "CN".equals(market))) return false;
            if ("US".equals(market) && (!text.startsWith("Nasdaq Traded|Symbol|Security Name|")
                || !text.contains("File Creation Time:"))) return false;
            if ("HK".equals(market) && !text.startsWith("symbol,name,summary,currency,")) return false;
            if ("CN".equals(market) && !text.contains("\"stockList\"")) return false;
            Set<String> allowed = new HashSet<>();
            if ("HK".equals(market)) {
                if (!hongKong(text, allowed)) return false;
            } else {
                Pattern pattern = "US".equals(market) ? US : CN;
                Matcher match = pattern.matcher(text);
                while (match.find()) {
                    String value = match.group(1);
                    String code;
                    if ("US".equals(market)) {
                        if (value.equals("DJI") || value.equals("INX") || value.equals("IXIC")) continue;
                        code = "us" + value.replace('-', '.');
                    } else {
                        code = (value.startsWith("6") ? "sh" : value.startsWith("9") ? "bj" : "sz") + value;
                    }
                    allowed.add(code);
                    if (allowed.size() > 40000) return false;
                }
            }
            if (allowed.isEmpty()) return false;
            synchronized (this) {
                if (!Long.valueOf(index).equals(generations.get(market))) return false;
                generations.remove(market);
                entries.put(market, new Entry(now,allowed));
                return true;
            }
        }
        synchronized boolean permits(String code, long now) {
            String market = code.startsWith("us") ? "US" : code.startsWith("hk") ? "HK" : "CN";
            Entry entry = entries.get(market);
            if (entry == null || now < entry.time || now - entry.time >= 1800) {
                entries.remove(market);
                return false;
            }
            return entry.keys.contains(code);
        }
    }

    final String market;
    final String address;
    final int maxBytes;
    final String mime;

    private Endpoints(String url, int maxBytes, String mime) {
        this(url, maxBytes, mime, null);
    }
    private Endpoints(String url, int maxBytes, String mime, String market) {
        this.market = market;
        this.address = url;
        this.maxBytes = maxBytes;
        this.mime = mime;
    }

    static Endpoints find(Set<String> keys, String route, long nowSeconds) {
        return find(keys,route,nowSeconds,null);
    }

    static Endpoints find(Set<String> keys, String route, long nowSeconds, Directories directories) {
        if (route == null || route.length() > 76) return null;
        if (route.startsWith("catalog/") && keys.contains(route)) {
            if ("catalog/US".equals(route)) return new Endpoints(
                "https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqtraded.txt", 6291456, "text/plain", "US");
            if ("catalog/HK".equals(route)) return new Endpoints(
                "https://api.github.com/repos/JerBouma/FinanceDatabase/contents/database/equities/HKG.csv?ref=main", 8388608, "text/plain", "HK");
            if ("catalog/CN".equals(route)) return new Endpoints(
                "https://www.cninfo.com.cn/new/data/szse_stock.json", 5242880, "application/json", "CN");
        }
        if (route.startsWith("counter/") && directories != null) {
            String code = route.substring(8);
            String label = code.startsWith("us") ? "US" : code.startsWith("hk") ? "HK" : "CN";
            if (!keys.contains("catalog/" + label) || !STOCK.matcher("stock/" + code).matches() ||
                !directories.permits(code,nowSeconds)) return null;
            return new Endpoints("https://api.ashareapi.com/v1/quote?code=" + code,65536,"application/json");
        }
        if (route.startsWith("stocks/")) {
            String[] codes = route.substring(7).split("/", -1);
            if (codes.length < 2 || codes.length > 5) return null;
            Set<String> seen = new HashSet<>();
            String venue = null;
            for (String code : codes) {
                String key = "stock/" + code;
                if (!STOCK.matcher(key).matches() || !keys.contains(key) || !seen.add(code)) return null;
                String market = code.startsWith("us") ? "US" : code.startsWith("hk") ? "HK" : "CN";
                if (venue != null && !venue.equals(market)) return null;
                venue = market;
            }
            return new Endpoints("https://api.ashareapi.com/v1/quote?code=" + String.join("%2C", codes),
                65536, "application/json");
        }
        if (keys.contains(route)) {
            if ("ecb".equals(route)) return new Endpoints(
                "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", 16384, "application/xml");
            if ("frankfurter".equals(route)) return new Endpoints(
                "https://api.frankfurter.dev/v2/providers/ecb/rates?base=EUR&quotes=USD,HKD,CNY", 16384, "application/json");
            Matcher s = STOCK.matcher(route);
            if (s.matches()) return new Endpoints(
                "https://api.ashareapi.com/v1/quote?code=" + s.group(1), 65536, "application/json");
        }
        Matcher c = OHLC.matcher(route);
        if (!c.matches() || !keys.contains("ohlc/" + c.group(1))) return null;
        long age = nowSeconds - Long.parseLong(c.group(3));
        if (age < 0 || age > 366L * 86400) return null;
        boolean day = "1440".equals(c.group(2));
        return new Endpoints("https://api.kraken.com/0/public/OHLC?pair=" + c.group(1)
            + (day ? "%2FUSD" : "USD") + "&interval=" + c.group(2) + "&since=" + c.group(3)
            + (day ? "&assetVersion=1" : ""), 524288, "application/json");
    }
}
