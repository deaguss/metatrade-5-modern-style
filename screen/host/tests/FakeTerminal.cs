// A stand-in for MetaTrader 5's main window, for trying the glue without MT5: a window with a chart
// area of the system's MDIClient class, as terminal64.exe has (a Windows Forms MDI form's is named
// otherwise). GlueTests starts it; a test copy of InnaChart.exe takes it for MT5 with
// --terminal FakeTerminal. Built by scripts\build-screen.ps1 -Tests.
using System;
using System.Runtime.InteropServices;
using System.Windows.Forms;

static class FakeTerminal
{
    [StructLayout(LayoutKind.Sequential)]
    struct ClientCreate { public IntPtr WindowMenu; public uint FirstChild; }

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern IntPtr CreateWindowEx(uint ex, string cls, string title, uint style, int x, int y, int w, int h, IntPtr parent, IntPtr menu, IntPtr inst, IntPtr param);
    [DllImport("user32.dll")] static extern bool MoveWindow(IntPtr h, int x, int y, int w, int hh, bool repaint);
    [DllImport("kernel32.dll")] static extern IntPtr GetModuleHandle(IntPtr name);

    const uint WS_CHILD = 0x40000000, WS_VISIBLE = 0x10000000, WS_CLIPCHILDREN = 0x2000000;

    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles();
        var form = new Form { Text = "Stand-in for MetaTrader 5", Width = 900, Height = 600 };
        IntPtr mdi = IntPtr.Zero;
        form.HandleCreated += (s, e) =>
        {
            IntPtr cc = Marshal.AllocHGlobal(Marshal.SizeOf(typeof(ClientCreate)));
            Marshal.StructureToPtr(new ClientCreate { WindowMenu = IntPtr.Zero, FirstChild = 0xFF00 }, cc, false);
            mdi = CreateWindowEx(0, "MDIClient", null, WS_CHILD | WS_VISIBLE | WS_CLIPCHILDREN, 0, 0,
                form.ClientSize.Width, form.ClientSize.Height, form.Handle, IntPtr.Zero, GetModuleHandle(IntPtr.Zero), cc);
            Marshal.FreeHGlobal(cc);
        };
        form.Resize += (s, e) => { if (mdi != IntPtr.Zero) MoveWindow(mdi, 0, 0, form.ClientSize.Width, form.ClientSize.Height, true); };
        Application.Run(form);
    }
}
