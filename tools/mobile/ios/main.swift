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
let gate = Directories()
func counter(_ code: String, _ now: Int64) -> Endpoint? {
    Endpoint.resolve(code, keys: keys, now: now, directories: gate)
}
let index = "counter/usZ9999999"
precondition(counter(index, tick) == nil)
let first = gate.begin("US")
let last = gate.begin("US")
let nasdaq = "Nasdaq Traded|Symbol|Security Name|Listing Exchange|Market Category|ETF|Round Lot Size|Test Issue|Financial Status|CQS Symbol|NASDAQ Symbol|NextShares\nY|Z9999999|Sample Common Stock|Q|Q|N|100|N|N||Z9999999|N\nY|DEMO-B|Sample Common Stock|Q|Q|N|100|N|N||DEMO-B|N\nY|DJI|Sample Common Stock|Q|Q|N|100|N|N||DJI|N\nY|TSTQ|Sample Common Stock|Q|Q|N|100|Y|N||TSTQ|N\nY|TETF|Sample Common Stock|Q|Q|Y|100|N|N||TETF|N\nY|USTZ|Sample Common Stock|X|Q|N|100|N|N||USTZ|N\nFile Creation Time: 1223202610:00|"
let us = Directories.codes("US",Data(nasdaq.utf8))
precondition(!gate.install("US", first, us, tick))
precondition(gate.install("US", last, us, tick))
let mainland = #"{"stockList":[{"code":"920999"}]}"#
let hk = "symbol,name,summary,currency,sector,industry_group,industry,exchange,mic,market,country,state,city,zipcode,website,market_cap,isin,cusip,figi,composite_figi,shareclass_figi,cik,lei,delisted\r\n0111.HK,Sample,\"part \"\"one\"\"\r\n0234.HK,Sample,empty,HKD,,,,HKG,XHKG,,,,,,,,,,,,,,,False\nfooter\",HKD,,,,HKG,XHKG,,,,,,,,,,,,,,,False\r\n81234.HK,Sample,empty,HKD,,,,HKG,XHKG,,,,,,,,,,,,,,,False\r\n0222.HK,Sample,empty,USD,,,,HKG,XHKG,,,,,,,,,,,,,,,False\r\n0333.HK,Sample,empty,HKD,,,,HKG,XHKG,,,,,,,,,,,,,,,True\r\n0444.HK,Sample,empty,HKD,,,,HKG,XHKG,,,,,,,,,,,,,,,False\r\n0444.HK,Sample,empty,HKD,,,,HKG,XHKG,,,,,,,,,,,,,,,True\r\n0555.HK,Sample,description,HKD,,,,NYQ,XHKG,,,,,,,,,,,,,,,False"
for (market, contents) in [("CN",mainland),("HK",hk)] {
    let authorization = gate.begin(market)
    precondition(gate.install(market,authorization,Directories.codes(market,Data(contents.utf8)),tick))
}
for allowed in ["usZ9999999","usDEMO.B","hk00111","bj920999"] {
    let url = counter("counter/"+allowed,tick+1799)?.url.absoluteString
    precondition(url == "https://api.ashareapi.com/v1/quote?code="+allowed)
    precondition(route("counter/"+allowed) == nil)
}
for other in ["stock/usZ9999999","counter/usDJI","counter/usDEMO-B","counter/usTSTQ","counter/usTETF","counter/usUSTZ","counter/hk00222","counter/hk00234","counter/hk00333","counter/hk00444","counter/hk00555","counter/usOTHER",
              "counter/usZ9999999&key=1","counter/usZ9999999/usAAPL","counter/hk81234",
              "stocks/usZ9999999/usAAPL","counter/sh920999","counter/usZ9999999\n","catalog/XX"] {
    precondition(counter(other,tick) == nil)
}
precondition(counter(index,tick+1800) == nil)
precondition(counter("counter/hk00111",tick-1) == nil)
precondition(counter("counter/hk00111",tick) == nil)
precondition(Directories.codes("US",Data([255])).isEmpty)
var accepted = 0
var denied = 0
for key in keys {
    let value = key.hasPrefix("ohlc/") ? key + "/5/1799998800" : key
    let item = route(value)!
    precondition(item.url.scheme == "https")
    if key.hasPrefix("catalog/") {
        precondition(item.limit <= 8388608 && item.market == String(key.dropFirst(8)))
    } else {
        precondition(item.limit <= 524288 && item.market == nil)
    }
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
for group in ["usAAPL/usMSFT/usNVDA/usTSLA/usAMZN", "hk00700/hk09988", "sh600519/sz002594"] {
    let url = route("stocks/" + group)?.url.absoluteString
    precondition(url == "https://api.ashareapi.com/v1/quote?code=" + group.replacingOccurrences(of: "/", with: "%2C"))
    accepted += 1
}
for invalid in ["stocks/usAAPL",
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
                "", "https://localhost", "ohlc/BTC", "stock/usZ9999999", "stock/../ecb",
                "stock/%2FusAAPL", "stock/usAAPL&key=1", "stock/usAAPL?code=usTSLA",
                "ecb#path", "frankfurter@localhost", "ohlc/BTC/1/1799998800",
                "ohlc/BTC/5/1800000001", "ohlc/BTC/5/1700000000", "ohlc/BTC/15/NaN",
                "ohlc/XBTC/60/1799998800", "ohlc/BTC/1440/1799998800&x=1", "ohlc/BTC/60/1799998800\r"] {
    precondition(route(invalid) == nil)
    denied += 1
}
print("Swift \(accepted) routes, \(denied) rejected")
