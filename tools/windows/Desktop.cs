using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading;
using System.Windows.Forms;

internal static class Desktop
{
    [STAThread]
    static int Main(string[] args)
    {
        bool quiet = Array.IndexOf(args, "--quiet") >= 0;
        try
        {
            string mode = "";
            foreach (string arg in args)
            {
                if (arg == "--quiet") continue;
                if (mode.Length != 0) throw new ArgumentException("一次只能选择一种模式。");
                mode = arg;
            }
            if (mode == "--finish") return Finish(quiet);
            if (!String.Equals(Application.ExecutablePath, Home.Exe, StringComparison.OrdinalIgnoreCase))
                throw new IOException("请从安装目录或开始菜单启动 MarketVerse。");
            Home.Check(Home.Exe);
            using (Mutex gate = Home.Enter())
            {
                try
                {
                    if (mode == "--uninstall") return Uninstall(quiet);
                    if (mode == "--verify")
                    {
                        foreach (Entry file in Release.Files)
                            if (!file.Matches(Home.PathOf(file))) throw new IOException("文件已修改或丢失。\n" + file.Name);
                        if (!quiet) MessageBox.Show("程序文件完整。", Home.Title);
                        return 0;
                    }
#if SANDBOX
                    if (mode != "--probe" && mode != "--probe-light") return 2;
#else
                    if (quiet || (mode != "" && mode != "--light"))
                        throw new ArgumentException("支持 --light、--verify 和 --uninstall。");
#endif
                    foreach (Entry file in Release.Files)
                        if ((file.Name == "runtime/node.exe" || file.Name == "tools/launcher.mjs"
                            || file.Name == "dist/MarketVerse.mjs") && !file.Matches(Home.PathOf(file)))
                            throw new IOException("启动文件已修改或丢失，请核实来源后重新安装。\n" + file.Name);
#if SANDBOX
                    return Session.Probe(mode == "--probe-light");
#else
                    Application.EnableVisualStyles();
                    Application.Run(new ConsoleWindow(mode == "--light"));
                    return 0;
#endif
                }
                finally { gate.ReleaseMutex(); }
            }
        }
        catch (Exception error) { return Window.Fail(error, quiet); }
    }

    static int Uninstall(bool quiet)
    {
        if (!quiet && MessageBox.Show("卸载 " + Home.Title + " 和本版本的快捷方式？\n\n"
            + "将保留浏览器中的账本、个人设置、修改过的文件和自己添加的文件。",
            Home.Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2)
            != DialogResult.Yes) return 0;

        // Validate every path before removing anything. The remove list is compiled,
        // independent of any editable metadata in the program directory.
        string[] owned = Home.InstalledLinks();
        List<Entry> clean = new List<Entry>();
        foreach (Entry file in Release.Files)
        {
            string path = Home.PathOf(file);
            if (file.Matches(path)) clean.Add(file);
        }
        string helper = Path.Combine(Home.Temp, "MarketVerse-" + Guid.NewGuid().ToString("N") + ".exe");
        Home.Free(helper);
        Directory.CreateDirectory(Home.Temp);
        File.Copy(Home.Exe, helper, false);
        if (Entry.Fingerprint(helper) != Entry.Fingerprint(Home.Exe))
            throw new IOException("卸载工具核验失败。");
        foreach (Entry file in clean)
        {
            string path = Home.PathOf(file);
            if (file.Matches(path)) File.Delete(path);
        }
        Home.Unregister(owned);
        Process.Start(new ProcessStartInfo(helper, quiet ? "--finish --quiet" : "--finish")
            { UseShellExecute = false, WorkingDirectory = Home.Temp });
        return 0;
    }

    // Windows locks the running executable. A private temporary copy waits only for
    // that exact image to unlock. It cannot accept a target name or remove user data.
    static int Finish(bool quiet)
    {
        string self = Application.ExecutablePath;
        if (!String.Equals(Path.GetDirectoryName(self), Path.GetFullPath(Home.Temp).TrimEnd('\\'),
            StringComparison.OrdinalIgnoreCase) || !Path.GetFileName(self).StartsWith("MarketVerse-")) return 1;
        string hash = Entry.Fingerprint(self);
        for (int i = 0; i < 100; i++)
        {
            try
            {
                Home.Check(Home.Exe);
                if (!File.Exists(Home.Exe) || Entry.Fingerprint(Home.Exe) != hash) return 1;
                File.Delete(Home.Exe);
                Home.Tidy();
                if (!quiet) MessageBox.Show("已移除原始程序文件和快捷方式。\n浏览器账本及您修改或添加的文件仍然保留。",
                    Home.Title, MessageBoxButtons.OK, MessageBoxIcon.Information);
                return 0;
            }
            catch (UnauthorizedAccessException) { }
            catch (IOException) { }
            Thread.Sleep(120);
        }
        throw new IOException("程序仍被占用，请确认窗口已关闭后再移除安装目录下的 MarketVerse.exe。");
    }
}

internal static class Session
{
    public const string Address = "http://127.0.0.1:5173/";
    public const string Light = Address + "?renderer=cpu";
    public static ProcessStartInfo Create(bool cpu)
    {
        ProcessStartInfo info = new ProcessStartInfo(Path.Combine(Home.Root, "runtime", "node.exe"),
            "tools\\launcher.mjs --no-open" + (cpu ? " --light" : ""))
        {
            WorkingDirectory = Home.Root, UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardOutput = true, RedirectStandardError = true,
            StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8
        };
        info.EnvironmentVariables.Remove("NODE_OPTIONS");
        info.EnvironmentVariables.Remove("NODE_PATH");
        return info;
    }

    public static void Stop(Process child)
    {
        if (child.HasExited) return;
        try { child.Kill(); }
        catch (InvalidOperationException) { return; }
        if (!child.WaitForExit(4000)) throw new IOException("服务尚未停止，请稍后再次退出。");
    }

#if SANDBOX
    // Use the shipped runtime and launchAddress() with no HTTP listener, browser or user data.
    public static int Probe(bool cpu)
    {
        ProcessStartInfo info = Create(cpu);
        string args = info.Arguments.Substring(info.Arguments.IndexOf(' ') + 1);
        info.Arguments = "--input-type=module -e \"import {launchAddress} from './tools/launcher.mjs';"
            + " console.log(launchAddress(process.argv)); setTimeout(()=>{},10000)\" -- " + args;
        using (Process child = Process.Start(info))
        {
            try { return child.StandardOutput.ReadLine() == (cpu ? Light : Address) ? 0 : 1; }
            finally { Stop(child); }
        }
    }
#endif
}

#if !SANDBOX
internal sealed class ConsoleWindow : Window
{
    readonly bool cpu;
    readonly Button light;
    readonly Process service = new Process();
    bool active, ready;
    string message;

    public ConsoleWindow(bool cpuMode) : base("打开城市", "正在检查本机服务…")
    {
        cpu = cpuMode;
        TextLine("使用相同的浏览器和个人资料可继续查看原账本。\n请在完成操作后退出，届时此窗口启动的服务将停止。", 24, 198, 504, 65);
        Back.Text = "停止并退出";
        Back.Click += delegate { Close(); };
        Action.Click += delegate { Open(Session.Address); };
        light = MakeButton("轻量模式", 24, false);
        light.Click += delegate { Open(Session.Light); };
        Action.Enabled = light.Enabled = false;
        Shown += StartServer;
        FormClosing += StopServer;
    }

    void Open(string address)
    {
        if (address != Session.Address && address != Session.Light) return;
        try
        {
            // Match the portable launcher. Never inherit provider tokens into the URL handler.
            ProcessStartInfo info = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "rundll32.exe"),
                "url.dll,FileProtocolHandler " + address) {
                WorkingDirectory = Environment.SystemDirectory, UseShellExecute = false, CreateNoWindow = true
            };
            info.EnvironmentVariables.Clear();
            foreach (string name in new string[] { "Path", "SystemRoot", "WINDIR", "COMSPEC", "TEMP", "TMP",
                "HOMEPATH", "HOMEDRIVE", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "ProgramFiles" })
            {
                string value = Environment.GetEnvironmentVariable(name);
                if (value != null) info.EnvironmentVariables[name] = value;
            }
            using (Process handler = Process.Start(info)) { }
        }
        catch { Detail.Text = "默认浏览器未能打开，请手动访问\n" + address; }
    }

    void StartServer(object sender, EventArgs e)
    {
        service.StartInfo = Session.Create(cpu);
        service.SynchronizingObject = this;
        service.OutputDataReceived += delegate(object process, DataReceivedEventArgs line)
        {
            if (!active || ready || line.Data != (cpu ? Session.Light : Session.Address)) return;
            ready = true;
            Action.Enabled = light.Enabled = true;
            Detail.Text = "城市已就绪  ·  " + (cpu ? "轻量模式" : "标准模式") + "\n" + line.Data;
            Open(line.Data);
        };
        service.ErrorDataReceived += delegate(object process, DataReceivedEventArgs line)
        {
            if (message == null) message = line.Data;
        };
        service.EnableRaisingEvents = true;
        service.Exited += delegate
        {
            if (!active) return;
            Back.Text = "退出";
            if (service.ExitCode == 0)
                Detail.Text = "已连接到同版本的本机服务。\n此窗口退出时，原服务会继续运行。";
            else
            {
                Action.Enabled = light.Enabled = false;
                Detail.Text = message ?? "服务已停止。请检查端口 5173 是否被其他程序占用。";
            }
        };
        try
        {
            service.Start(); active = true;
            service.BeginOutputReadLine();
            service.BeginErrorReadLine();
        }
        catch (Exception error) { Fail(error, false); Close(); }
    }

    void StopServer(object sender, FormClosingEventArgs args)
    {
        try
        {
            if (active) Session.Stop(service);
            active = false;
            service.Dispose();
        }
        catch (InvalidOperationException) { }
        catch (Exception error) { args.Cancel = true; Fail(error, false); }
    }
}
#endif
