// Tests for hiding MetaTrader 5 (it keeps running; the tray menu shows it again), against a
// stand-in: FakeTerminal.exe, a window with a chart area as terminal64.exe has. The screens stay
// hidden, so no browser opens, and only the stand-in's process is looked at, never MT5's.
// Built and run by scripts\build-screen.ps1 -Tests.
using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Windows.Forms;

static class GlueTests
{
    static int failed, passed;

    static void Check(bool ok, string what)
    {
        if (ok) passed++;
        else
        {
            failed++;
            Console.WriteLine("FAIL: " + what);
        }
    }

    // The glue's timer runs on this thread's messages.
    static void Pump(int ms)
    {
        DateTime end = DateTime.Now.AddMilliseconds(ms);
        while (DateTime.Now < end)
        {
            Application.DoEvents();
            Thread.Sleep(10);
        }
    }

    static Glue NewGlue(bool hideMt)
    {
        string profile = Path.Combine(Path.GetTempPath(), "InnaChart.GlueTests");
        return new Glue(pid => "about:blank", profile, "FakeTerminal") { CloseOld = false, AllHidden = true, Separate = true, MtHidden = hideMt };
    }

    [STAThread]
    static int Main()
    {
        Process mt = Process.Start(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "FakeTerminal.exe"));
        try
        {
            mt.WaitForInputIdle(10000);
            IntPtr main = IntPtr.Zero;
            for (int i = 0; i < 100 && main == IntPtr.Zero; i++)
            {
                main = Glue.FindMain(mt.Id);
                if (main == IntPtr.Zero) Thread.Sleep(50);
            }
            Check(main != IntPtr.Zero && Native.IsWindowVisible(main), "the stand-in shows, with its chart area");

            Glue glue = NewGlue(true);
            glue.Start();
            Pump(1500);
            Check(!Native.IsWindowVisible(main), "to be hidden: its window is out of sight");
            Check(!mt.HasExited, "and it keeps running");
            Pump(2500);   // scans while it is hidden
            Check(glue.Pids().Contains(mt.Id), "a hidden MT5 is still found (it has no main window for Windows)");

            glue.SetMtHidden(false);
            Check(Native.IsWindowVisible(main), "shown again from the menu");
            glue.SetMtHidden(true);
            Check(!Native.IsWindowVisible(main), "hidden again");

            Native.ShowWindow(main, Native.SW_SHOWNA);   // shown some other way
            Pump(1500);
            Check(!Native.IsWindowVisible(main), "shown some other way while it is to be hidden, it hides again");

            glue.Stop();
            Check(Native.IsWindowVisible(main), "the program's end shows it again");

            // A run that ended without showing it again: the next start that does not hide it shows it.
            Native.ShowWindow(main, Native.SW_HIDE);
            Glue next = NewGlue(false);
            next.Start();
            Check(Native.IsWindowVisible(main), "a start that does not hide MT5 shows one left hidden");
            next.Stop();
        }
        finally
        {
            if (!mt.HasExited) mt.Kill();
        }
        Console.WriteLine(passed + " passed, " + failed + " failed");
        return failed == 0 ? 0 : 1;
    }
}
