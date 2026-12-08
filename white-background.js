const catalogPhotoBackground = (() => {
  const modelId = "onnx-community/BiRefNet_lite-ONNX";
  const cache = new Map();
  let modelPromise;
  let queue = Promise.resolve();

  function loadModel() {
    modelPromise ??= import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1")
      .then(async ({ AutoModel, AutoProcessor, RawImage, env }) => {
        env.allowLocalModels = false;
        env.backends.onnx.wasm.numThreads = 1;
        const [model, processor] = await Promise.all([
          AutoModel.from_pretrained(modelId, { device: "wasm", dtype: "fp32" }),
          AutoProcessor.from_pretrained(modelId)
        ]);
        return { model, processor, RawImage };
      });
    return modelPromise;
  }

  async function makeWhiteBackground(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error("Photo could not be fetched");
    const blob = await response.blob();
    const { model, processor, RawImage } = await loadModel();
    let input = await RawImage.fromBlob(blob);
    const scale = Math.min(1, 960 / Math.max(input.width, input.height));
    if (scale < 1) {
      input = await input.resize(Math.max(1, Math.round(input.width * scale)), Math.max(1, Math.round(input.height * scale)));
    }

    const { pixel_values } = await processor(input);
    const { output_image } = await model({ input_image: pixel_values });
    const mask = await RawImage.fromTensor(output_image[0].sigmoid().mul(255).to("uint8"))
      .resize(input.width, input.height);

    const canvas = document.createElement("canvas");
    canvas.width = input.width;
    canvas.height = input.height;
    const context = canvas.getContext("2d", { alpha: false });
    const pixels = input.rgba().data;
    const matte = mask.grayscale().data;
    const result = context.createImageData(input.width, input.height);
    for (let index = 0; index < matte.length; index++) {
      const offset = index * 4;
      const opacity = matte[index] / 255;
      for (let channel = 0; channel < 3; channel++) {
        result.data[offset + channel] = pixels[offset + channel] * opacity + 255 * (1 - opacity);
      }
      result.data[offset + 3] = 255;
    }
    context.putImageData(result, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.9);
  }

  async function updatePhoto(image) {
    if (!image.isConnected) return;
    const original = image.getAttribute("src");
    let processed = cache.get(original);
    if (!processed) {
      processed = await makeWhiteBackground(original);
      cache.set(original, processed);
      if (cache.size > 32) cache.delete(cache.keys().next().value);
    }
    if (!image.isConnected) return;
    image.src = processed;
    const credit = image.closest(".car-card").querySelector(".car-card__photo-credit");
    if (credit) credit.append(" · Fon ağ rəngə dəyişdirilib");
  }

  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      queue = queue.then(() => updatePhoto(target)).catch(() => {
        // Keep the original photo if its source or the segmentation model is unavailable.
      });
    }
  });

  return {
    observe(grid) {
      observer.disconnect();
      grid.querySelectorAll(".car-card__img[data-catalog-photo]").forEach((image) => observer.observe(image));
    }
  };
})();
