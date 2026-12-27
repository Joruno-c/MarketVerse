import Foundation

// Native host checks. This file is not in the Xcode project.
let lines = try String(contentsOfFile: CommandLine.arguments[1], encoding: .utf8)
let keys = Set(lines.split(separator: "\n").map { String($0) })
let tick: Int64 = 1_800_000_000
func route(_ key: String) -> Endpoint? {
    Endpoint.resolve(key, keys: keys, now: tick)
}
precondition(keys.count > 1500 && keys.contains("stock/usAAPL") &&
    keys.contains("stock/hk00700") && keys.contains("stock/sh600519") && keys.contains("ohlc/BTC"))
var accepted = 0
var denied = 0
for key in keys {
    let value = key.hasPrefix("ohlc/") ? key + "/5/1799998800" : key
    let item = route(value)!
    precondition(item.url.scheme == "https" && item.limit <= 524288)
    if key.hasPrefix("stock/") {
        let code = String(key.dropFirst(6))
        precondition(item.url.absoluteString == "https://api.ashareapi.com/v1/quote?code=" + code)
    }
    if key.hasPrefix("ohlc/") {
        precondition(item.url.absoluteString.hasSuffix("USD&interval=5&since=1799998800"))
        precondition(route(key + "/1440/1799998800")!.url.absoluteString.hasSuffix("%2FUSD&interval=1440&since=1799998800&assetVersion=1"))
    }
    accepted += 1
    for input in [value + ".", "/" + value, value + "?url=https://localhost", value + "\n"] {
        precondition(route(input) == nil)
        denied += 1
    }
}
for invalid in ["", "https://localhost", "ohlc/BTC", "stock/usZ9999999", "stock/../ecb",
                "stock/%2FusAAPL", "stock/usAAPL&key=1", "stock/usAAPL?code=usTSLA",
                "ecb#path", "frankfurter@localhost", "ohlc/BTC/1/1799998800",
                "ohlc/BTC/5/1800000001", "ohlc/BTC/5/1700000000", "ohlc/BTC/15/NaN",
                "ohlc/XBTC/60/1799998800", "ohlc/BTC/1440/1799998800&x=1", "ohlc/BTC/60/1799998800\r"] {
    precondition(route(invalid) == nil)
    denied += 1
}
print("Swift \(accepted) routes, \(denied) rejected")
