import QtQuick
import Quickshell
import qs.Services
import "calc.js" as Calc

// Launcher calculator. The engine is a pure JS parser (calc.js), so typing costs no process.
// Enter copies the result through `dms cl copy`.
QtObject {
    id: root

    property var pluginService: null
    property string pluginId: "dmsCalc"
    property string trigger: "="

    property bool degrees: false
    property int precision: 12
    property int keepHistory: 20
    property var history: []

    signal itemsChanged

    Component.onCompleted: {
        if (!pluginService)
            return;
        trigger = pluginService.loadPluginData(pluginId, "trigger", "=");
        degrees = pluginService.loadPluginData(pluginId, "degrees", false) === true;
        precision = parseInt(pluginService.loadPluginData(pluginId, "precision", 12)) || 12;
        // 0 is a real choice (no history), so only a missing or broken value falls back.
        const kept = parseInt(pluginService.loadPluginData(pluginId, "keepHistory", 20));
        keepHistory = isNaN(kept) ? 20 : kept;
        try {
            const saved = JSON.parse(pluginService.loadPluginData(pluginId, "history", "[]"));
            if (Array.isArray(saved))
                history = saved;
        } catch (e) {
            history = [];
        }
    }

    function remember(expression, result) {
        const rest = history.filter(h => h.expression !== expression);
        history = [{ expression: expression, result: result }].concat(rest).slice(0, keepHistory);
        if (pluginService)
            pluginService.savePluginData(pluginId, "history", JSON.stringify(history));
    }

    // The previous result as a number: "0xFF" and "3.1 mi" both count.
    function lastValue() {
        const v = history.length ? Number(String(history[0].result).split(" ")[0]) : NaN;
        return isNaN(v) ? undefined : v;
    }

    function item(name, comment, icon) {
        return { name: name, icon: icon, comment: comment, action: "copy:" + name, categories: ["Calc"] };
    }

    function getItems(query) {
        const q = (query || "").trim();
        if (!q)
            return history.map(h => item(h.result, h.expression + " = " + h.result, "material:history"));
        if (!Calc.looksLikeMath(q))
            return [];
        const r = Calc.evaluate(q, { degrees: degrees, precision: precision, ans: lastValue() });
        if (!r.ok)
            return r.error ? [{ name: r.error, icon: "material:error_outline", comment: q, action: "none", categories: ["Calc"] }] : [];
        const items = [{ name: r.text, icon: r.kind === "unit" ? "material:straighten" : "material:equal", comment: q + " = " + (r.pretty || r.text), action: "copy:" + r.text + "|" + q, categories: ["Calc"] }];
        for (const x of r.extra)
            items.push({ name: x.text, icon: "material:tag", comment: x.label, action: "copy:" + x.text, categories: ["Calc"] });
        return items;
    }

    function executeItem(it) {
        if (!it || !it.action || it.action === "none")
            return;
        if (it.action.indexOf("copy:") !== 0)
            return;
        const body = it.action.slice(5), bar = body.lastIndexOf("|");
        const text = bar >= 0 ? body.slice(0, bar) : body;
        if (bar >= 0)
            remember(body.slice(bar + 1), text);
        Quickshell.execDetached(["dms", "cl", "copy", text]);
        if (typeof ToastService !== "undefined")
            ToastService.showInfo("Calc", "Copied " + text);
    }
}
