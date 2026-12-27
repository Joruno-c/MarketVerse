package io.github.jorunoc.marketverse.preview;

import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.HashSet;
import java.util.Set;

/** Host JVM tests run against the same catalogue that is packed into the APK. */
public final class EndpointChecks {
    private static final long NOW = 1800000000L;

    private static void test(boolean ok) {
        if (!ok) throw new AssertionError("Invalid mobile endpoint");
    }

    public static void main(String[] args) throws Exception {
        Set<String> keys = new HashSet<>(Files.readAllLines(Paths.get(args[0])));
        test(keys.size() >= 1500 && keys.contains("stock/usAAPL") && keys.contains("stock/hk00700")
            && keys.contains("stock/sh600519") && keys.contains("ohlc/BTC"));
        int accepted = 0;
        int rejected = 0;
        for (String key : keys) {
            boolean candles = key.startsWith("ohlc/");
            String route = candles ? key + "/5/1799998800" : key;
            Endpoints e = Endpoints.find(keys, route, NOW);
            test(e != null && e.address.startsWith("https://") && e.maxBytes <= 524288);
            if (key.startsWith("stock/"))
                test(e.address.equals("https://api.ashareapi.com/v1/quote?code=" + key.substring(6)));
            if (candles) {
                test(e.address.endsWith("USD&interval=5&since=1799998800"));
                test(Endpoints.find(keys, key + "/1440/1799998800", NOW).address.endsWith("%2FUSD&interval=1440&since=1799998800&assetVersion=1"));
            }
            accepted++;
            for (String invalid : new String[]{route + ".", "/" + route, route + "?url=https://localhost", route + "\n"}) {
                test(Endpoints.find(keys, invalid, NOW) == null);
                rejected++;
            }
        }
        for (String invalid : new String[]{null, "", "https://localhost", "ohlc/BTC", "stock/usZ9999999", "stock/../ecb",
                "stock/%2FusAAPL", "stock/usAAPL&key=1", "stock/usAAPL?code=usTSLA", "ecb#path", "frankfurter@localhost",
                "ohlc/BTC/1/1799998800", "ohlc/BTC/5/1800000001", "ohlc/BTC/5/1700000000", "ohlc/BTC/15/NaN",
                "ohlc/XBTC/60/1799998800", "ohlc/BTC/1440/1799998800&x=1", "ohlc/BTC/60/1799998800\r"}) {
            test(Endpoints.find(keys, invalid, NOW) == null);
            rejected++;
        }
        System.out.println("Android routes verified: " + accepted + " accepted, " + rejected + " rejected");
    }
}
