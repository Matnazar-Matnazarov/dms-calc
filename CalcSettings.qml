import QtQuick
import qs.Common
import qs.Modules.Plugins
import qs.Widgets

PluginSettings {
    id: root
    pluginId: "dmsCalc"

    StringSetting { settingKey: "trigger"; label: "Trigger"; description: "Type this, then your expression"; defaultValue: "=" }
    ToggleSetting { settingKey: "degrees"; label: "Trigonometry in degrees"; description: "Off uses radians. sind, cosd and tand are always in degrees."; defaultValue: false }
    SliderSetting { settingKey: "precision"; label: "Significant digits"; minimum: 4; maximum: 15; defaultValue: 12 }
    SliderSetting { settingKey: "keepHistory"; label: "History size"; minimum: 0; maximum: 100; defaultValue: 20 }
}
