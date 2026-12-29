using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Collections.Generic;
using System.Diagnostics;
using System.Web.Script.Serialization;

// Runs in a separate, opt-in process. One line of stdin requests one snapshot.
// Never export the title, file name, document contents, or executable path.
static class GardenWindows {
    [StructLayout(LayoutKind.Sequential)]
    struct Rect { public int left,top,right,bottom; }
    delegate bool Visit(IntPtr w,IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumWindows(Visit visit,IntPtr param);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr w);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr w);
    [DllImport("user32.dll")] static extern IntPtr GetShellWindow();
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr w,int index);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr w,out Rect r);
    [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr w,out int pid);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr w,StringBuilder text,int count);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr w,StringBuilder name,int count);
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr ctx);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr w,int code,out Rect rect,int bytes);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr w,int code,out int value,int bytes);

    public static void Run(){
        try{SetProcessDpiAwarenessContext(new IntPtr(-4));}catch(EntryPointNotFoundException){}
        Console.OutputEncoding=new UTF8Encoding(false);
        var json=new JavaScriptSerializer();
        int owner;
        if(Environment.GetCommandLineArgs().Length<3 || !Int32.TryParse(Environment.GetCommandLineArgs()[2],out owner))return;
        var apps=new Dictionary<int,string>();
        var known=new HashSet<string>();
        int round=0;
        while(Console.ReadLine()!=null){
            var windows=new List<object>();
            var alive=new HashSet<string>();
            IntPtr shell=GetShellWindow();
            if(++round%60==0)apps.Clear();
            bool success=EnumWindows(delegate(IntPtr w,IntPtr arg){
                int pid,cloaked;
                GetWindowThreadProcessId(w,out pid);
                if(pid==owner || pid<=0 || w==shell)return true;
                string id=pid+"-"+w.ToInt64();
                if(known.Contains(id))alive.Add(id);
                if(!IsWindowVisible(w)||IsIconic(w)||(GetWindowLong(w,-20)&0x08000080)!=0)return true;
                if(DwmGetWindowAttribute(w,14,out cloaked,4)==0 && cloaked!=0)return true;
                Rect r;
                if(DwmGetWindowAttribute(w,9,out r,16)!=0&&!GetWindowRect(w,out r))return true;
                int width=r.right-r.left,height=r.bottom-r.top;
                if(width<128||height<82)return true;
                var cls=new StringBuilder(128);
                GetClassName(w,cls,cls.Capacity);
                switch(cls.ToString()){
                    case "Progman": case "WorkerW": case "Shell_TrayWnd": case "Shell_SecondaryTrayWnd":
                    case "#32768": case "XamlExplorerHostIslandWindow": return true;
                }
                string app;
                if(!apps.TryGetValue(pid,out app)){
                    try {using(var process=Process.GetProcessById(pid)){app=process.ProcessName;}}
                    catch(Exception){return true;}
                    apps[pid]=app;
                }
                if(String.IsNullOrWhiteSpace(app)||app=="SearchHost"||app=="ShellExperienceHost"||app=="StartMenuExperienceHost")return true;
                var caption=new StringBuilder(768);
                GetWindowText(w,caption,caption.Capacity);
                bool pdf=caption.ToString().IndexOf(".pdf",StringComparison.OrdinalIgnoreCase)>=0;
                alive.Add(id);
                windows.Add(new {id,app,pdf,x=r.left,y=r.top,width,height});
                return true;
            },IntPtr.Zero);
            if(!success)continue;
            known=alive;
            Console.WriteLine(json.Serialize(new {windows,alive}));
        }
    }
}
