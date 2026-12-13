
(() => {

    const get = id => document.getElementById(id);

    let wakeLock = null;
    let wakeRequest = 0;

    const section = document.createElement("section");

    section.style.cssText =
        "background:#081c29;" +
        "border:1px solid #256078;" +
        "border-radius:12px;" +
        "padding:15px;margin:15px 0;";

    section.innerHTML = `

        <h3 style="color:#51deff">
            ANDROID INTEGRATION CENTER
        </h3>

        <p id="android-status"
            style="color:#51deff;">
            DEVICE INTERFACE READY
        </p>

        <pre id="android-report"
            style="white-space:pre-wrap;
            overflow-wrap:anywhere;
            text-align:left;
            font-size:12px;line-height:1.8;">
            Checking device capabilities...
        </pre>

        <button id="android-refresh"
            style="width:100%;margin-top:10px;">
            REFRESH DEVICE ANALYTICS
        </button>

        <div style="display:grid;
            grid-template-columns:1fr 1fr;
            gap:8px;margin-top:12px;">

            <button id="android-share">
                SHARE RESPONSE
            </button>

            <button id="android-copy">
                COPY RESPONSE
            </button>

        </div>

        <p>
            <label>
                <input type="checkbox"
                    id="android-haptics">
                Enable vibration feedback
            </label>
        </p>

        <button id="android-vibrate"
            style="width:100%;">
            TEST HAPTIC FEEDBACK
        </button>

        <button id="android-awake"
            style="width:100%;margin-top:10px;">
            KEEP SCREEN AWAKE
        </button>

        <p style="font-size:11px;color:#6296ad;">
            Device features depend on browser support.
            Screen wake lock may increase battery usage.
            Sharing always requires your approval.
        </p>
    `;

    get("stop").before(section);

    function status(message) {

        get("android-status").textContent = message;
    }

    function haptic() {

        if (
            get("android-haptics").checked &&
            typeof navigator.vibrate === "function"
        ) {

            return navigator.vibrate(50);
        }

        return false;
    }

    function formatBytes(bytes) {

        if (!Number.isFinite(bytes)) {
            return "Unavailable";
        }

        return (
            bytes / (1024 * 1024)
        ).toFixed(1) + " MB";
    }

    async function refreshDevice() {

        let battery = "Unavailable";
        let charging = "Unavailable";
        let storage = "Unavailable";
        let quota = "Unavailable";

        if (navigator.getBattery) {

            try {

                const info =
                    await navigator.getBattery();

                battery =
                    Math.round(info.level * 100) + "%";

                charging =
                    info.charging ? "YES" : "NO";

            } catch {}
        }

        if (navigator.storage?.estimate) {

            try {

                const info =
                    await navigator.storage.estimate();

                storage = formatBytes(info.usage);
                quota = formatBytes(info.quota);

            } catch {}
        }

        const installed = window.matchMedia(
            "(display-mode: standalone)"
        ).matches;

        const connection = navigator.connection;

        get("android-report").textContent =

            "DEVICE CAPABILITY REPORT\n\n" +

            "Platform: " +
            (/Android/i.test(navigator.userAgent)
                ? "ANDROID"
                : "BROWSER") + "\n" +

            "Display mode: " +
            (installed ? "STANDALONE APP" : "BROWSER") +

            "\nBattery: " + battery +

            "\nCharging: " + charging +

            "\nNetwork: " +
            (navigator.onLine ? "ONLINE" : "OFFLINE") +

            "\nConnection estimate: " +
            (connection?.effectiveType || "Unavailable") +

            "\nBrowser-reported CPU threads: " +
            (navigator.hardwareConcurrency || "Unknown") +

            "\nApproximate device memory: " +
            (navigator.deviceMemory
                ? navigator.deviceMemory + " GB"
                : "Unavailable") +

            "\nScreen resolution: " +
            screen.width + " x " + screen.height +
            " CSS pixels" +

            "\nSite storage usage: " + storage +

            "\nSite storage quota: " + quota +

            "\nNative sharing: " +
            (navigator.share ? "SUPPORTED" : "UNAVAILABLE") +

            "\nVibration: " +
            (navigator.vibrate
                ? "API AVAILABLE"
                : "UNAVAILABLE") +

            "\nScreen wake lock: " +
            (navigator.wakeLock
                ? "SUPPORTED"
                : "UNAVAILABLE") +

            "\nSecure connection: " +
            (window.isSecureContext ? "YES" : "NO");
    }

    async function shareResponse() {

        const text =
            get("response").textContent.trim();

        if (!text) {

            status("No response available.");
            return;
        }

        if (!navigator.share) {

            status(
                "Native sharing unavailable. Use Copy Response."
            );

            return;
        }

        try {

            await navigator.share({
                title: "JARVIS X Ultimate Fusion",
                text: text
            });

            status("Share action completed.");

        } catch (error) {

            status(
                error.name === "AbortError"
                    ? "Sharing canceled."
                    : "Sharing unavailable."
            );
        }
    }

    async function copyResponse() {

        const text =
            get("response").textContent.trim();

        if (!text) return;

        try {

            await navigator.clipboard.writeText(text);

            haptic();

            status("Response copied to clipboard.");

        } catch {

            status(
                "Clipboard unavailable. Copy text manually."
            );
        }
    }

    async function releaseWakeLock() {

        wakeRequest++;

        const active = wakeLock;
        wakeLock = null;

        if (active) {

            try {
                await active.release();
            } catch {}
        }

        get("android-awake").textContent =
            "KEEP SCREEN AWAKE";
    }

    async function toggleWakeLock() {

        if (wakeLock) {

            await releaseWakeLock();

            status("Normal screen timeout restored.");

            return;
        }

        if (!navigator.wakeLock || document.hidden) {

            status("Screen wake lock unavailable.");
            return;
        }

        const request = ++wakeRequest;

        try {

            const active =
                await navigator.wakeLock.request("screen");

            if (
                request !== wakeRequest ||
                document.hidden
            ) {

                await active.release();
                return;
            }

            wakeLock = active;

            get("android-awake").textContent =
                "RESTORE SCREEN TIMEOUT";

            status("Screen wake lock active.");

            active.addEventListener("release", () => {

                if (wakeLock !== active) return;

                wakeLock = null;

                get("android-awake").textContent =
                    "KEEP SCREEN AWAKE";

                status("Screen wake lock released.");
            });

        } catch {

            status("Android declined the wake lock request.");
        }
    }

    get("android-refresh").onclick = () => {

        haptic();
        refreshDevice();
    };

    get("android-share").onclick = shareResponse;

    get("android-copy").onclick = copyResponse;

    get("android-vibrate").onclick = () => {

        const result = haptic();

        status(
            result
                ? "Vibration requested."
                : "Enable vibration or check device support."
        );
    };

    get("android-awake").onclick = toggleWakeLock;

    window.addEventListener("online", () => {

        status("Internet connection restored.");
        refreshDevice();
    });

    window.addEventListener("offline", () => {

        status("Offline mode detected.");
        refreshDevice();
    });

    get("stop").addEventListener("click", () => {

        releaseWakeLock();

        navigator.vibrate?.(0);

        status("Active device features stopped.");
    });

    document.addEventListener(
        "visibilitychange",
        () => {

            if (document.hidden) {
                releaseWakeLock();
            }
        }
    );

    window.addEventListener(
        "pagehide",
        releaseWakeLock
    );

    refreshDevice();

})();
