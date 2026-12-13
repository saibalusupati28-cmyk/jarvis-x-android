
(() => {

    const get = id => document.getElementById(id);

    let battery = null;

    const style = document.createElement("style");

    style.textContent = `

        html[data-jx-performance="eco"] .ring,
        html[data-jx-performance="eco"] .core,
        html[data-jx-performance="eco"] .bar {

            animation: none !important;
            box-shadow: none !important;
        }

        html[data-jx-performance="eco"] * {

            scroll-behavior: auto !important;
            transition: none !important;
        }

        html[data-jx-performance="balanced"] .r1 {

            animation-duration: 40s;
        }

        html[data-jx-performance="balanced"] .r2 {

            animation-duration: 30s;
        }

        html[data-jx-performance="balanced"] .r3 {

            animation-duration: 15s;
        }

        html[data-jx-performance="balanced"] .r4 {

            animation-duration: 25s;
        }

        html[data-jx-background="true"] .ring,
        html[data-jx-background="true"] .core,
        html[data-jx-background="true"] .bar {

            animation-play-state: paused !important;
        }

    `;

    document.head.appendChild(style);

    const section = document.createElement("div");

    section.style.cssText =
        "background:#081c29;" +
        "border:1px solid #256078;" +
        "border-radius:12px;" +
        "padding:15px;margin:15px 0;";

    section.innerHTML = `

        <h3 style="color:#51deff">
            PERFORMANCE ENGINE 3.0
        </h3>

        <p id="performance-status"
            style="color:#51deff;">
            OPTIMIZATION SYSTEM READY
        </p>

        <select id="performance-mode"
            style="width:100%;padding:12px;
            background:#020910;color:#51deff;
            border:1px solid #256078;
            border-radius:8px;">

            <option value="maximum">
                MAXIMUM PERFORMANCE
            </option>

            <option value="balanced" selected>
                BALANCED MODE
            </option>

            <option value="eco">
                ECO BATTERY MODE
            </option>

        </select>

        <p>
            <label>
                <input type="checkbox"
                    id="performance-auto" checked>
                Automatic low-battery optimization
            </label>
        </p>

        <pre id="performance-report"
            style="white-space:pre-wrap;
            overflow-wrap:anywhere;
            text-align:left;
            font-size:12px;line-height:1.8;">
        </pre>

        <button id="performance-refresh"
            style="width:100%;">
            RUN PERFORMANCE DIAGNOSTICS
        </button>

    `;

    const androidPanel =
        get("android-status")?.closest("section");

    if (androidPanel) {

        androidPanel.appendChild(section);

    } else {

        get("stop").before(section);
    }

    function loadPreferences() {

        try {

            const mode = localStorage.getItem(
                "jarvis_performance_mode"
            );

            if (
                ["maximum", "balanced", "eco"]
                    .includes(mode)
            ) {

                get("performance-mode").value = mode;
            }

            get("performance-auto").checked =
                localStorage.getItem(
                    "jarvis_performance_auto"
                ) !== "false";

        } catch {}
    }

    function savePreferences() {

        try {

            localStorage.setItem(
                "jarvis_performance_mode",
                get("performance-mode").value
            );

            localStorage.setItem(
                "jarvis_performance_auto",
                String(get("performance-auto").checked)
            );

        } catch {}
    }

    function effectiveMode() {

        const selected =
            get("performance-mode").value;

        const automatic =
            get("performance-auto").checked;

        if (
            window.matchMedia(
                "(prefers-reduced-motion: reduce)"
            ).matches
        ) {

            return "eco";
        }

        if (
            automatic &&
            battery &&
            battery.level <= 0.20 &&
            !battery.charging
        ) {

            return "eco";
        }

        return selected;
    }

    function applyPerformance() {

        const mode = effectiveMode();

        document.documentElement.dataset
            .jxPerformance = mode;

        document.documentElement.dataset
            .jxBackground = String(document.hidden);

        get("performance-status").textContent =
            mode.toUpperCase() + " MODE ACTIVE";
    }

    async function diagnostics() {

        applyPerformance();

        let storage = "Unavailable";

        if (navigator.storage?.estimate) {

            try {

                const info =
                    await navigator.storage.estimate();

                if (Number.isFinite(info.usage)) {

                    storage =
                        (info.usage / 1048576)
                            .toFixed(1) + " MB";
                }

            } catch {}
        }

        const recommendations = [];

        if (
            battery &&
            battery.level <= 0.20 &&
            !battery.charging
        ) {

            recommendations.push(
                "Battery is low. Consider Eco Mode."
            );
        }

        if (
            navigator.deviceMemory &&
            navigator.deviceMemory <= 4
        ) {

            recommendations.push(
                "Limited device memory reported. " +
                "Use Rapid AI and shorter responses."
            );
        }

        if (!navigator.onLine) {

            recommendations.push(
                "Offline mode detected."
            );
        }

        if (!recommendations.length) {

            recommendations.push(
                "No warnings from available diagnostics."
            );
        }

        get("performance-report").textContent =

            "PERFORMANCE DIAGNOSTICS\n\n" +

            "Active mode: " +
            effectiveMode().toUpperCase() +

            "\nBattery: " +
            (battery
                ? Math.round(battery.level * 100) + "%"
                : "Unavailable") +

            "\nCharging: " +
            (battery
                ? battery.charging ? "YES" : "NO"
                : "Unavailable") +

            "\nReported CPU threads: " +
            (navigator.hardwareConcurrency || "Unknown") +

            "\nApproximate device RAM: " +
            (navigator.deviceMemory
                ? navigator.deviceMemory + " GB"
                : "Unavailable") +

            "\nJARVIS site storage: " + storage +

            "\nAI mode: " +
            (get("ai-mode")?.value || "Unknown") +

            "\nNetwork: " +
            (navigator.onLine ? "ONLINE" : "OFFLINE") +

            "\n\nRECOMMENDATIONS\n\n" +

            recommendations.join("\n");
    }

    async function initialize() {

        loadPreferences();

        if (navigator.getBattery) {

            try {

                battery = await navigator.getBattery();

                battery.addEventListener(
                    "levelchange",
                    diagnostics
                );

                battery.addEventListener(
                    "chargingchange",
                    diagnostics
                );

            } catch {}
        }

        diagnostics();
    }

    get("performance-mode").onchange = () => {

        savePreferences();
        diagnostics();
    };

    get("performance-auto").onchange = () => {

        savePreferences();
        diagnostics();
    };

    get("performance-refresh").onclick = diagnostics;

    document.addEventListener(
        "visibilitychange",
        applyPerformance
    );

    window.addEventListener("online", diagnostics);

    window.addEventListener("offline", diagnostics);

    initialize();

})();
