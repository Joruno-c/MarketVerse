import UIKit
import WebKit

@main
final class CityApp: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "City", sessionRole: session.role)
        config.delegateClass = CityScene.self
        return config
    }
}

final class CityScene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let screen = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: screen)
        window.rootViewController = CityView()
        window.makeKeyAndVisible()
        self.window = window
    }
}

private final class FileHandler: NSObject, WKScriptMessageHandler {
    weak var owner: CityView?

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, Resources.isHome(message.frameInfo.request.url),
              message.name == "citySave", let text = message.body as? String else { return }
        owner?.export(text)
    }
}

private final class CityView: UIViewController, WKNavigationDelegate, WKUIDelegate, UIDocumentPickerDelegate {
    private let resources = Resources()
    private var web: WKWebView!
    private var exporting: URL?
    private var recoveredAt = Date.distantPast
    private var opened = false
    private var staging: URL {
        FileManager.default.temporaryDirectory.appendingPathComponent("MarketVerseExports", isDirectory: true)
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        #if MARKETVERSE_SIM_CHECK && targetEnvironment(simulator)
        checkpoint("view")
        #endif
        let tint = UIColor(red: 0.032, green: 0.062, blue: 0.118, alpha: 1)
        view.backgroundColor = tint
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(resources, forURLScheme: Resources.scheme)
        config.websiteDataStore = .default()
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        let handler = FileHandler()
        handler.owner = self
        config.userContentController.add(handler, name: "citySave")
        let city = WKWebView(frame: .zero, configuration: config)
        web = city
        city.navigationDelegate = self
        city.uiDelegate = self
        city.isOpaque = false
        city.backgroundColor = tint
        city.underPageBackgroundColor = tint
        city.scrollView.backgroundColor = tint
        city.scrollView.contentInsetAdjustmentBehavior = .never
        city.allowsBackForwardNavigationGestures = false
        city.allowsLinkPreview = false
        city.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(city)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            city.topAnchor.constraint(equalTo: safe.topAnchor),
            city.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            city.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            city.bottomAnchor.constraint(lessThanOrEqualTo: safe.bottomAnchor),
            city.bottomAnchor.constraint(lessThanOrEqualTo: view.keyboardLayoutGuide.topAnchor)
        ])
        let bottom = city.bottomAnchor.constraint(equalTo: safe.bottomAnchor)
        bottom.priority = .defaultHigh
        bottom.isActive = true
        if let old = try? FileManager.default.contentsOfDirectory(at: staging, includingPropertiesForKeys: nil) {
            for item in old where item.lastPathComponent.hasPrefix("MarketVerse-") {
                try? FileManager.default.removeItem(at: item)
            }
        }
    }

    // The constrained WebView is created at .zero. Only navigate after it
    // belongs to a window and has a usable viewport. Presenting a document
    // picker, rotating or opening the keyboard must never restart the city.
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        openIfReady()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        openIfReady()
    }

    private func openIfReady() {
        guard !opened, let city = web, city.window != nil,
              city.bounds.width.isFinite, city.bounds.height.isFinite,
              city.bounds.width > 0, city.bounds.height > 0 else { return }
        opened = true
        start()
    }

    private func start() {
        #if MARKETVERSE_SIM_CHECK && targetEnvironment(simulator)
        checkpoint("navigation")
        #endif
        web.load(URLRequest(url: Resources.home))
    }

    private func show(_ text: String, retry: Bool = false) {
        guard presentedViewController == nil else { return }
        let prompt = UIAlertController(title: "MarketVerse", message: text, preferredStyle: .alert)
        if retry {
            prompt.addAction(UIAlertAction(title: "重新打开", style: .default) { [weak self] _ in self?.start() })
        } else {
            prompt.addAction(UIAlertAction(title: "知道了", style: .default))
        }
        present(prompt, animated: true)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.targetFrame?.isMainFrame == true && Resources.isHome(action.request.url) {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
            if action.navigationType == .linkActivated { show("手机预览仅在应用内浏览，外部链接未打开。") }
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { show("城市资源暂时无法载入。", retry: true) }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { show("城市页面启动中断。", retry: true) }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if Date().timeIntervalSince(recoveredAt) < 30 {
            show("请关闭其他应用后重试。已保存的城市不会被删除。", retry: true)
        } else {
            recoveredAt = Date()
            start()
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        guard frame.isMainFrame, presentedViewController == nil else { completionHandler(); return }
        let prompt = UIAlertController(title: "MarketVerse", message: message, preferredStyle: .alert)
        prompt.addAction(UIAlertAction(title: "知道了", style: .default) { _ in completionHandler() })
        present(prompt, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard frame.isMainFrame, presentedViewController == nil else { completionHandler(false); return }
        let prompt = UIAlertController(title: "MarketVerse", message: message, preferredStyle: .alert)
        prompt.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(false) })
        prompt.addAction(UIAlertAction(title: "确认", style: .default) { _ in completionHandler(true) })
        present(prompt, animated: true)
    }

    func export(_ text: String) {
        guard presentedViewController == nil, exporting == nil, text.utf8.count <= 16777226,
              let colon = text.firstIndex(of: ":"),
              let data = Data(base64Encoded: String(text[text.index(after: colon)...])),
              !data.isEmpty, data.count <= 12 * 1024 * 1024 else { show("文件为空或超过导出上限。"); return }
        let suffix: String
        switch text[..<colon] {
        case "png" where data.starts(with: [137, 80, 78, 71, 13, 10, 26, 10]):
            suffix = ".png"
        case "csv" where !data.contains(0):
            suffix = ".csv"
        case "json":
            guard data.count <= 8 * 1024 * 1024,
                  let value = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
                  value["version"] is NSNumber, value["portfolio"] is [String: Any]
                else { show("城市备份格式不符合要求。"); return }
            suffix = ".marketverse.json"
        default:
            show("不支持保存此文件。")
            return
        }
        let file = staging.appendingPathComponent("MarketVerse-" + UUID().uuidString + suffix)
        do {
            try FileManager.default.createDirectory(at: staging, withIntermediateDirectories: true)
            try data.write(to: file, options: [.atomic, .completeFileProtection])
            exporting = file
            let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
            picker.delegate = self
            present(picker, animated: true)
        } catch {
            show("未能生成文件，请检查剩余空间。")
        }
    }

    private func clearExport() {
        if let file = exporting { try? FileManager.default.removeItem(at: file) }
        exporting = nil
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { clearExport() }
    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { clearExport() }

    #if MARKETVERSE_SIM_CHECK && targetEnvironment(simulator)
    private func checkpoint(_ step: String) {
        let args = ProcessInfo.processInfo.arguments
        guard args.contains("--city-check") else { return }
        let cache = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        let filename = args.contains("--updated") ? "after.step" : "first.step"
        try? step.write(to: cache.appendingPathComponent(filename), atomically: true, encoding: .utf8)
    }

    // Compiled only in the disposable simulator harness. No script from a
    // URL, command-line argument or document can ever be evaluated.
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        let args = ProcessInfo.processInfo.arguments
        guard args.contains("--city-check") else { return }
        checkpoint("loaded")
        let file = Bundle.main.bundleURL.appendingPathComponent("City/device-check.js")
        guard let check = try? String(contentsOf: file, encoding: .utf8) else { return }
        webView.evaluateJavaScript(check + "\n;void 0;") { [weak self] _, error in
            if error != nil { self?.record("{\"ok\":false,\"phase\":\"evaluate\"}") }
            else {
                self?.checkpoint("evaluating")
                self?.waitForCheck(260)
            }
        }
    }

    private func waitForCheck(_ left: Int) {
        let query = "window.__cityResult || null"
        web.evaluateJavaScript(query) { [weak self] result, _ in
            if let report = result as? String { self?.record(report); return }
            if left <= 0 { self?.record("{\"ok\":false,\"phase\":\"timeout\"}"); return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { self?.waitForCheck(left-1) }
        }
    }

    private func record(_ report: String) {
        let cache = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        let filename = ProcessInfo.processInfo.arguments.contains("--updated") ? "after.json" : "first.json"
        try? report.write(to: cache.appendingPathComponent(filename), atomically: true, encoding: .utf8)
    }
    #endif
}
