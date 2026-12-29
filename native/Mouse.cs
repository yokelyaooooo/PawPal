using System;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using System.Threading;
using System.Diagnostics;

// Passive RAWINPUT mouse sink. No keyboard device or input suppression.
sealed class MouseEvents : NativeWindow {
    [StructLayout(LayoutKind.Sequential)]
    struct Device { public ushort page, usage; public uint flags; public IntPtr hwnd; }
    [StructLayout(LayoutKind.Sequential)]
    struct Cursor { public int size, flags; public IntPtr handle; public int x, y; }
    [DllImport("user32.dll",SetLastError=true)]
    static extern bool RegisterRawInputDevices(Device[] devices,uint count,uint size);
    [DllImport("user32.dll")]
    static extern uint GetRawInputData(IntPtr h, uint command, IntPtr data, ref uint size, uint header);
    [DllImport("user32.dll")]
    static extern IntPtr LoadCursor(IntPtr instance,IntPtr name);
    [DllImport("user32.dll")]
    static extern bool GetCursorInfo(ref Cursor cursor);
    [StructLayout(LayoutKind.Sequential)]
    struct LastInput { public uint size,time; }
    [DllImport("user32.dll")]
    static extern bool GetLastInputInfo(ref LastInput input);
    // Use only the session activity timestamp. No keyboard registration, key
    // codes, text, hooks or injection. Exclude both physical and touch mice.
    uint lastMouse=(uint)Environment.TickCount, lastInput;
    bool initialized;
    int lastX,lastY;
    void Activity(Cursor cursor) {
        uint now=(uint)Environment.TickCount;
        if(cursor.x!=lastX||cursor.y!=lastY)lastMouse=now;
        lastX=cursor.x;lastY=cursor.y;
        var input=new LastInput{size=(uint)Marshal.SizeOf(typeof(LastInput))};
        if(!GetLastInputInfo(ref input))return;
        if(initialized&&lastInput!=input.time&&unchecked(now-lastMouse)>110&&
           unchecked(now-input.time)<180)Emit("typing");
        lastInput=input.time;initialized=true;
    }
    readonly IntPtr wait=LoadCursor(IntPtr.Zero,(IntPtr)32514), busy=LoadCursor(IntPtr.Zero,(IntPtr)32650);
    readonly IntPtr buffer=Marshal.AllocHGlobal(128);
    readonly uint header=(uint)(8+2*IntPtr.Size);
    bool loading;
    static void Emit(string s) { Console.WriteLine(s); }
    MouseEvents(bool typing){
        CreateHandle(new CreateParams { Parent=(IntPtr)(-3) });
        var devices=new[]{new Device {page=1,usage=2,flags=0x100,hwnd=Handle}};
        if(!RegisterRawInputDevices(devices,1,(uint)Marshal.SizeOf(typeof(Device)))) throw new System.ComponentModel.Win32Exception();
        var poll=new System.Windows.Forms.Timer { Interval=90 };
        int stable=0,volumeTicks=0;
        poll.Tick+=delegate{
            var c=new Cursor{size=Marshal.SizeOf(typeof(Cursor))};
            bool valid=GetCursorInfo(ref c);
            bool next=valid && (c.flags&1)!=0 && (c.handle==wait||c.handle==busy);
            if(loading==next)stable=0;
            else if(++stable>=2){loading=next;stable=0;Emit(next?"busy":"clear");}
            if(valid&&typing)Activity(c);
            if(++volumeTicks==3){Volume.Poll();volumeTicks=0;}
        };
        poll.Start();
    }
    protected override void WndProc(ref Message m){
        if(m.Msg==0xff){
            uint size=128;
            uint got=GetRawInputData(m.LParam,0x10000003,buffer,ref size,header);
            if(got>=header+8 && got<=128 && Marshal.ReadInt32(buffer)==0) {
                lastMouse=(uint)Environment.TickCount;
                int buttons=Marshal.ReadInt16(buffer,(int)header+4);
                if((buttons&1)!=0)Emit("left");
                if((buttons&2)!=0)Emit("up");
                if((buttons&4)!=0)Emit("right");
                if((buttons&16)!=0)Emit("middle");
                if((buttons&0xc00)!=0)Emit("wheel");
            }
        }
        base.WndProc(ref m);
    }
    [STAThread]
    static void Main(string[] args){
        if(Array.IndexOf(args,"--garden")>=0){GardenWindows.Run();return;}
        var window=new MouseEvents(Array.IndexOf(args,"--typing")>=0);
        // Parent's stdin pipe also closes on a crash.
        var lifeline=new Thread(new ThreadStart(delegate{ Console.In.ReadToEnd(); Environment.Exit(0); }));
        lifeline.IsBackground=true;lifeline.Start();
        Emit("ready");Application.Run();GC.KeepAlive(window);
    }

    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    class Enumerator {}
    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown),Guid("A95664D2-9614-4F35-A746-DE8DB63617E6")]
    interface Devices {
        void EnumAudioEndpoints();
        void GetDefaultAudioEndpoint(int flow,int role,out AudioDevice device);
    }
    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("D666063F-1587-4E43-81F1-B948E807363F")]
    interface AudioDevice {
        void Activate(ref Guid iid,uint ctx,IntPtr options,[MarshalAs(UnmanagedType.IUnknown)]out object result);
    }
    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("5CDF2C82-841E-4546-9722-0CF74078229A")]
    interface Endpoint {
        void RegisterControlChangeNotify();
        void UnregisterControlChangeNotify();
        void GetChannelCount();
        void SetMasterVolumeLevel();
        void SetMasterVolumeLevelScalar();
        void GetMasterVolumeLevel();
        void GetMasterVolumeLevelScalar(out float level);
        void SetChannelVolumeLevel();
        void SetChannelVolumeLevelScalar();
        void GetChannelVolumeLevel();
        void GetChannelVolumeLevelScalar();
        void SetMute();
        void GetMute(out int mute);
    }
    static class Volume {
        static Endpoint output;
        static int last=-1, retries=0;
        static Devices devices;
        public static void Poll() {
            if(output==null && retries++%10!=0)return;
            try {
                if(output==null||retries++>30) {
                    if(devices==null) devices=(Devices)new Enumerator();
                    AudioDevice device;
                    devices.GetDefaultAudioEndpoint(0,1,out device);
                    try{
                        object endpoint; var id=typeof(Endpoint).GUID;
                        device.Activate(ref id,23,IntPtr.Zero,out endpoint);
                        if(output!=null)Marshal.ReleaseComObject(output);
                        output=(Endpoint)endpoint;
                        retries=0;
                    } finally {Marshal.ReleaseComObject(device);}
                }
                float level; int mute;
                output.GetMasterVolumeLevelScalar(out level);output.GetMute(out mute);
                int current=(mute!=0?200:0)+(int)Math.Round(level*100);
                if(last!=-1 && current!=last) Emit("volume");
                last=current;
            } catch(COMException){output=null;last=-1;}
        }
    }
}
