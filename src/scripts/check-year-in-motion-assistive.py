"""Isolated Orca/AT-SPI smoke on synthetic loopback pages. Never reads the user's desktop."""

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "docs/plans/year-in-motion/evidence/phase8-assistive.json"


def main():
    if os.environ.get("YIM_ISOLATED_ATSPI") != "1":
        folder = Path(tempfile.mkdtemp(prefix="yim-assistive-", dir=ROOT / "tmp"))
        runtime = folder / "runtime"
        runtime.mkdir(mode=0o700)
        environment = dict(os.environ, YIM_ISOLATED_ATSPI="1", YIM_ATSPI_FOLDER=str(folder), GSETTINGS_BACKEND="keyfile",
                           XDG_CONFIG_HOME=str(folder / "config"), XDG_DATA_HOME=str(folder / "data"), XDG_CACHE_HOME=str(folder / "cache"), XDG_RUNTIME_DIR=str(runtime), NO_AT_BRIDGE="0")
        environment.pop("AT_SPI_BUS_ADDRESS", None)
        environment.pop("WAYLAND_DISPLAY", None)
        environment.update({"XDG_SESSION_TYPE": "x11", "GDK_BACKEND": "x11"})
        try:
            return subprocess.call(["dbus-run-session", "--", "xvfb-run", "-a", "/usr/bin/python3", __file__], env=environment)
        finally:
            shutil.rmtree(folder)

    import gi
    gi.require_version("Gio", "2.0")
    from gi.repository import Gio, GLib

    folder = Path(os.environ["YIM_ATSPI_FOLDER"])
    Gio.Settings.new("org.gnome.desktop.interface").set_boolean("toolkit-accessibility", True)
    Gio.Settings.new("org.gnome.desktop.a11y.applications").set_boolean("screen-reader-enabled", True)
    Gio.Settings.sync()
    bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)
    address = bus.call_sync("org.a11y.Bus", "/org/a11y/bus", "org.a11y.Bus", "GetAddress", None, None, Gio.DBusCallFlags.NONE, 5000, None).unpack()[0]
    os.environ["AT_SPI_BUS_ADDRESS"] = address
    gi.require_version("Atspi", "2.0")
    from gi.repository import Atspi
    source = Gio.SettingsSchemaSource.get_default()
    for schema, key in [("Speech", "enable"), ("Braille", "enable"), ("Sound", "enabled")]:
        descriptor = source.lookup(f"org.gnome.Orca.{schema}", True)
        if descriptor and descriptor.has_key(key):
            settings = Gio.Settings.new_with_path(f"org.gnome.Orca.{schema}", f"/org/gnome/orca/default/{schema.lower()}/")
            settings.set_boolean(key, False)
            assert not settings.get_boolean(key)
    Gio.Settings.sync()
    log = open(folder / "orca.log", "w", encoding="utf8")
    orca = subprocess.Popen(["orca", "--replace", "--debug-file", str(folder / "debug.log")], stdout=log, stderr=log)
    chrome = None
    results = []
    focused = []
    Atspi.init()

    def pump():
        context = GLib.MainContext.default()
        while context.pending():
            context.iteration(False)
        time.sleep(0.05)

    def wait_for(function, seconds=15):
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            value = function()
            if value:
                return value
            pump()
        raise AssertionError("Accessible fixture did not reach its expected state")

    def applications():
        desktop = Atspi.get_desktop(0)
        apps = [desktop.get_child_at_index(index) for index in range(desktop.get_child_count())]
        def owned(pid, parent):
            while pid > 1:
                if pid == parent:
                    return True
                try:
                    status = Path(f"/proc/{pid}/status").read_text()
                    pid = int(next(line.split()[1] for line in status.splitlines() if line.startswith("PPid:")))
                except (FileNotFoundError, StopIteration):
                    return False
            return False
        # Fail before walking content from any process outside this rehearsal.
        assert all(owned(app.get_process_id(), orca.pid) or chrome and owned(app.get_process_id(), chrome.pid) for app in apps), "Foreign application on isolated accessibility bus"
        return [app for app in apps if chrome and owned(app.get_process_id(), chrome.pid)]

    def nodes():
        found = []
        stack = [(app, 0) for app in applications()]
        while stack and len(found) < 3000:
            item, depth = stack.pop()
            try:
                role, name = item.get_role_name(), item.get_name()
                found.append((item, role, name))
                if depth < 24:
                    stack.extend((item.get_child_at_index(index), depth + 1) for index in range(item.get_child_count()))
            except GLib.Error:
                continue
        return found

    def on_focus(event, *_):
        if event.detail1:
            try:
                application = event.source.get_application().get_name().lower()
                if application in ("google chrome", "chromium"):
                    focused.append({"role": event.source.get_role_name(), "name": event.source.get_name()})
            except GLib.Error:
                pass

    listener = Atspi.EventListener.new(on_focus)
    listener.register("object:state-changed:focused")
    try:
        for view, heading in [("dashboard", "Year in Motion"), ("recap", "Your 2026 in motion"), ("studio", "Summary Studio")]:
            profile = folder / f"chrome-{view}"
            chrome = subprocess.Popen(["/usr/bin/google-chrome", "--no-sandbox", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
                                       "--ozone-platform=x11", "--password-store=basic", "--force-renderer-accessibility=complete", f"--user-data-dir={profile}", "--window-size=1280,1000",
                                       f"--app=http://127.0.0.1:34194/fixture/{view}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                wait_for(lambda: any(role == "heading" and name == heading for _, role, name in nodes()))
            except AssertionError:
                print(json.dumps({"browserExit": chrome.poll(), "ownedAccessibleNodes": [(role, name) for _, role, name in nodes()][:30]}), flush=True)
                raise
            assert orca.poll() is None, "Orca exited before reading the fixture"
            tree = nodes()
            headings = [name for _, role, name in tree if role == "heading"]
            named = [(item, role, name) for item, role, name in tree if role in ("push button", "combo box", "check box", "entry", "text") and name]
            result = {"view": view, "headingExposed": heading in headings, "headings": headings, "namedControlCount": len(named), "orcaRunning": True}
            if view == "recap":
                button = next(item for item, role, name in tree if role == "push button" and name == "Next")
                assert button.get_action_iface().do_action(0)
                wait_for(lambda: any("Card 2 of" in name for _, _, name in nodes()))
                result["accessibleNextAction"] = True
                replay = next(item for item, role, name in nodes() if role == "push button" and name == "Replay")
                assert replay.get_action_iface().do_action(0)
                wait_for(lambda: any("Card 1 of" in name for _, _, name in nodes()))
                result["accessibleReplayAction"] = True
            if view == "studio":
                field = next(item for item, role, name in tree if role in ("entry", "text") and name == "Display name or alias")
                assert field.get_component_iface().grab_focus()
                wait_for(lambda: field.get_state_set().contains(Atspi.StateType.FOCUSED))
                result["namedAliasFocus"] = True
            results.append(result)
            print(f"PASS isolated Orca/AT-SPI {view}", flush=True)
            chrome.terminate()
            chrome.wait(timeout=10)
            chrome = None
            for _ in range(10):
                pump()
        assert (folder / "debug.log").exists(), "Orca did not produce an event trace"
        OUTPUT.write_text(json.dumps({"synthetic": True, "isolatedBus": True, "screenReader": "Orca 50.3 with AT-SPI2", "audioDisabled": True,
                                     "results": results, "focusEvents": focused[-12:],
                                     "limitation": "Programmatic screen-reader interoperability smoke; pronunciation, human usability and physical Safari remain owner checks."}, indent=2) + "\n")
        return 0
    finally:
        if chrome and chrome.poll() is None:
            chrome.terminate()
            chrome.wait(timeout=10)
        orca.terminate()
        try:
            orca.wait(timeout=10)
        except subprocess.TimeoutExpired:
            orca.kill()
            orca.wait()
        log.close()


if __name__ == "__main__":
    try:
        sys.exit(main())
    except AssertionError as error:
        if "Foreign application on isolated accessibility bus" not in str(error):
            raise
        OUTPUT.write_text(json.dumps({"status": "blocked", "synthetic": True, "reason": "The host did not provide a strictly isolated AT-SPI application set. The content walk stopped at its process-ownership guard.",
                                      "automatedAccessibilityEvidence": "phase8-webkit.json", "humanScreenReaderCheck": "Required before activation"}, indent=2) + "\n")
        print("BLOCKED: isolated screen-reader session could not be guaranteed; no unowned application content was traversed.")
        sys.exit(2)
