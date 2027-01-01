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

    func sceneDidBecomeActive(_ scene: UIScene) {
        (window?.rootViewController as? CityView)?.resumeOpening()
    }

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let screen = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: screen)
        window.rootViewController = CityView()
        window.makeKeyAndVisible()
        self.window = window
    }
}

// Finishing the URL load does not mean that the canvas has a frame.
// Each navigation gets its own latch. Messages from the old document
// cannot release a retry before WebKit commits the new main document.
private struct CityArrival {
    private var committed = false
    private var loaded = false
    private var visible = false
    var ready: Bool { loaded && visible }
    mutating func commit() { committed = true }
    mutating func finish() { loaded = true }
    mutating func display(_ state: String) {
        guard committed, state == "city-drawn" || state == "city-help" else { return }
        visible = true
    }

    #if MARKETVERSE_SIM_CHECK && targetEnvironment(simulator)
    static func verify() -> Bool {
        var first = Self()
        first.display("city-drawn")
        first.commit()
        first.finish()
        first.display("city-loaded")
        guard !first.ready else { return false }
        first.display("city-drawn")
        guard first.ready else { return false }
        var next = Self()
        next.commit()
        next.display("city-help")
        guard !next.ready else { return false }
        next.finish()
        return next.ready
    }
    #endif
}

private final class CityBridge: NSObject, WKScriptMessageHandler {
    weak var owner: CityView?

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, Resources.isHome(message.frameInfo.request.url),
              let text = message.body as? String else { return }
        switch message.name {
        case "citySave": owner?.export(text)
        case "cityDisplay": owner?.displayed(text)
        default: return
        }
    }
}

// This view is native. The bundled page has its own recovery UI, but it
// cannot show anything before WebKit loads the local document. Nothing in
// this view reads page content or submits a network request.
private final class CityOpening: UIView {
    private let title = UILabel()
    private let status = UILabel()
    private let retry = UIButton(type: .system)
    private let spinner = UIActivityIndicatorView(style: .medium)
    private var slow: DispatchWorkItem?
    private var generation = 0
    var reopen: (() -> Void)?

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = UIColor(red: 0.032, green: 0.062, blue: 0.118, alpha: 1)
        isHidden = true
        accessibilityViewIsModal = true
        title.text = "MarketVerse"
        title.textColor = .white
        title.font = UIFont.preferredFont(forTextStyle: .title2)
        title.accessibilityTraits = .header
        status.font = UIFont.preferredFont(forTextStyle: .body)
        status.textColor = UIColor(red: 0.79, green: 0.87, blue: 0.96, alpha: 1)
        for label in [title, status] {
            label.numberOfLines = 0
            label.textAlignment = .center
            label.adjustsFontForContentSizeCategory = true
        }
        let accent = UIColor(red: 0.57, green: 0.87, blue: 1, alpha: 1)
        spinner.color = accent
        spinner.isAccessibilityElement = false
        retry.setTitle("重新打开", for: .normal)
        retry.setTitleColor(accent, for: .normal)
        retry.titleLabel?.font = .preferredFont(forTextStyle: .headline)
        retry.titleLabel?.adjustsFontForContentSizeCategory = true
        retry.addTarget(self, action: #selector(tryAgain), for: .touchUpInside)
        let scroll = UIScrollView()
        scroll.translatesAutoresizingMaskIntoConstraints = false
        scroll.contentInsetAdjustmentBehavior = .never
        addSubview(scroll)
        let content = UIView()
        content.translatesAutoresizingMaskIntoConstraints = false
        scroll.addSubview(content)
        let stack = UIStackView(arrangedSubviews: [title, spinner, status, retry])
        stack.translatesAutoresizingMaskIntoConstraints = false
        stack.axis = .vertical
        stack.alignment = .center
        stack.spacing = 12
        content.addSubview(stack)
        let frame = scroll.frameLayoutGuide
        let guide = scroll.contentLayoutGuide
        let fit = content.heightAnchor.constraint(equalTo: frame.heightAnchor)
        fit.priority = .defaultLow
        let buttonHeight = retry.heightAnchor.constraint(greaterThanOrEqualToConstant: 44)
        buttonHeight.priority = .defaultHigh
        NSLayoutConstraint.activate([
            scroll.leadingAnchor.constraint(equalTo: leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: trailingAnchor),
            scroll.topAnchor.constraint(equalTo: topAnchor),
            scroll.bottomAnchor.constraint(equalTo: bottomAnchor),
            content.topAnchor.constraint(equalTo: guide.topAnchor),
            content.leadingAnchor.constraint(equalTo: guide.leadingAnchor),
            content.trailingAnchor.constraint(equalTo: guide.trailingAnchor),
            content.bottomAnchor.constraint(equalTo: guide.bottomAnchor),
            content.widthAnchor.constraint(equalTo: frame.widthAnchor),
            content.heightAnchor.constraint(greaterThanOrEqualTo: frame.heightAnchor),
            fit, buttonHeight,
            stack.leadingAnchor.constraint(equalTo: content.leadingAnchor, constant: 22),
            stack.trailingAnchor.constraint(equalTo: content.trailingAnchor, constant: -22),
            stack.centerYAnchor.constraint(equalTo: content.centerYAnchor),
            stack.topAnchor.constraint(greaterThanOrEqualTo: content.topAnchor, constant: 12)
        ])
    }

    required init?(coder: NSCoder) { return nil }

    func begin() {
        generation += 1
        slow?.cancel()
        let ticket = generation
        retry.isHidden = true
        status.text = "正在打开本机的金融城市…"
        isHidden = false
        if !UIAccessibility.isReduceMotionEnabled { spinner.startAnimating() }
        let work = DispatchWorkItem { [weak self] in
            self?.waited(ticket)
        }
        slow = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 15, execute: work)
    }

    private func waited(_ ticket: Int) {
        guard ticket == generation, !isHidden else { return }
        message("启动时间较长。可以继续等待，也可以重新打开。已保存的城市会保留。")
    }

    #if MARKETVERSE_SIM_CHECK && targetEnvironment(simulator)
    // The fake stall is confined to a detached view in the simulator.
    static func verify() -> Bool {
        let guide = CityOpening(frame: CGRect(x: 0, y: 0, width: 320, height: 280))
        var attempts = 0
        guide.reopen = { attempts += 1 }
        guide.begin()
        let previous = guide.generation
        guard !guide.isHidden && guide.retry.isHidden else { return false }
        guide.waited(previous)
        guide.retry.sendActions(for: .touchUpInside)
        guard attempts == 1 && !guide.retry.isHidden else { return false }
        guide.begin()
        guide.waited(previous)
        guard guide.retry.isHidden else { return false }
        guide.finish()
        guide.retry.sendActions(for: .touchUpInside)
        return guide.isHidden && guide.slow == nil && attempts == 1
    }
    #endif

    func message(_ text: String) {
        generation += 1
        slow?.cancel()
        slow = nil
        spinner.stopAnimating()
        status.text = text
        retry.isHidden = false
        isHidden = false
        UIAccessibility.post(notification: .layoutChanged, argument: status)
    }

    func finish() {
        generation += 1
        slow?.cancel()
        slow = nil
        spinner.stopAnimating()
        isHidden = true
    }

    @objc private func tryAgain() {
        if !isHidden && !retry.isHidden { reopen?() }
    }
}

private final class CityView: UIViewController, WKNavigationDelegate, WKUIDelegate, UIDocumentPickerDelegate {
    private let resources = Resources()
    private var web: WKWebView!
    private var exporting: URL?
    private var recoveredAt = Date.distantPast
    private var opened = false
    private let opening = CityOpening(frame: .zero)
    private var homeNavigation: WKNavigation?
    private var arrival = CityArrival()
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
        let handler = CityBridge()
        handler.owner = self
        config.userContentController.add(handler, name: "citySave")
        config.userContentController.add(handler, name: "cityDisplay")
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
        opening.translatesAutoresizingMaskIntoConstraints = false
        opening.reopen = { [weak self] in self?.start() }
        view.addSubview(opening)
        NSLayoutConstraint.activate([
            opening.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            opening.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            opening.topAnchor.constraint(equalTo: safe.topAnchor),
            opening.bottomAnchor.constraint(equalTo: safe.bottomAnchor)
        ])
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

    // A suspended scene may receive its first usable viewport only when
    // becoming active. Never revisit a loaded city or a pending operation.
    func resumeOpening() {
        guard isViewLoaded, !opened else { return }
        view.layoutIfNeeded()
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
        arrival = CityArrival()
        opening.begin()
        homeNavigation = web.load(URLRequest(url: Resources.home))
        if homeNavigation == nil {
            opening.message("没有打开本机的城市资源。请重试。")
        }
    }

    private func failed(_ navigation: WKNavigation?, error: Error, message: String) {
        if let current = homeNavigation {
            guard current === navigation else { return }
            homeNavigation = nil
            opening.message(message)
        } else if (error as NSError).code != NSURLErrorCancelled {
            show(message, retry: true)
        }
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        guard let current = homeNavigation, current === navigation else { return }
        arrival.commit()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let current = homeNavigation, current === navigation else { return }
        arrival.finish()
        revealIfReady()
    }

    func displayed(_ state: String) {
        guard homeNavigation != nil else { return }
        arrival.display(state)
        revealIfReady()
    }

    private func revealIfReady() {
        guard arrival.ready, homeNavigation != nil else { return }
        homeNavigation = nil
        opening.finish()
        #if MARKETVERSE_SIM_CHECK && targetEnvironment(simulator)
        runOfflineChecks(in: web)
        #endif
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
        failed(navigation, error: error, message: "城市资源暂时无法载入。请重试。")
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        failed(navigation, error: error, message: "城市页面启动中断。请重试。")
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if Date().timeIntervalSince(recoveredAt) < 30 {
            homeNavigation = nil
            opening.message("请关闭其他应用后重试。已保存的城市不会被删除。")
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
    private func runOfflineChecks(in webView: WKWebView) {
        let args = ProcessInfo.processInfo.arguments
        guard args.contains("--city-check") else { return }
        guard opening.isHidden, homeNavigation == nil, CityOpening.verify(), CityArrival.verify() else {
            record("{\"ok\":false,\"phase\":\"opening\"}")
            return
        }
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
