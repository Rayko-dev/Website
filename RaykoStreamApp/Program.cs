using Microsoft.Web.WebView2.WinForms;

namespace RaykoStreamApp;

internal static class Program
{
    [STAThread]
    private static void Main() { ApplicationConfiguration.Initialize(); Application.Run(new RaykoWindow()); }
}

internal sealed class RaykoWindow : Form
{
    private readonly WebView2 browser = new() { Dock = DockStyle.Fill };
    private const string SiteUrl = "https://raykowebsite.site/";

    public RaykoWindow()
    {
        Text = "Rayko Stream";
        Icon = new Icon(Path.Combine(AppContext.BaseDirectory, "RaykoStream.ico"));
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(960, 600);
        WindowState = FormWindowState.Maximized;
        Controls.Add(browser);
        Shown += async (_, _) => await LoadSite();
    }

    private async Task LoadSite()
    {
        try
        {
            await browser.EnsureCoreWebView2Async();
            browser.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
            browser.CoreWebView2.Settings.IsStatusBarEnabled = false;
            browser.CoreWebView2.Settings.AreDevToolsEnabled = false;
            browser.CoreWebView2.NewWindowRequested += (_, e) => { e.Handled = true; browser.CoreWebView2.Navigate(e.Uri); };
            browser.Source = new Uri(SiteUrl);
        }
        catch (Exception error)
        {
            MessageBox.Show(this, "Rayko Stream nécessite Microsoft Edge WebView2 Runtime.\n\n" + error.Message, "Rayko Stream", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }
}
