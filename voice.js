
(() => {

    const get = id => document.getElementById(id);

    let conversationMode = false;
    let speechID = 0;
    let originalVolume = null;

    const section = document.createElement("section");

    section.style.cssText =
        "background:#081c29;" +
        "border:1px solid #256078;" +
        "border-radius:12px;" +
        "padding:15px;margin:15px 0;";

    section.innerHTML = `
        <h3 style="color:#51deff">
            VOICE ENGINE 3.0
        </h3>

        <p id="voice-status" style="color:#51deff;">
            ACOUSTIC SYSTEM READY
        </p>

        <p>SELECT DEVICE VOICE</p>

        <select id="voice-model"
            style="width:100%;padding:12px;
            color:#51deff;background:#020910;
            border:1px solid #256078;
            border-radius:8px;">
        </select>

        <p>SPEECH SPEED</p>

        <input id="voice-speed"
            type="range"
            min="0.6"
            max="1.4"
            step="0.05"
            value="0.95"
            style="width:100%;">

        <p id="speed-value">0.95x</p>

        <p>VOICE PITCH</p>

        <input id="voice-pitch"
            type="range"
            min="0.5"
            max="1.5"
            step="0.05"
            value="0.85"
            style="width:100%;">

        <p id="pitch-value">0.85</p>

        <button id="voice-test"
            style="width:100%;margin-top:12px;">
            TEST VOICE
        </button>

        <button id="voice-conversation"
            style="width:100%;margin-top:12px;">
            START CONVERSATION
        </button>

        <p style="font-size:11px;color:#6296ad;">
            Microphone access requires permission.
            Speech recognition may use an online service.
            Listening stops when the app is hidden.
        </p>
    `;

    get("stop").before(section);

    function language() {

        return get("voice-language")?.value
            || "en-IN";
    }

    function loadVoices() {

        if (!window.speechSynthesis) return;

        const select = get("voice-model");
        const selected = select.value;

        select.replaceChildren();

        select.add(new Option(
            "Automatic voice selection",
            ""
        ));

        const prefix = language().split("-")[0];

        speechSynthesis.getVoices()
            .filter(voice =>
                voice.lang.toLowerCase()
                    .startsWith(prefix)
            )
            .forEach(voice => {

                select.add(new Option(
                    voice.name + " (" +
                    voice.lang + ")",
                    voice.voiceURI
                ));
            });

        if (
            Array.from(select.options)
                .some(option =>
                    option.value === selected
                )
        ) {
            select.value = selected;
        }
    }

    if (window.speechSynthesis) {

        loadVoices();

        speechSynthesis.addEventListener(
            "voiceschanged",
            loadVoices
        );
    }

    get("voice-language")?.addEventListener(
        "change",
        loadVoices
    );

    get("voice-speed").oninput = () => {

        get("speed-value").textContent =
            get("voice-speed").value + "x";
    };

    get("voice-pitch").oninput = () => {

        get("pitch-value").textContent =
            get("voice-pitch").value;
    };

    function reduceMusic() {

        const music = get("background-music");

        if (!music || music.paused) return;

        if (originalVolume === null) {

            originalVolume = music.volume;
        }

        music.volume = originalVolume * 0.2;
    }

    function restoreMusic() {

        const music = get("background-music");

        if (music && originalVolume !== null) {

            music.volume = originalVolume;
        }

        originalVolume = null;
    }

    function endConversation() {

        conversationMode = false;
        speechID++;

        if (recognition) {

            const active = recognition;

            recognition = null;

            active.abort();
        }

        window.speechSynthesis?.cancel();

        restoreMusic();

        get("voice-conversation").textContent =
            "START CONVERSATION";

        get("voice-status").textContent =
            "ACOUSTIC SYSTEM STANDBY";

        setStatus("STANDBY");
    }

    function startListening() {

        if (document.hidden || recognition) return;

        const Recognition =
            window.SpeechRecognition ||
            window.webkitSpeechRecognition;

        if (!Recognition) {

            endConversation();

            get("voice-status").textContent =
                "Speech recognition unavailable.";

            return;
        }

        window.speechSynthesis?.cancel();

        reduceMusic();

        const active = new Recognition();

        recognition = active;

        active.lang = language();
        active.continuous = false;
        active.interimResults = false;

        let transcript = "";
        let failed = false;

        active.onstart = () => {

            if (recognition !== active) return;

            setStatus("LISTENING");

            get("voice-status").textContent =
                "LISTENING TO YOUR COMMAND";

            get("response").textContent =
                "Listening...";
        };

        active.onresult = event => {

            if (recognition !== active) return;

            transcript =
                event.results[0][0].transcript.trim();
        };

        active.onerror = event => {

            if (recognition !== active) return;

            failed = true;

            get("response").textContent =
                "Voice recognition: " + event.error;
        };

        active.onend = () => {

            if (recognition !== active) return;

            recognition = null;

            if (
                failed ||
                !transcript ||
                document.hidden
            ) {

                endConversation();
                return;
            }

            get("voice-status").textContent =
                "COMMAND RECEIVED";

            setStatus("THINKING");

            get("command").value = transcript;

            window.executeCommand();
        };

        try {

            active.start();

        } catch (error) {

            recognition = null;

            endConversation();

            get("response").textContent =
                error.message;
        }
    }

    window.respond = function(message) {

        const text = String(message);

        get("response").textContent = text;

        const id = ++speechID;

        if (
            !voiceEnabled ||
            !window.speechSynthesis ||
            document.hidden
        ) {

            endConversation();
            return;
        }

        speechSynthesis.cancel();

        reduceMusic();

        const speech =
            new SpeechSynthesisUtterance(text);

        speech.lang = language();

        speech.rate =
            Number(get("voice-speed").value);

        speech.pitch =
            Number(get("voice-pitch").value);

        const selected =
            speechSynthesis.getVoices().find(
                voice =>
                    voice.voiceURI ===
                    get("voice-model").value
            );

        if (selected) {

            speech.voice = selected;
        }

        speech.onstart = () => {

            if (id !== speechID) return;

            setStatus("SPEAKING");

            get("voice-status").textContent =
                "JARVIS SPEAKING";
        };

        speech.onend = () => {

            if (id !== speechID) return;

            if (
                conversationMode &&
                !document.hidden
            ) {

                startListening();

            } else {

                restoreMusic();

                setStatus("STANDBY");

                get("voice-status").textContent =
                    "ACOUSTIC SYSTEM READY";
            }
        };

        speech.onerror = () => {

            if (id !== speechID) return;

            endConversation();

            get("voice-status").textContent =
                "Speech output unavailable.";
        };

        speechSynthesis.speak(speech);
    };

    get("mic").onclick = () => {

        if (recognition || conversationMode) {

            endConversation();
            return;
        }

        startListening();
    };

    get("voice-conversation").onclick = () => {

        if (conversationMode) {

            endConversation();
            return;
        }

        if (
            recognition ||
            get("mic").disabled
        ) {

            get("voice-status").textContent =
                "Stop other listening modes first.";

            return;
        }

        if (!voiceEnabled) {

            get("voice-status").textContent =
                "Enable voice output in Settings.";

            return;
        }

        conversationMode = true;

        get("voice-conversation").textContent =
            "END CONVERSATION";

        startListening();
    };

    get("voice-test").onclick = () => {

        endConversation();

        const samples = {

            "en-IN":
                "Hello. I am Jarvis X. " +
                "All systems are standing by.",

            "te-IN":
                "నమస్కారం. నేను జార్విస్. " +
                "మీకు ఎలా సహాయం చేయగలను?",

            "hi-IN":
                "नमस्ते। मैं जार्विस हूँ। " +
                "मैं आपकी कैसे मदद कर सकता हूँ?"
        };

        window.respond(
            samples[language()] || samples["en-IN"]
        );
    };

    get("stop").addEventListener(
        "click",
        endConversation
    );

    document.addEventListener(
        "visibilitychange",
        () => {

            if (document.hidden) {

                endConversation();
            }
        }
    );

    window.addEventListener(
        "pagehide",
        endConversation
    );

})();
