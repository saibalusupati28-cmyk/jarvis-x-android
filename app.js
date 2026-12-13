if (typeof document === "undefined") {

    let generator = null;

    self.onmessage = async (event) => {
        try {

            if (!generator) {

                const { pipeline, env } = await import(
                    "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1"
                );

                env.allowLocalModels = false;
                env.useBrowserCache = true;
                env.backends.onnx.wasm.numThreads = 1;

                generator = await pipeline(
                    "text-generation",
                    "onnx-community/SmolLM2-360M-Instruct-ONNX",
                    {
                        device: "wasm",
                        dtype: "q8",

                        progress_callback: (data) => {

                            if (
                                data.status === "progress" &&
                                data.file?.endsWith(".onnx")
                            ) {
                                self.postMessage({
                                    type: "progress",
                                    value: Math.round(
                                        data.progress || 0
                                    )
                                });
                            }
                        }
                    }
                );
            }

            self.postMessage({
                type: "thinking"
            });

            const result = await generator(
                event.data.messages,
                {
                    max_new_tokens: 96,
                    do_sample: false,
                    return_full_text: false
                }
            );

            const output = result[0].generated_text;

            const answer = typeof output === "string"
                ? output
                : output.at(-1)?.content;

            self.postMessage({
                type: "answer",
                value: answer || "No response generated."
            });

        } catch (error) {

            self.postMessage({
                type: "error",
                value: error.message
            });

        }
    };

} else {

    let brain = null;
    let busy = false;
    let conversation = [];
    let lastQuestion = "";

    function initializeBrain() {

        brain = new Worker(
            "./app.js",
            { type: "module" }
        );

        brain.onmessage = (event) => {

            const data = event.data;

            if (data.type === "progress") {

                $("response").textContent =
                    "Downloading AI model: " +
                    data.value + "%";

                setStatus("INITIALIZING");

            } else if (data.type === "thinking") {

                $("response").textContent =
                    "Analyzing your request...";

                setStatus("THINKING");

            } else if (data.type === "answer") {

                busy = false;

                conversation.push({
                    role: "user",
                    content: lastQuestion
                });

                conversation.push({
                    role: "assistant",
                    content: data.value
                });

                conversation = conversation.slice(-6);

                respond(data.value);

            } else if (data.type === "error") {

                busy = false;

                $("response").textContent =
                    "AI engine error: " + data.value;

                setStatus("STANDBY");
            }
        };

        brain.onerror = () => {

            busy = false;

            $("response").textContent =
                "Unable to start the AI engine.";

            setStatus("STANDBY");

            brain?.terminate();
            brain = null;
        };
    }

    window.askAI = function (question) {

        if (busy) {
            return;
        }

        busy = true;
        lastQuestion = question.slice(0, 1000);

        $("response").textContent =
            "Initializing neural intelligence...";

        setStatus("THINKING");

        try {

            if (!brain) {
                initializeBrain();
            }

            brain.postMessage({
                messages: [
                    {
                        role: "system",
                        content:
                            "You are JARVIS X Ultimate Fusion, " +
                            "a helpful personal AI assistant. " +
                            "Be concise, accurate and safe. " +
                            "Admit uncertainty. Never claim to " +
                            "control devices unless a real " +
                            "function has performed the action."
                    },
                    ...conversation,
                    {
                        role: "user",
                        content: lastQuestion
                    }
                ]
            });

        } catch (error) {

            busy = false;

            $("response").textContent =
                "AI initialization failed: " +
                error.message;

            setStatus("STANDBY");
        }
    };

    $("stop").addEventListener("click", () => {

        if (brain) {
            brain.terminate();
            brain = null;
        }

        busy = false;

        setStatus("STANDBY");

        $("response").textContent =
            "All active AI and voice operations stopped.";
    });
}