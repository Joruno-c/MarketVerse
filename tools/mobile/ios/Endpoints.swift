import Foundation

/// Accept a catalogue key, never a URL or a host from JavaScript.
struct Endpoint {
    let url: URL
    let limit: Int
    let mime: String

    private init?(_ value: String, limit: Int, mime: String = "application/json") {
        guard let address = URL(string: value), address.scheme == "https" else { return nil }
        self.url = address
        self.limit = limit
        self.mime = mime
    }

    private static let stockPattern = #"^stock/(us[A-Z][A-Z0-9]{0,8}(?:\.[A-Z])?|hk[0-9]{5}|(?:sh|sz|bj)[0-9]{6})$"#

    static func resolve(_ route: String, keys: Set<String>, now: Int64) -> Endpoint? {
        guard route.utf8.count <= 76,
              route.utf8.allSatisfy({ (48...57).contains($0) || (65...90).contains($0) ||
                  (97...122).contains($0) || $0 == 46 || $0 == 47 }) else { return nil }
        if keys.contains(route) {
            if route == "ecb" {
                return Endpoint("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml",
                                limit: 16384, mime: "application/xml")
            }
            if route == "frankfurter" {
                return Endpoint("https://api.frankfurter.dev/v2/providers/ecb/rates?base=EUR&quotes=USD,HKD,CNY",
                                limit: 16384)
            }
            if route.range(of: stockPattern,
                           options: .regularExpression) != nil {
                return Endpoint("https://api.ashareapi.com/v1/quote?code=" + route.dropFirst(6), limit: 65536)
            }
        }
        let parts = route.components(separatedBy: "/")
        if parts.first == "stocks" {
            let codes = parts.dropFirst()
            guard (2...5).contains(codes.count), Set(codes).count == codes.count,
                  codes.allSatisfy({ code in
                      let name = "stock/" + code
                      return keys.contains(name) && name.range(of: stockPattern, options: .regularExpression) != nil
                  }) else { return nil }
            let markets = Set(codes.map { $0.hasPrefix("us") ? "US" : $0.hasPrefix("hk") ? "HK" : "CN" })
            guard markets.count == 1 else { return nil }
            return Endpoint("https://api.ashareapi.com/v1/quote?code=" + codes.joined(separator: "%2C"),
                            limit: 65536)
        }
        guard parts.count == 4, parts[0] == "ohlc", keys.contains("ohlc/" + parts[1]),
              parts[1].range(of: "^[A-Z0-9]{1,14}$", options: .regularExpression) != nil,
              ["5", "15", "60", "240", "1440"].contains(parts[2]),
              parts[3].count == 10, let since = Int64(parts[3]),
              since <= now, since >= now - 366 * 86400 else { return nil }
        let day = parts[2] == "1440"
        let pair = parts[1] + (day ? "%2FUSD" : "USD")
        let query = "pair=" + pair + "&interval=" + parts[2] + "&since=" + parts[3] + (day ? "&assetVersion=1" : "")
        return Endpoint("https://api.kraken.com/0/public/OHLC?" + query, limit: 524288)
    }
}
