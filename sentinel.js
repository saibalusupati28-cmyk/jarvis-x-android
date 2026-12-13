
(() => {

    const section = document.createElement("section");

    section.style.cssText =
        "background:#081c29;" +
        "border:1px solid #256078;" +
        "border-radius:12px;" +
        "padding:15px;margin:15px 0;";

    section.innerHTML = `
        <h3 style="color:#51deff">
            JARVIS SENTINEL
        </h3>

        <p>DEVICE VERIFICATION PROTOTYPE</p>

        <p id="sentinel-status"
            style="color:#51deff;">
            STANDBY
        </p>

        <button id="sentinel-register"
            style="width:100%;margin-top:10px;">
            REGISTER PASSKEY
        </button>

        <button id="sentinel-verify"
            style="width:100%;margin-top:10px;">
            VERIFY DEVICE
        </button>

        <button id="sentinel-reset"
            style="width:100%;margin-top:10px;">
            RESET SESSION STATUS
        </button>

        <pre id="sentinel-report"
            style="white-space:pre-wrap;
            overflow-wrap:anywhere;
            font-size:12px;line-height:1.8;">
        </pre>

        <p style="font-size:11px;color:#6296ad;">
            Experimental device verification.
            This is not a secure application lock.
        </p>
    `;

    document.getElementById("stop").before(section);

    const get = id =>
        document.getElementById(id);

    let pending = null;

    function randomBytes(size = 32) {

        return crypto.getRandomValues(
            new Uint8Array(size)
        );
    }

    function encode(buffer) {

        return btoa(
            String.fromCharCode(
                ...new Uint8Array(buffer)
            )
        );
    }

    function decode(value) {

        return Uint8Array.from(
            atob(value),
            character => character.charCodeAt(0)
        );
    }

    function supported() {

        return Boolean(
            window.isSecureContext &&
            window.PublicKeyCredential &&
            navigator.credentials
        );
    }

    function status(message, report) {

        get("sentinel-status").textContent =
            message;

        get("sentinel-report").textContent =
            report;
    }

    function resetSession() {

        pending?.abort();
        pending = null;

        status(
            "STANDBY",
            "No active device verification session."
        );
    }

    get("sentinel-register").onclick = async () => {

        if (!supported()) {

            status(
                "UNAVAILABLE",
                "Passkeys are not supported here."
            );

            return;
        }

        if (pending) return;

        const request = new AbortController();
        pending = request;

        try {

            const credential =
                await navigator.credentials.create({

                    signal: request.signal,

                    publicKey: {

                        challenge: randomBytes(),

                        rp: {
                            name: "JARVIS X"
                        },

                        user: {

                            id: randomBytes(16),

                            name: "jarvis-local-user",

                            displayName: "JARVIS User"
                        },

                        pubKeyCredParams: [
                            {
                                type: "public-key",
                                alg: -7
                            }
                        ],

                        authenticatorSelection: {

                            authenticatorAttachment:
                                "platform",

                            residentKey: "preferred",

                            userVerification:
                                "required"
                        },

                        timeout: 60000,

                        attestation: "none"
                    }
                });

            if (pending !== request) return;

            if (!credential) {
                throw new Error("No credential returned.");
            }

            localStorage.setItem(
                "jarvis_sentinel_credential",
                encode(credential.rawId)
            );

            status(
                "PASSKEY REGISTERED",
                "Device credential saved. " +
                "Tap Verify Device to test it."
            );

        } catch (error) {

            if (pending !== request) return;

            status(
                "REGISTRATION UNAVAILABLE",
                error.message
            );

        } finally {

            if (pending === request) {
                pending = null;
            }
        }
    };

    get("sentinel-verify").onclick = async () => {

        if (!supported() || pending) return;

        const saved = localStorage.getItem(
            "jarvis_sentinel_credential"
        );

        if (!saved) {

            status(
                "PASSKEY REQUIRED",
                "Register a passkey first."
            );

            return;
        }

        const request = new AbortController();
        pending = request;

        try {

            const challenge = randomBytes();

            const credential =
                await navigator.credentials.get({

                    signal: request.signal,

                    publicKey: {

                        challenge: challenge,

                        allowCredentials: [
                            {
                                type: "public-key",
                                id: decode(saved)
                            }
                        ],

                        userVerification: "required",

                        timeout: 60000
                    }
                });

            if (pending !== request) return;

            if (
                !credential ||
                encode(credential.rawId) !== saved
            ) {
                throw new Error(
                    "Credential does not match."
                );
            }

            status(
                "DEVICE PROMPT COMPLETED",

                "The browser returned the registered " +
                "credential.\n\n" +

                "Server-side signature verification: " +
                "Not implemented.\n\n" +

                "Secure owner authentication: " +
                "Not established."
            );

        } catch (error) {

            if (pending !== request) return;

            status(
                "VERIFICATION INCOMPLETE",
                error.message
            );

        } finally {

            if (pending === request) {
                pending = null;
            }
        }
    };

    get("sentinel-reset").onclick =
        resetSession;

    get("stop").addEventListener(
        "click",
        resetSession
    );

    document.addEventListener(
        "visibilitychange",
        () => {

            if (document.hidden) {
                resetSession();
            }
        }
    );

    status(
        supported()
            ? "SENTINEL STANDBY"
            : "PASSKEYS UNAVAILABLE",

        "Secure context: " +
        (window.isSecureContext ? "YES" : "NO") +

        "\nDevice verification support: " +
        (supported() ? "YES" : "NO") +

        "\nSecure application lock: NOT IMPLEMENTED"
    );

})();
