using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;

internal static class Setup
{
    [STAThread]
    static int Main(string[] args)
    {
        bool quiet = Array.IndexOf(args, "--quiet") >= 0;
        bool check = Array.IndexOf(args, "--verify") >= 0;
        bool desktop = Array.IndexOf(args, "--desktop") >= 0;
        try
        {
#if SANDBOX
            if (args.Length == 2 && args[0] == "--preview" && quiet)
            {
                Application.EnableVisualStyles();
                using (Installer test = new Installer(false))
                {
                    Panel surface = test.Surface;
                    surface.Font = test.Font;
                    surface.BackColor = test.BackColor;
                    surface.ForeColor = test.ForeColor;
                    surface.Parent = null;
                    using (surface)
                    using (Bitmap image = new Bitmap(surface.Width, surface.Height))
                    {
                        surface.CreateControl();
                        surface.DrawToBitmap(image, surface.ClientRectangle);
                        image.Save(Path.Combine(Release.TestRoot, "setup.png"));
                    }
                }
                return 0;
            }
#endif
            foreach (string arg in args)
                if (arg != "--quiet" && arg != "--desktop" && arg != "--verify")
                    throw new ArgumentException("支持 --quiet、--verify 和 --desktop。");
            if (check || quiet)
            {
                Transfer(check, desktop, delegate(int n) {});
                if (!quiet) MessageBox.Show("安装包完整，全部文件已通过 SHA-256 核验。", Home.Title);
                return 0;
            }
            Application.EnableVisualStyles();
            Application.Run(new Installer(desktop));
            return 0;
        }
        catch (Exception error) { return Window.Fail(error, quiet); }
    }

    // The source name is never passed to a filesystem API. Only the compiled allow-list
    // provides paths, byte counts and the independent per-file digest.
    static void ReadFile(Stream source, Entry file, List<string> created)
    {
        string hash;
        if (created == null) hash = Entry.Sum(source);
        else
        {
            string path = Home.PathOf(file);
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            using (FileStream target = new FileStream(path, FileMode.CreateNew, FileAccess.Write))
            {
                created.Add(path);
                source.CopyTo(target);
            }
            hash = Entry.Fingerprint(path);
        }
        if (hash != file.Hash) throw new InvalidDataException("文件核验失败。\n" + file.Name);
    }

    static void ReadPackage(Stream payload, List<string> created, Action<int> progress)
    {
        Dictionary<string, Entry> pending = new Dictionary<string, Entry>(StringComparer.Ordinal);
        foreach (Entry file in Release.Files) pending.Add("MarketVerse/" + file.Name, file);
        long done = 0;
        using (ZipArchive archive = new ZipArchive(payload, ZipArchiveMode.Read, true, Encoding.UTF8))
        {
            foreach (ZipArchiveEntry item in archive.Entries)
            {
                Entry file;
                if (!pending.TryGetValue(item.FullName, out file) || item.Length != file.Size
                    || ((item.ExternalAttributes >> 16) & 0xf000) == 0xa000
                    || (item.ExternalAttributes & (int)FileAttributes.ReparsePoint) != 0)
                    throw new InvalidDataException("安装包的文件清单或路径不正确。");
                pending.Remove(item.FullName);
                using (Stream source = item.Open()) ReadFile(source, file, created);
                done += file.Size;
                progress(8 + (int)(done * 87 / Release.Bytes));
            }
        }
        if (pending.Count != 0) throw new InvalidDataException("安装包缺少必要文件。");
        using (Stream desktop = Assembly.GetExecutingAssembly().GetManifestResourceStream("desktop"))
            ReadFile(desktop, Release.Desktop, created);
    }

    public static void Transfer(bool check, bool desktop, Action<int> progress)
    {
        using (Stream payload = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload"))
        {
            if (payload == null || Entry.Sum(payload) != Release.Digest)
                throw new InvalidDataException("安装包不完整，已停止操作。请重新获取并核对安装文件。");
            payload.Position = 0;
            progress(8);
            if (check)
            {
                ReadPackage(payload, null, progress);
                return;
            }
            using (Mutex gate = Home.Enter())
            {
                try
                {
                    // A previous uninstall may have preserved settings or user files.
                    // Never enable them implicitly in a new installation.
                    Home.Free(Home.Root);
                    Home.Free(Home.Exe);
                    int links = desktop ? 4 : 3;
                    Home.CheckRegistration(links);
                    foreach (Entry file in Release.Files) Home.Free(Home.PathOf(file));
                    List<string> created = new List<string>();
                    try
                    {
                        ReadPackage(payload, created, progress);
                        Home.Register(links, created);
                    }
                    catch
                    {
                        // Only CreateNew output and shortcuts just made by this run can roll back.
                        foreach (string path in created)
                        {
                            try { Home.Check(path); File.Delete(path); }
                            catch (IOException) { }
                            catch (UnauthorizedAccessException) { }
                        }
                        Home.Tidy();
                        throw;
                    }
                }
                finally { gate.ReleaseMutex(); }
            }
        }
    }
}

internal sealed class Installer : Window
{
    readonly CheckBox shortcut;
    readonly ProgressBar progress;
    readonly Label destination;
    bool busy;
    public Installer(bool desktop) : base("安装",
        "为当前用户安装金融城市、轻量模式和离线运行时。\n" +
        "开始菜单会添加标准、轻量和卸载入口。无需管理员权限。\n" +
        "磁盘占用约 " + ((Release.Bytes + 1048575) / 1048576) + " MB，安装时无需联网。")
    {
        destination = TextLine(Home.Root, 24, 192, 504, 40);
        destination.AutoEllipsis = true;
        shortcut = new CheckBox { Text = "创建桌面快捷方式", AutoSize = true,
            Location = new Point(Px(24), Px(237)), Checked = desktop };
        progress = new ProgressBar { Minimum = 0, Maximum = 100, Visible = false,
            Bounds = BoundsAt(24, 237, 504, 12) };
        Surface.Controls.Add(shortcut); Surface.Controls.Add(progress);
        Back.Click += delegate { Close(); };
        Action.Click += Begin;
        FormClosing += delegate(object sender, FormClosingEventArgs e) { e.Cancel = busy; };
    }

    void Begin(object sender, EventArgs args)
    {
        busy = true;
        bool desktop = shortcut.Checked;
        Back.Enabled = Action.Enabled = shortcut.Visible = false;
        progress.Visible = true;
        Detail.Text = "正在检查安装包并核验每个文件…";
        Thread worker = new Thread(new ThreadStart(delegate
        {
            try
            {
                Setup.Transfer(false, desktop, n => BeginInvoke(new Action(() => progress.Value = n)));
                BeginInvoke(new Action(() => Finish(null)));
            }
            catch (Exception error) { BeginInvoke(new Action(() => Finish(error))); }
        }));
        worker.SetApartmentState(ApartmentState.STA);
        worker.Start();
    }

    void Finish(Exception error)
    {
        busy = false;
        progress.Visible = false;
        Back.Enabled = Action.Enabled = true;
        if (error != null)
        {
            Fail(error, false);
            Detail.Text = "安装未完成。解决问题后可以重试。";
            shortcut.Visible = true;
            return;
        }
        Detail.Text = "安装完成。\n城市将通过默认浏览器打开，使用本机地址 127.0.0.1:5173。\n如需降低显卡负担，请选择轻量模式。";
        Action.Click -= Begin;
        Action.Text = "打开城市";
        Action.Click += delegate { Launch(""); };
        Button light = MakeButton("轻量模式", 24, false);
        light.Click += delegate { Launch("--light"); };
        Back.Text = "完成";
    }

    void Launch(string args)
    {
        try
        {
            Process.Start(new ProcessStartInfo(Home.Exe, args) { UseShellExecute = false, WorkingDirectory = Home.Root });
            Close();
        }
        catch (Exception error) { Fail(error, false); }
    }
}
