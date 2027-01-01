package io.github.jorunoc.marketverse.preview;

import java.nio.file.Files;
import java.nio.charset.StandardCharsets;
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
        Endpoints.Directories gate = new Endpoints.Directories();
        String code = "counter/usZ9999999";
        test(Endpoints.find(keys, code, NOW, gate) == null);
        long older = gate.begin("US");
        long fresh = gate.begin("US");
        byte[] nasdaq = "Nasdaq Traded|Symbol|Security Name|Listing Exchange|Market Category|ETF|Round Lot Size|Test Issue|Financial Status|CQS Symbol|NASDAQ Symbol|NextShares\nY|Z9999999|Sample Common Stock|Q|Q|N|100|N|N||Z9999999|N\nY|DEMO-B|Sample Common Stock|Q|Q|N|100|N|N||DEMO-B|N\nY|DJI|Sample Common Stock|Q|Q|N|100|N|N||DJI|N\nY|TSTQ|Sample Common Stock|Q|Q|N|100|Y|N||TSTQ|N\nY|TETF|Sample Common Stock|Q|Q|Y|100|N|N||TETF|N\nY|USTZ|Sample Common Stock|X|Q|N|100|N|N||USTZ|N\nFile Creation Time: 1223202610:00|".getBytes(StandardCharsets.UTF_8);
        test(!gate.install("US", older, nasdaq, NOW));
        test(gate.install("US", fresh, nasdaq, NOW));
        test(gate.install("CN",gate.begin("CN"),"{\"stockList\":[{\"code\":\"920999\"}]}".getBytes(StandardCharsets.UTF_8),NOW));
        test(gate.install("HK",gate.begin("HK"),
            "symbol,name,summary,currency,sector,industry_group,industry,exchange,mic,market,country,state,city,zipcode,website,market_cap,isin,cusip,figi,composite_figi,shareclass_figi,cik,lei,delisted\r\n0111.HK,Sample,\"part \"\"one\"\"\r\n0234.HK,Sample,empty,HKD,,,,HKG,XHKG,,,,,,,,,,,,,,,False\nfooter\",HKD,,,,HKG,XHKG,,,,,,,,,,,,,,,False\r\n81234.HK,Sample,empty,HKD,,,,HKG,XHKG,,,,,,,,,,,,,,,False\r\n0222.HK,Sample,empty,USD,,,,HKG,XHKG,,,,,,,,,,,,,,,False\r\n0333.HK,Sample,empty,HKD,,,,HKG,XHKG,,,,,,,,,,,,,,,True\r\n0444.HK,Sample,empty,HKD,,,,HKG,XHKG,,,,,,,,,,,,,,,False\r\n0444.HK,Sample,empty,HKD,,,,HKG,XHKG,,,,,,,,,,,,,,,True\r\n0555.HK,Sample,description,HKD,,,,NYQ,XHKG,,,,,,,,,,,,,,,False".getBytes(StandardCharsets.UTF_8),NOW));
        for (String ticker : new String[]{"usZ9999999","usDEMO.B","bj920999","hk00111"}) {
            Endpoints v = Endpoints.find(keys,"counter/"+ticker,NOW+1799,gate);
            test(v != null && v.address.equals("https://api.ashareapi.com/v1/quote?code="+ticker));
            test(Endpoints.find(keys,"counter/"+ticker,NOW) == null);
        }
        for (String invalid : new String[]{"stock/usZ9999999","counter/usDJI","counter/usDEMO-B",
            "counter/usTSTQ","counter/usTETF","counter/usUSTZ","counter/hk00222","counter/hk00234","counter/hk00333","counter/hk00444","counter/hk00555","counter/usOTHER","counter/usZ9999999&key=1","counter/usZ9999999/usAAPL","counter/hk81234",
            "stocks/usZ9999999/usAAPL","counter/sh920999","counter/usZ9999999\n","catalog/XX"})
            test(Endpoints.find(keys,invalid,NOW,gate) == null);
        test(Endpoints.find(keys,code,NOW+1800,gate) == null);
        test(Endpoints.find(keys,"counter/hk00111",NOW-1,gate) == null);
        test(Endpoints.find(keys,"counter/hk00111",NOW,gate) == null);
        test(!gate.install("US", gate.begin("US"),new byte[]{(byte)255}, NOW));
        int accepted = 0;
        int rejected = 0;
        for (String key : keys) {
            boolean candles = key.startsWith("ohlc/");
            String route = candles ? key + "/5/1799998800" : key;
            Endpoints e = Endpoints.find(keys, route, NOW);
            test(e != null && e.address.startsWith("https://"));
            if (key.startsWith("catalog/")) {
                test(e.maxBytes <= 8388608 && e.market.equals(key.substring(8)));
            } else test(e.maxBytes <= 524288 && e.market == null);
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
        for (String group : new String[]{"usAAPL/usMSFT/usNVDA/usTSLA/usAMZN", "hk00700/hk09988", "sh600519/sz002594"}) {
            Endpoints e = Endpoints.find(keys, "stocks/" + group, NOW);
            test(e != null && e.address.equals("https://api.ashareapi.com/v1/quote?code=" + group.replace("/", "%2C")));
            accepted++;
        }
        for (String invalid : new String[]{"stocks/usAAPL",
                "stocks/usAAPL/usAAPL",
                "stocks/usAAPL/hk00700",
                "stocks/hk00700/sh600519",
                "stocks/usMSFT/usZ9999999",
                "stocks/usAAPL/usMSFT/",
                "stocks/usMSFT//usAAPL",
                "stocks/usAAPL/../ecb",
                "stocks/usAAPL,usMSFT/usTSLA",
                "stocks/usAAPL/usMSFT&x=usTSLA",
                "stocks/usAAPL/usMSFT/usNVDA/usTSLA/usAMZN/usMETA",
                "stocks/usAAPL/usMSFT%20",
                "stocks/usAAPL/usMSFT\n",
                null, "", "https://localhost", "ohlc/BTC", "stock/usZ9999999", "stock/../ecb",
                "stock/%2FusAAPL", "stock/usAAPL&key=1", "stock/usAAPL?code=usTSLA", "ecb#path", "frankfurter@localhost",
                "ohlc/BTC/1/1799998800", "ohlc/BTC/5/1800000001", "ohlc/BTC/5/1700000000", "ohlc/BTC/15/NaN",
                "ohlc/XBTC/60/1799998800", "ohlc/BTC/1440/1799998800&x=1", "ohlc/BTC/60/1799998800\r"}) {
            test(Endpoints.find(keys, invalid, NOW) == null);
            rejected++;
        }
        System.out.println("Android routes verified: " + accepted + " accepted, " + rejected + " rejected");
    }
}
