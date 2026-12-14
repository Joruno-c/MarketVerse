using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

internal sealed class Entry
{
    public readonly string Name, Hash;
    public readonly long Size;
    public Entry(string name, string hash, long size)
    {
        Name = name; Hash = hash; Size = size;
    }

    public static string Sum(Stream input)
    {
        using (SHA256 sha = SHA256.Create())
            return BitConverter.ToString(sha.ComputeHash(input)).Replace("-", "").ToLowerInvariant();
    }

    public static string Fingerprint(string path)
    {
        using (Stream source = File.OpenRead(path)) return Sum(source);
    }

    public bool Matches(string path)
    {
        return File.Exists(path) && new FileInfo(path).Length == Size && Fingerprint(path) == Hash;
    }
}

// No command-line switch can replace the user profile or change the product destination.
internal static class Home
{
    public const string Title = "MarketVerse " + Release.Version;
#if SANDBOX
    static readonly string Profile = Path.Combine(Release.TestRoot, "测试 用户");
    static readonly string Local = Path.Combine(Profile, "Local");
    static readonly string Menu = Path.Combine(Profile, "Programs", "MarketVerse");
    static readonly string Desktop = Path.Combine(Profile, "Desktop");
    static readonly string Record = Path.Combine(Profile, "registry.txt");
    public static readonly string Temp = Path.Combine(Profile, "Temp");
    const string LockName = @"Local\MarketVerse-Test-" + Release.Version;
#else
    static readonly string Local = Folder(Environment.SpecialFolder.LocalApplicationData);
    static readonly string Menu = Path.Combine(Folder(Environment.SpecialFolder.Programs), "MarketVerse");
    static readonly string Desktop = Folder(Environment.SpecialFolder.DesktopDirectory);
    const string SubKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\MarketVerse-" + Release.Version;
    public static readonly string Temp = Path.GetTempPath();
    const string LockName = @"Local\MarketVerse-" + Release.Version;
    static string Folder(Environment.SpecialFolder folder)
    {
        string path = Environment.GetFolderPath(folder, Environment.SpecialFolderOption.DoNotVerify);
        if (!Path.IsPathRooted(path)) throw new IOException("无法定位当前用户的程序目录。");
        return path;
    }
#endif
    public static readonly string Root = Path.Combine(Local, "Programs", "MarketVerse", Release.Version);
    public static readonly string Exe = Path.Combine(Root, "MarketVerse.exe");
    static readonly string Remove = "\"" + Exe + "\" --uninstall";
    public static readonly string[] Links = {
        Path.Combine(Menu, Title + ".lnk"), Path.Combine(Menu, Title + " 轻量版.lnk"),
        Path.Combine(Menu, Title + " 卸载.lnk"), Path.Combine(Desktop, Title + ".lnk")
    };

    public static Mutex Enter()
    {
        Mutex guard = new Mutex(false, LockName);
        try { if (guard.WaitOne(0)) return guard; }
        catch (AbandonedMutexException) { return guard; }
        guard.Dispose();
        throw new IOException("同一版本正在运行或维护中。请先关闭 MarketVerse 启动窗口。");
    }

    // Reject junctions at every level, including a replacement of an installed directory.
    public static void Check(string path)
    {
        if (path.Length >= 248 || !Path.IsPathRooted(path) || path.StartsWith(@"\\"))
            throw new IOException("仅支持完整、长度适中的本地路径。\n" + path);
        for (string p = Path.GetFullPath(path); p != null; p = Path.GetDirectoryName(p))
        {
            try
            {
                if ((File.GetAttributes(p) & FileAttributes.ReparsePoint) != 0)
                    throw new IOException("目录含重定向或链接，已停止操作。\n" + p);
            }
            catch (FileNotFoundException) { }
            catch (DirectoryNotFoundException) { }
        }
    }

    public static string PathOf(Entry file)
    {
        string path = Path.GetFullPath(Path.Combine(Root, file.Name.Replace('/', '\\')));
        if (!path.StartsWith(Root + "\\", StringComparison.OrdinalIgnoreCase)
            || file.Name.IndexOfAny(new char[]{ ':', '\\' }) >= 0)
            throw new IOException("文件路径无效。");
        Check(path);
        return path;
    }

    public static void Free(string path)
    {
        Check(path);
        if (Directory.Exists(path) || File.Exists(path))
            throw new IOException("为保留已有文件，请先卸载此版本或将重名文件移出后再安装。\n" + path);
    }

    public static void Empty(string path)
    {
        // Intentionally non-recursive. Any unknown content keeps this directory alive.
        try { Check(path); Directory.Delete(path, false); }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
    }

    public static void Tidy()
    {
        HashSet<string> dirs = new HashSet<string>();
        foreach (Entry file in Release.Files)
        {
            string d = Path.GetDirectoryName(file.Name);
            while (!String.IsNullOrEmpty(d))
            {
                dirs.Add(Path.Combine(Root, d)); d = Path.GetDirectoryName(d);
            }
        }
        List<string> ordered = new List<string>(dirs);
        ordered.Sort((a,b) => b.Length.CompareTo(a.Length));
        foreach (string d in ordered) Empty(d);
        Empty(Root);
        Empty(Path.GetDirectoryName(Root));
        Empty(Menu);
    }

#if SETUP
    public static void CheckRegistration(int links)
    {
        for (int i = 0; i < links; i++) Free(Links[i]);
#if SANDBOX
        Free(Record);
#else
        using (RegistryKey key = Registry.CurrentUser.OpenSubKey(SubKey))
            if (key != null) throw new IOException("已注册此版本，请从 Windows 已安装的应用中卸载后重试。");
#endif
    }

    public static void Register(int count, List<string> created)
    {
        string[] options = { "", "--light", "--uninstall", "" };
        List<string> fingerprints = new List<string>();
#if !SANDBOX
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
#endif
        for (int i = 0; i < count; i++)
        {
            string path = Links[i];
            Free(path);
            Directory.CreateDirectory(Path.GetDirectoryName(path));
#if SANDBOX
            File.WriteAllText(path, Exe + "\n" + options[i]);
#else
            dynamic link = shell.CreateShortcut(path);
            link.TargetPath = Exe;
            link.WorkingDirectory = Root;
            link.Arguments = options[i];
            link.Description = Path.GetFileNameWithoutExtension(path);
            link.IconLocation = Exe + ",0";
            link.Save();
#endif
            created.Add(path);
            fingerprints.Add(Entry.Fingerprint(path));
        }
        string hashes = String.Join(",", fingerprints);
#if SANDBOX
        File.WriteAllLines(Record, new string[]{Remove, hashes, Release.Desktop.Hash});
#else
        try
        {
            using (RegistryKey key = Registry.CurrentUser.CreateSubKey(SubKey))
            {
                key.SetValue("DisplayName", Title);
                key.SetValue("DisplayVersion", Release.Version);
                key.SetValue("Publisher", "MarketVerse");
                key.SetValue("InstallLocation", Root);
                key.SetValue("DisplayIcon", "\"" + Exe + "\",0");
                key.SetValue("UninstallString", Remove);
                key.SetValue("QuietUninstallString", Remove + " --quiet");
                key.SetValue("EstimatedSize", (int)(Release.Bytes / 1024));
                key.SetValue("NoModify", 1);
                key.SetValue("NoRepair", 1);
                key.SetValue("LinkHashes", hashes);
                key.SetValue("LauncherHash", Release.Desktop.Hash);
            }
        }
        catch
        {
            Registry.CurrentUser.DeleteSubKey(SubKey, false);
            throw;
        }
#endif
    }
#else
    public static string[] InstalledLinks()
    {
        string hashes = "", launcher = "";
#if SANDBOX
        Check(Record);
        string[] data = File.ReadAllLines(Record);
        if (data.Length == 3 && data[0] == Remove) { hashes = data[1]; launcher = data[2]; }
#else
        using (RegistryKey key = Registry.CurrentUser.OpenSubKey(SubKey))
        {
            if (key != null && (string)key.GetValue("UninstallString") == Remove
                && (string)key.GetValue("DisplayName") == Title)
            {
                hashes = key.GetValue("LinkHashes") as string ?? "";
                launcher = key.GetValue("LauncherHash") as string ?? "";
            }
        }
#endif
        string[] known = hashes.Split(',');
        if (launcher != Entry.Fingerprint(Exe) || known.Length < 3 || known.Length > Links.Length)
            throw new IOException("无法核对原始安装记录和启动文件，已停止卸载。请保留现有文件并核实来源。");
        for (int i = 0; i < known.Length; i++) Check(Links[i]);
        return known;
    }

    public static void Unregister(string[] known)
    {
        for (int i = 0; i < known.Length; i++)
        {
            string link = Links[i];
            Check(link);
            if (File.Exists(link) && Entry.Fingerprint(link) == known[i]) File.Delete(link);
        }
#if SANDBOX
        File.Delete(Record);
#else
        Registry.CurrentUser.DeleteSubKey(SubKey, false);
#endif
    }
#endif
}

internal class Window : Form
{
    protected static readonly Color Ink = Color.FromArgb(19, 36, 53);
    public readonly Panel Surface = new Panel { Dock = DockStyle.Fill };
    protected readonly Label Detail;
    protected readonly Button Action, Back;
    readonly float dpi;
    protected int Px(int value) { return (int)Math.Round(dpi * value); }
    protected Rectangle BoundsAt(int x, int y, int width, int height)
    {
        return new Rectangle(Px(x), Px(y), Px(x + width) - Px(x), Px(y + height) - Px(y));
    }
    public Window(string title, string caption)
    {
        Text = Home.Title + " · " + title;
        // Native WinForms points already track system DPI. Scale the layout once,
        // including the controls created after the installer finishes.
        AutoScaleMode = AutoScaleMode.None;
        using (Graphics g = Graphics.FromHwnd(IntPtr.Zero)) dpi = g.DpiX / 96f;
        Font = new Font("Microsoft YaHei UI", 10f);
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        FormBorderStyle = FormBorderStyle.FixedSingle;
        ClientSize = new Size(Px(552), Px(348));
        StartPosition = FormStartPosition.CenterScreen;
        MaximizeBox = false;
        BackColor = Color.FromArgb(246, 249, 252);
        ForeColor = Ink;
        Controls.Add(Surface);
        Label brand = TextLine("MarketVerse", 0, 0, 292, 96);
        brand.Font = new Font("Segoe UI", 23, FontStyle.Bold);
        brand.ForeColor = Color.White;
        brand.BackColor = Ink;
        brand.Padding = new Padding(Px(22), 0, 0, 0);
        Label version = TextLine("WINDOWS  /  " + Release.Version, 292, 0, 260, 96);
        version.Padding = new Padding(0, 0, Px(24), 0);
        version.TextAlign = ContentAlignment.MiddleRight;
        version.BackColor = Ink;
        version.ForeColor = Color.FromArgb(115, 225, 205);
        Detail = TextLine(caption, 24, 109, 504, 88);
        Action = MakeButton(title, 365, true);
        Back = MakeButton("取消", 201, false);
        AcceptButton = Action;
    }

    protected Label TextLine(string content, int x, int y, int width, int height)
    {
        Label label = new Label { Text = content, TextAlign = ContentAlignment.MiddleLeft,
            UseMnemonic = false, Bounds = BoundsAt(x, y, width, height) };
        Surface.Controls.Add(label);
        return label;
    }

    protected Button MakeButton(string caption, int x, bool primary)
    {
        Button button = new Button { Text = caption, FlatStyle = FlatStyle.Flat,
            BackColor = primary ? Color.FromArgb(0, 108, 100) : Color.White,
            ForeColor = primary ? Color.White : Ink, Bounds = BoundsAt(x, 282, 155, 42),
            Cursor = Cursors.Hand };
        button.FlatAppearance.BorderColor = primary ? button.BackColor : Color.LightGray;
        Surface.Controls.Add(button);
        return button;
    }

    public static int Fail(Exception error, bool quiet)
    {
        if (quiet) Console.Error.WriteLine(error.GetBaseException().Message);
        else MessageBox.Show(error.GetBaseException().Message, Home.Title,
            MessageBoxButtons.OK, MessageBoxIcon.Error);
        return 1;
    }
}
