package io.github.jorunoc.marketverse.preview;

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

    final String address;
    final int maxBytes;
    final String mime;

    private Endpoints(String url, int maxBytes, String mime) {
        this.address = url;
        this.maxBytes = maxBytes;
        this.mime = mime;
    }

    static Endpoints find(Set<String> keys, String route, long nowSeconds) {
        if (route == null || route.length() > 76) return null;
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
