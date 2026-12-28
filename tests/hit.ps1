# Read-only hit testing. Do not send any inputs or change the cursor.
param([long]$Pet, [long]$Toy, [double]$X, [double]$Y)
$ErrorActionPreference = "Stop"
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class MouseHit {
    [StructLayout(LayoutKind.Sequential)]
    public struct Rect {public int left,top,right,bottom;}
    [StructLayout(LayoutKind.Sequential)]
    public struct Point {public int x,y;}
    [DllImport("user32.dll")]
    static extern IntPtr WindowFromPoint(Point p);
    [DllImport("user32.dll")]
    static extern IntPtr GetAncestor(IntPtr id,uint mode);
    [DllImport("user32.dll")]
    static extern bool GetWindowRect(IntPtr id,out Rect area);
    [DllImport("user32.dll")]
    public static extern int GetWindowLong(IntPtr id,int index);
    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr id);
    public static long Check(IntPtr id,double x,double y){
        Rect r;
        if(!GetWindowRect(id,out r))throw new Exception("No window");
        Point p=new Point();
        p.x=r.left+(int)((r.right-r.left)*x);
        p.y=r.top+(int)((r.bottom-r.top)*y);
        return GetAncestor(WindowFromPoint(p),2).ToInt64();
    }
}
'@
foreach($id in @($Pet,$Toy)){
    if(-not [MouseHit]::IsWindowVisible([IntPtr]$id)){throw 'Window not shown'}
    if(([MouseHit]::GetWindowLong([IntPtr]$id,-20) -band 32) -ne 32){throw 'Missing WS_EX_TRANSPARENT'}
}
$petHit=[MouseHit]::Check([IntPtr]$Pet,$X,$Y)
$toyHit=[MouseHit]::Check([IntPtr]$Toy,0.5,0.5)
if($petHit -eq 0 -or $toyHit -eq 0 -or $petHit -in @($Pet,$Toy) -or $toyHit -in @($Pet,$Toy)){
    throw 'WindowFromPoint did not find an underlying window'
}
Write-Output 'WS_EX_TRANSPARENT and WindowFromPoint OK for pet and toy'
