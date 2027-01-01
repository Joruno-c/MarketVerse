import Foundation

/// Accept a catalogue key, never a URL or a host from JavaScript.
struct Endpoint {
    let url: URL
    let limit: Int
    let mime: String
    let market: String?

    private init?(_ value: String, limit: Int, mime: String = "application/json", market: String? = nil) {
        guard let address = URL(string: value), address.scheme == "https" else { return nil }
        self.market = market
        self.url = address
        self.limit = limit
        self.mime = mime
    }

    private static let stockPattern = #"^stock/(us[A-Z][A-Z0-9]{0,8}(?:\.[A-Z])?|hk[0-9]{5}|(?:sh|sz|bj)[0-9]{6})$"#

    static func resolve(_ route: String, keys: Set<String>, now: Int64, directories: Directories? = nil) -> Endpoint? {
        guard route.utf8.count <= 76,
              route.utf8.allSatisfy({ (48...57).contains($0) || (65...90).contains($0) ||
                  (97...122).contains($0) || $0 == 46 || $0 == 47 }) else { return nil }
        if route.hasPrefix("counter/") {
            let code = String(route.dropFirst(8))
            let market = code.hasPrefix("us") ? "US" : code.hasPrefix("hk") ? "HK" : "CN"
            guard keys.contains("catalog/" + market),
                  ("stock/" + code).range(of: stockPattern, options: .regularExpression) != nil,
                  directories?.permits(market, code, now) == true else { return nil }
            return Endpoint("https://api.ashareapi.com/v1/quote?code=" + code, limit: 65536)
        }
        if keys.contains(route) {
            if route == "catalog/US" {
                return Endpoint("https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqtraded.txt",
                                limit: 6291456, mime: "text/plain", market: "US")
            }
            if route == "catalog/HK" {
                return Endpoint("https://api.github.com/repos/JerBouma/FinanceDatabase/contents/database/equities/HKG.csv?ref=main",
                                limit: 8388608, mime: "text/plain", market: "HK")
            }
            if route == "catalog/CN" {
                return Endpoint("https://www.cninfo.com.cn/new/data/szse_stock.json",
                                limit: 5242880, mime: "application/json", market: "CN")
            }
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

// Only the WebKit main queue commits records. Parsing runs off the main
// thread. A late transfer cannot displace a newer directory.
final class Directories {
    private var entries: [String: (at: Int64, keys: Set<String>)] = [:]
    private var pending: [String: Int] = [:]
    private var serial = 0

    func begin(_ market: String) -> Int {
        serial += 1
        pending[market] = serial
        return serial
    }

    func install(_ market: String, _ generation: Int, _ keys: Set<String>, _ now: Int64) -> Bool {
        guard pending[market] == generation, !keys.isEmpty else { return false }
        entries[market] = (now,keys)
        pending.removeValue(forKey: market)
        return true
    }

    func permits(_ market: String, _ ticker: String, _ now: Int64) -> Bool {
        guard let snapshot = entries[market], now >= snapshot.at, now - snapshot.at < 1800 else {
            entries.removeValue(forKey: market)
            return false
        }
        return snapshot.keys.contains(ticker)
    }

    // Only keep bounded identity fields. Newlines and commas inside a quoted
    // description never grant access to a second counter.
    private static func hongKong(_ data: Data) -> Set<String> {
        let bytes = [UInt8](data)
        var width = 0, size = 0, i = 0
        var row = [String](), field = [UInt8]()
        var quoted = false, ended = false
        var seen = Set<String>(), allowed = Set<String>()
        while i <= bytes.count {
            let c = i == bytes.count ? UInt8(10) : bytes[i]
            i += 1
            size += 1
            if size > 300000 || row.count >= 65 { return [] }
            if c == 34 {
                if quoted, i < bytes.count, bytes[i] == 34 {
                    if field.count < 20 { field.append(c) }
                    i += 1
                } else if quoted {
                    quoted = false
                    ended = true
                } else if field.isEmpty && !ended {
                    quoted = true
                } else { return [] }
            } else if !quoted && (c == 44 || c == 10 || c == 13) {
                row.append(String(decoding: field, as: UTF8.self))
                field.removeAll(keepingCapacity: true)
                ended = false
                if c == 44 { continue }
                size = 0
                if width == 0 {
                    width = row.count
                    guard width == 22 || width == 24, row[0] == "symbol", row[3] == "currency",
                          row[7] == "exchange", row[8] == "mic", row[width-1] == "delisted" else { return [] }
                } else if row[0].hasSuffix(".HK") {
                    let value = String(row[0].dropLast(3))
                    if (value.utf8.count == 4 || value.utf8.count == 5),
                       value.utf8.allSatisfy({ $0 >= 48 && $0 <= 57 }) {
                        let number = value.utf8.count == 4 ? "0" + value : value
                        let code = "hk" + number
                        if !seen.insert(code).inserted {
                            allowed.remove(code)
                        } else if row.count == width, !number.hasPrefix("8"), number != "00000",
                                  row[3] == "HKD", row[7] == "HKG", row[8] == "XHKG", row[width-1] == "False" {
                            allowed.insert(code)
                        }
                        if seen.count > 20000 { return [] }
                    }
                }
                row.removeAll(keepingCapacity: true)
            } else {
                if ended { return [] }
                if field.count < 20 { field.append(c) }
            }
        }
        return quoted ? [] : allowed
    }

    static func codes(_ market: String, _ data: Data) -> Set<String> {
        guard data.count <= 8388608, let text = String(data: data, encoding: .utf8) else { return [] }
        let expression: String
        switch market {
        case "US":
            guard text.hasPrefix("Nasdaq Traded|Symbol|Security Name|"),
                  text.contains("File Creation Time:") else { return [] }
            expression = #"(?m)^Y\|([A-Z][A-Z0-9]{0,8}(?:[.\-][A-Z])?)\|[^|\r\n]+\|[QNAPZVFM]\|[^|\r\n]*\|N\|[^|\r\n]*\|N\|"#
        case "HK":
            guard text.hasPrefix("symbol,name,summary,currency,") else { return [] }
            return hongKong(data)
        case "CN":
            guard text.contains("\"stockList\"") else { return [] }
            expression = #""code"\s*:\s*"((?:60|68|30|00|92)[0-9]{4})""#
        default: return []
        }
        guard let pattern = try? NSRegularExpression(pattern: expression) else { return [] }
        let source = text as NSString
        var allowed = Set<String>()
        pattern.enumerateMatches(in: text, range: NSRange(location: 0, length: source.length)) {
            match, _, stop in
            guard let match else { return }
            let value = source.substring(with: match.range(at: 1))
            switch market {
            case "US":
                if ["INX","DJI","IXIC"].contains(value) { return }
                allowed.insert("us" + value.replacingOccurrences(of: "-", with: "."))
            default:
                let venue = value.hasPrefix("6") ? "sh" : value.hasPrefix("9") ? "bj" : "sz"
                allowed.insert(venue + value)
            }
            if allowed.count > 40000 { stop.pointee = true }
        }
        return allowed.count <= 40000 ? allowed : []
    }
}
