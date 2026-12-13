
if (typeof document === "undefined") {

    self.onmessage = async event => {

        try {

            const { pipeline, env, RawImage } =
                await import(
                    "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1"
                );

            env.allowLocalModels = false;
            env.useBrowserCache = true;
            env.backends.onnx.wasm.numThreads = 1;

            const classifier = await pipeline(
                "image-classification",
                "onnx-community/mobilenet_v2_1.0_224",
                {
                    device: "wasm",
                    dtype: "q8",

                    progress_callback: data => {

                        if (data.status === "progress") {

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

            self.postMessage({
                type: "analyzing"
            });

            const started = performance.now();

            const image = new RawImage(
                new Uint8ClampedArray(event.data.pixels),
                event.data.width,
                event.data.height,
                4
            );

            const predictions = await classifier(
                image,
                { top_k: 5 }
            );

            self.postMessage({
                type: "result",
                predictions: predictions,
                seconds:
                    (performance.now() - started) / 1000
            });

        } catch (error) {

            self.postMessage({
                type: "error",
                value: error.message
            });
        }
    };

} else {

    (() => {

        let worker = null;
        let requestID = 0;
        let imageURL = null;
        let scans = 0;

        const section = document.createElement("section");

        section.style.cssText =
            "background:#081c29;" +
            "border:1px solid #256078;" +
            "border-radius:12px;" +
            "padding:15px;margin:15px 0;";

        section.innerHTML = `

            <h3 style="color:#51deff">
                AI VISION 1.0
            </h3>

            <p id="ai-vision-status"
                style="color:#51deff;">
                OPTICAL INTELLIGENCE STANDBY
            </p>

            <input type="file"
                id="ai-vision-file"
                accept="image/*"
                style="width:100%;margin-bottom:12px;">

            <img id="ai-vision-preview"
                hidden
                alt="Selected image"
                style="width:100%;
                border-radius:10px;
                border:1px solid #51deff;">

            <button id="ai-vision-analyze"
                style="width:100%;margin-top:10px;">
                ANALYZE IMAGE
            </button>

            <button id="ai-vision-camera"
                style="width:100%;margin-top:10px;">
                ANALYZE CAMERA FRAME
            </button>

            <div id="ai-vision-results"
                style="text-align:left;
                font-size:13px;
                line-height:1.8;
                margin-top:15px;">
                Select an image to begin.
            </div>

            <button id="ai-vision-clear"
                style="width:100%;margin-top:10px;">
                CLEAR IMAGE
            </button>

            <p style="font-size:11px;color:#6296ad;">
                AI predictions may be incorrect.
                Do not use for identity recognition
                or safety-critical decisions.
            </p>
        `;

        document.getElementById("stop").before(section);

        const get = id => document.getElementById(id);

        const preview = get("ai-vision-preview");
        const fileInput = get("ai-vision-file");
        const status = get("ai-vision-status");
        const results = get("ai-vision-results");

        function stopVision() {

            requestID++;

            worker?.terminate();
            worker = null;

            status.textContent =
                "OPTICAL INTELLIGENCE STANDBY";
        }

        function clearImage() {

            stopVision();

            if (imageURL) {
                URL.revokeObjectURL(imageURL);
                imageURL = null;
            }

            preview.removeAttribute("src");
            preview.hidden = true;

            fileInput.value = "";

            results.textContent = "Image cleared.";
        }

        fileInput.onchange = () => {

            stopVision();

            const file = fileInput.files[0];

            if (!file) return;

            if (imageURL) {
                URL.revokeObjectURL(imageURL);
            }

            imageURL = URL.createObjectURL(file);

            preview.src = imageURL;
            preview.hidden = false;

            results.textContent =
                "Image selected. Tap Analyze Image.";
        };

        function analyze(source, width, height) {

            stopVision();

            const request = requestID;

            if (!width || !height) {

                results.textContent =
                    "No valid image available.";

                return;
            }

            const scale = Math.min(
                1,
                512 / Math.max(width, height)
            );

            const canvas =
                document.createElement("canvas");

            canvas.width =
                Math.max(1, Math.round(width * scale));

            canvas.height =
                Math.max(1, Math.round(height * scale));

            const context = canvas.getContext("2d");

            context.drawImage(
                source,
                0,
                0,
                canvas.width,
                canvas.height
            );

            const pixels = context.getImageData(
                0,
                0,
                canvas.width,
                canvas.height
            );

            status.textContent =
                "INITIALIZING VISION ENGINE";

            results.textContent =
                "Preparing image classification...";

            try {

                worker = new Worker(
                    "./vision.js",
                    { type: "module" }
                );

                worker.onmessage = event => {

                    if (request !== requestID) return;

                    const data = event.data;

                    if (data.type === "progress") {

                        status.textContent =
                            "DOWNLOADING VISION MODEL: " +
                            data.value + "%";

                    } else if (
                        data.type === "analyzing"
                    ) {

                        status.textContent =
                            "ANALYZING IMAGE";

                    } else if (data.type === "result") {

                        scans++;

                        results.replaceChildren();

                        data.predictions.forEach(item => {

                            const label =
                                document.createElement("p");

                            label.textContent =
                                item.label + " — " +
                                (item.score * 100)
                                    .toFixed(1) + "%";

                            const bar =
                                document.createElement(
                                    "progress"
                                );

                            bar.max = 1;
                            bar.value = item.score;
                            bar.style.width = "100%";

                            results.append(label, bar);
                        });

                        const report =
                            document.createElement("p");

                        report.textContent =
                            "Analysis time: " +
                            data.seconds.toFixed(2) +
                            " seconds | Session scans: " +
                            scans;

                        results.appendChild(report);

                        stopVision();

                        status.textContent =
                            "ANALYSIS COMPLETE";

                    } else if (data.type === "error") {

                        stopVision();

                        results.textContent =
                            "Vision error: " + data.value;
                    }
                };

                worker.onerror = () => {

                    if (request !== requestID) return;

                    stopVision();

                    results.textContent =
                        "Unable to initialize vision engine.";
                };

                worker.postMessage({
                    pixels: pixels.data.buffer,
                    width: canvas.width,
                    height: canvas.height
                }, [pixels.data.buffer]);

            } catch (error) {

                stopVision();

                results.textContent =
                    "Vision unavailable: " + error.message;
            }
        }

        get("ai-vision-analyze").onclick = () => {

            if (
                !preview.complete ||
                !preview.naturalWidth
            ) {

                results.textContent =
                    "Select an image first.";

                return;
            }

            analyze(
                preview,
                preview.naturalWidth,
                preview.naturalHeight
            );
        };

        get("ai-vision-camera").onclick = () => {

            const video = get("vision-camera");

            if (
                !video?.srcObject ||
                !video.videoWidth ||
                !video.srcObject.getVideoTracks()
                    .some(track =>
                        track.readyState === "live"
                    )
            ) {

                results.textContent =
                    "Start the existing camera first.";

                return;
            }

            analyze(
                video,
                video.videoWidth,
                video.videoHeight
            );
        };

        get("ai-vision-clear").onclick = clearImage;

        get("stop").addEventListener(
            "click",
            clearImage
        );

        window.addEventListener(
            "pagehide",
            clearImage
        );

    })();
}
