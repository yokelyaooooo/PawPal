using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Microsoft.Win32;

// This window is a front end to the embedded electron-builder installer.
// Only NSIS installs files, registers the uninstaller and creates shortcuts.
internal sealed class Setup {
    readonly Window view;
    readonly string installer, registryKey, initial;
    readonly bool zh = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "zh";
    readonly TextBox folder;
    readonly TextBlock hint;
    readonly RadioButton all;
    readonly Button primary, cancel, close;
    readonly Border bar;
    readonly DispatcherTimer timer = new DispatcherTimer();
    bool installing, complete;
    string destination;
    int result = 1;

    string T(string cn, string en) { return zh ? cn : en; }
    T Control<T>(string name) { return (T)view.FindName(name); }
    static Stream Asset(string file) { return Assembly.GetExecutingAssembly().GetManifestResourceStream(file); }
    internal Setup(string[] args) {
        installer = args[0];
        registryKey = @"Software\" + args[1];
        initial = Environment.GetEnvironmentVariable("PAWPAL_INSTALL_FOLDER");
        using (var xaml = Asset("Setup.xaml")) view = (Window)XamlReader.Load(xaml);
        var image = new BitmapImage();
        using (var png = Asset("meadow.png")) {
            image.BeginInit();
            image.CacheOption = BitmapCacheOption.OnLoad;
            image.StreamSource = png;
            image.EndInit();
            image.Freeze();
        }
        Control<Border>("Card").Background = new ImageBrush(image);
        view.Title = T("安装 PawPal", "Install PawPal");
        Control<TextBlock>("Tagline").Text = T("把小伙伴带到你的桌面", "A little friend for your desktop");
        Control<TextBlock>("TitleText").Text = T("安装位置", "Install location");
        Control<TextBlock>("Version").Text = "PawPal  " + args[2] + "    ·    Windows x64";
        var current = Control<RadioButton>("Current");
        current.Content = T("仅自己", "Just me");
        all = Control<RadioButton>("All");
        all.Content = T("所有用户", "All users");
        all.IsChecked = args[3] == "all" || (args[3] != "user" && Previous(false) == null && Previous(true) != null);
        current.IsChecked = all.IsChecked != true;
        folder = Control<TextBox>("Folder");
        hint = Control<TextBlock>("Hint");
        bar = Control<Border>("Bar");
        primary = Control<Button>("Primary");
        cancel = Control<Button>("Cancel");
        close = Control<Button>("Close");
        var browse = Control<Button>("Browse");
        browse.Content = T("浏览…", "Browse…");
        browse.Click += Browse;
        primary.Content = T("立即安装", "Install");
        primary.Click += Install;
        cancel.Content = T("取消", "Cancel");
        close.Click += (s,e) => view.Close();
        cancel.Click += (s,e) => view.Close();
        view.Closing += (s,e) => e.Cancel = installing;
        view.PreviewKeyDown += (s,e) => { if (e.Key == Key.Escape) view.Close(); };
        Control<Border>("DragArea").MouseLeftButtonDown += (s,e) => view.DragMove();
        folder.TextChanged += (s,e) => Preview();
        current.Checked += (s,e) => SelectDefault();
        all.Checked += (s,e) => SelectDefault();
        timer.Interval = TimeSpan.FromMilliseconds(35);
        timer.Tick += (s,e) => bar.Width += Math.Max(0, (bar.Parent as Border).ActualWidth*.92 - bar.Width)*.009;
        SelectDefault();
        if (!String.IsNullOrEmpty(initial)) {
            try { folder.Text = Normalize(initial); } catch { folder.Text = initial; }
        }
        var area = SystemParameters.WorkArea;
        var scale = Math.Min(1, Math.Min(area.Width / view.Width, area.Height / view.Height));
        if (scale < 1) {
            var body = (FrameworkElement)view.Content;
            body.Width = view.Width; body.Height = view.Height;
            view.Content = null;
            view.Content = new Viewbox { Child = body };
            view.Width *= scale; view.Height *= scale;
        }
    }
    string Previous(bool machine) {
        using (var key = (machine ? Registry.LocalMachine : Registry.CurrentUser).OpenSubKey(registryKey)) {
            return key == null ? null : key.GetValue("InstallLocation") as string;
        }
    }
    void SelectDefault() {
        bool machine = all.IsChecked == true;
        var parent = machine ? Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles)
            : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs");
        folder.Text = Previous(machine) ?? Path.Combine(parent, "PawPal");
    }
    internal static string Normalize(string input) {
        var raw = input.Trim().Replace('/', '\\');
        if (raw.Length < 3 || !Char.IsLetter(raw[0]) || raw[1] != ':' || raw[2] != '\\' ||
            raw.Substring(3).IndexOfAny(Path.GetInvalidFileNameChars().Where(c=>c!='\\').ToArray()) >= 0 ||
            raw.Contains("'") || raw.Split('\\').Any(s=>s.EndsWith(".") || s.EndsWith(" "))) throw new ArgumentException();
        var full = Path.GetFullPath(raw).TrimEnd('\\');
        if (!String.Equals(Path.GetFileName(full), "PawPal", StringComparison.OrdinalIgnoreCase)) full += @"\PawPal";
        if (full.Length > 200) throw new PathTooLongException();
        return full;
    }
    void ShowHint(string text, bool error) {
        hint.Foreground = new SolidColorBrush(error ? Color.FromRgb(155,47,45) : Color.FromRgb(52,83,108));
        hint.Text = text; hint.ToolTip = text;
    }
    void Preview() {
        try {
            destination = Normalize(folder.Text);
            ShowHint(T("实际安装路径  ", "Install to  ") + destination, false);
            primary.IsEnabled = true;
        } catch {
            destination = null;
            primary.IsEnabled = false;
            ShowHint(T(@"请选择有效的本地文件夹，例如 D:\Apps", @"Choose a valid local folder, such as D:\Apps"), true);
        }
    }
    void Browse(object sender, RoutedEventArgs e) {
        using (var picker = new System.Windows.Forms.FolderBrowserDialog()) {
            picker.Description = T("选择 PawPal 的安装位置", "Choose an installation folder");
            picker.SelectedPath = destination ?? "";
            if (picker.ShowDialog() == System.Windows.Forms.DialogResult.OK) {
                try { folder.Text = Normalize(picker.SelectedPath); } catch { folder.Text = picker.SelectedPath; }
            }
        }
    }
    void ShowProgress(string title, string message) {
        Control<Grid>("Options").Visibility = Visibility.Collapsed;
        Control<StackPanel>("Status").Visibility = Visibility.Visible;
        Control<TextBlock>("StatusTitle").Text = title;
        Control<TextBlock>("StatusDetail").Text = message;
        primary.IsEnabled = close.IsEnabled = cancel.IsEnabled = !installing;
    }
    async void Install(object sender, RoutedEventArgs e) {
        if (installing) return;
        var app = Path.Combine(destination, "PawPal.exe");
        if (complete) {
            try { Process.Start(app); view.Close(); }
            catch { ShowProgress(T("打开失败", "Could not open PawPal"), destination); }
            return;
        }
        try {
            bool machine = all.IsChecked == true;
            var prev = Previous(machine);
            var drive = new DriveInfo(Path.GetPathRoot(destination));
            if (!drive.IsReady || drive.AvailableFreeSpace < 480L*1024*1024) {
                ShowHint(T("请检查磁盘，至少需要 480 MB 可用空间。", "Check that the disk has at least 480 MB available."), true);
                return;
            }
            if (Directory.Exists(destination) && Directory.EnumerateFileSystemEntries(destination).Any() &&
                !(String.Equals(destination, prev, StringComparison.OrdinalIgnoreCase) && File.Exists(app))) {
                ShowHint(T("这个文件夹已有其他文件，请选择空文件夹。", "This folder contains other files. Choose an empty folder."), true);
                return;
            }
            foreach (var process in Process.GetProcessesByName("PawPal")) {
                using (process) {
                    try {
                        if (!String.Equals(process.MainModule.FileName,app,StringComparison.OrdinalIgnoreCase) &&
                            (prev == null || !String.Equals(Path.GetDirectoryName(process.MainModule.FileName),prev,StringComparison.OrdinalIgnoreCase))) continue;
                    } catch (InvalidOperationException) { continue; }
                    ShowHint(T("请从系统托盘退出 PawPal 后重试。", "Quit PawPal from the system tray, then try again."),true);
                    return;
                }
            }
            folder.Text = destination;
            installing = true;
            primary.Content = T("正在安装…", "Installing…");
            ShowProgress(T("正在安放小伙伴", "Installing PawPal"),destination);
            bar.Width = 4;
            timer.Start();
            var launch = new ProcessStartInfo(installer) {
                UseShellExecute = true,
                Arguments = "/S " + (machine ? "/allusers" : "/currentuser") + " /D=" + destination,
                Verb = machine ? "runas" : "open"
            };
            int exit = await Task.Run(() => {
                using (var child = Process.Start(launch)) { child.WaitForExit(); return child.ExitCode; }
            });
            if (exit != 0 || !File.Exists(app) || !File.Exists(Path.Combine(destination,"Uninstall PawPal.exe"))) throw new IOException();
            timer.Stop();
            bar.Width = (bar.Parent as Border).ActualWidth;
            complete = true; installing = false; result = 0;
            ShowProgress(T("小伙伴已就位", "PawPal is ready"), destination);
            primary.Content = T("打开 PawPal", "Open PawPal");
            cancel.Content = T("完成", "Done");
            primary.Focus();
        } catch (Exception ex) {
            installing = false;
            timer.Stop();
            Control<StackPanel>("Status").Visibility = Visibility.Collapsed;
            Control<Grid>("Options").Visibility = Visibility.Visible;
            primary.Content = T("重试", "Try again");
            primary.IsEnabled = close.IsEnabled = cancel.IsEnabled = true;
            ShowHint(T("未能安装，请检查目录与权限。", "Check the destination and permissions. ") + ex.Message,true);
        }
    }
    [STAThread]
    static int Main(string[] args) {
        try {
            if (args.Length != 4 || !File.Exists(args[0])) return 2;
            var setup = new Setup(args);
            setup.view.ShowDialog();
            return setup.result;
        } catch { return 2; } // Use the built-in NSIS wizard on systems without WPF.
    }
}
