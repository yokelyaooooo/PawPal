using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Collections.Generic;
using System.Globalization;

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
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr w,StringBuilder name,int count);
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr ctx);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr w,int code,out Rect rect,int bytes);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr w,int code,out int value,int bytes);

    public static void Run(){
        try{SetProcessDpiAwarenessContext(new IntPtr(-4));}catch(EntryPointNotFoundException){}
        Console.OutputEncoding=new UTF8Encoding(false);
        var json=new StringBuilder(2048);
        var cls=new StringBuilder(128);
        int owner;
        if(Environment.GetCommandLineArgs().Length<3 || !Int32.TryParse(Environment.GetCommandLineArgs()[2],out owner))return;
        var known=new HashSet<string>();
        while(Console.ReadLine()!=null){
            json.Clear().Append("{\"windows\":[");
            int count=0;
            var alive=new HashSet<string>();
            IntPtr shell=GetShellWindow();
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
                cls.Clear();
                GetClassName(w,cls,cls.Capacity);
                switch(cls.ToString()){
                    case "Progman": case "WorkerW": case "Shell_TrayWnd": case "Shell_SecondaryTrayWnd":
                    case "#32768": case "XamlExplorerHostIslandWindow": return true;
                }
                alive.Add(id);
                if(count++!=0)json.Append(',');
                // All fields come from numeric handles and coordinates.
                json.AppendFormat(CultureInfo.InvariantCulture,
                    "{{\"id\":\"{0}\",\"x\":{1},\"y\":{2},\"width\":{3},\"height\":{4}}}",
                    id,r.left,r.top,width,height);
                return true;
            },IntPtr.Zero);
            if(!success)continue;
            known=alive;
            json.Append("],\"alive\":[");
            count=0;
            foreach(var id in alive){
                if(count++!=0)json.Append(',');
                json.Append('"').Append(id).Append('"');
            }
            Console.WriteLine(json.Append("]}").ToString());
        }
    }
}
