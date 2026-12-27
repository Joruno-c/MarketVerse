import Foundation
import WebKit

/// Nothing is listening on a network socket. The custom scheme serves a
/// closed set of packaged files and a short list of public read-only routes.
final class Resources: NSObject, WKURLSchemeHandler {
    static let scheme = "marketverse"
    static let home = URL(string: "marketverse://app/")!
    let folder: URL
    let files: Set<String>
    let routes: Set<String>
    private var active = [ObjectIdentifier: FeedTransfer]()

    override init() {
        let root = Bundle.main.bundleURL.appendingPathComponent("City", isDirectory: true)
        func list(_ name: String) -> Set<String> {
            guard let contents = try? String(contentsOf: root.appendingPathComponent(name), encoding: .utf8)
                else { return [] }
            return Set(contents.split(separator: "\n").map { String($0) })
        }
        folder = root.appendingPathComponent("web", isDirectory: true)
        files = list("assets.txt")
        routes = list("routes.txt")
        super.init()
    }

    static func path(_ url: URL) -> String? {
        guard let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
              parts.scheme == scheme, parts.percentEncodedHost == "app",
              parts.user == nil, parts.password == nil, parts.port == nil, parts.query == nil,
              parts.percentEncodedPath.hasPrefix("/"), !parts.percentEncodedPath.contains("%"),
              !parts.percentEncodedPath.contains("..") else { return nil }
        return String(parts.percentEncodedPath.dropFirst())
    }

    static func isHome(_ url: URL?) -> Bool {
        guard let url = url, let name = path(url) else { return false }
        return name.isEmpty || name == "index.html"
    }

    private func reply(_ item: WKURLSchemeTask, _ status: Int, _ type: String = "application/json",
                       _ data: Data = Data(), retry: String? = nil) {
        var headers = [
            "Content-Type": type,
            "Content-Length": String(data.count),
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Expose-Headers": "Retry-After",
            "Referrer-Policy": "no-referrer"
        ]
        if let retry, retry.utf8.count <= 48,
           retry.range(of: #"^(?:[0-9]{1,10}|[A-Za-z]{3}, [0-9]{2} [A-Za-z]{3} [0-9]{4} [0-9:]{8} GMT)\z"#,
                       options: .regularExpression) != nil {
            headers["Retry-After"] = retry
        }
        guard let url = item.request.url,
              let response = HTTPURLResponse(url: url, statusCode: status,
                                             httpVersion: "HTTP/1.1", headerFields: headers)
              else { item.didFailWithError(URLError(.badURL)); return }
        item.didReceive(response)
        if !data.isEmpty { item.didReceive(data) }
        item.didFinish()
    }

    func webView(_ webView: WKWebView, start item: WKURLSchemeTask) {
        guard item.request.httpMethod == "GET", let url = item.request.url, var name = Self.path(url)
              else { reply(item, 403); return }
        if name.isEmpty { name = "index.html" }
        if name.hasPrefix("__feed/") {
            guard let endpoint = Endpoint.resolve(String(name.dropFirst(7)), keys: routes,
                                                  now: Int64(Date().timeIntervalSince1970))
                else { reply(item, 403); return }
            guard active.count < 4 else { reply(item, 429); return }
            let key = ObjectIdentifier(item as AnyObject)
            let transfer = FeedTransfer(endpoint) { [weak self] code, bytes, retry in
                guard let self, self.active.removeValue(forKey: key) != nil else { return }
                self.reply(item, code, endpoint.mime, bytes, retry: retry)
            }
            active[key] = transfer
            transfer.start()
            return
        }
        let types = ["js": "text/javascript", "css": "text/css", "html": "text/html; charset=utf-8",
                     "webp": "image/webp", "woff2": "font/woff2", "svg": "image/svg+xml", "txt": "text/plain; charset=utf-8"]
        guard files.contains(name), let mime = types[url.pathExtension.isEmpty ? "html" : url.pathExtension],
              let data = try? Data(contentsOf: folder.appendingPathComponent(name), options: .mappedIfSafe)
              else { reply(item, 404); return }
        reply(item, 200, mime, data)
    }

    func webView(_ webView: WKWebView, stop item: WKURLSchemeTask) {
        active.removeValue(forKey: ObjectIdentifier(item as AnyObject))?.stop()
    }
}

// The delegate and cancellation callbacks run on the main queue. Do not retain
// the scheme task after WebKit stops it. Check the bound before accumulating data.
private final class FeedTransfer: NSObject, URLSessionDataDelegate, @unchecked Sendable {
    private let endpoint: Endpoint
    private var session: URLSession?
    private var buffer = Data()
    private var retry: String?
    private var done: ((Int, Data, String?) -> Void)?

    init(_ value: Endpoint, done: @escaping (Int, Data, String?) -> Void) {
        endpoint = value
        self.done = done
        super.init()
    }

    func start() {
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.httpCookieStorage = nil
        config.urlCredentialStorage = nil
        config.urlCache = nil
        config.requestCachePolicy = .reloadIgnoringLocalCacheData
        config.timeoutIntervalForRequest = 8
        config.timeoutIntervalForResource = 13
        config.waitsForConnectivity = false
        let session = URLSession(configuration: config, delegate: self, delegateQueue: .main)
        self.session = session
        var request = URLRequest(url: endpoint.url)
        request.setValue("identity", forHTTPHeaderField: "Accept-Encoding")
        request.setValue(endpoint.mime, forHTTPHeaderField: "Accept")
        request.setValue("MarketVerse-iOS/2", forHTTPHeaderField: "User-Agent")
        session.dataTask(with: request).resume()
    }

    func stop() {
        done = nil
        session?.invalidateAndCancel()
        session = nil
    }

    private func finish(_ status: Int) {
        let callback = done
        stop()
        callback?(status, status == 200 ? buffer : Data(), retry)
    }

    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }

    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive response: URLResponse,
                    completionHandler: @escaping (URLSession.ResponseDisposition) -> Void) {
        let http = response as? HTTPURLResponse
        retry = http?.value(forHTTPHeaderField: "Retry-After")
        guard http?.statusCode == 200, response.expectedContentLength <= Int64(endpoint.limit) else {
            completionHandler(.cancel)
            finish(http?.statusCode == 429 ? 429 : 503)
            return
        }
        completionHandler(.allow)
    }

    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
        guard done != nil else { return }
        guard data.count <= endpoint.limit - buffer.count else { finish(502); return }
        buffer.append(data)
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if done != nil { finish(error == nil ? 200 : 503) }
    }
}
