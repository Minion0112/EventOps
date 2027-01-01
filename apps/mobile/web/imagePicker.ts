/** Browser version of the parts of `expo-image-picker` this app uses. */

/** Longest side of an uploaded photo, in pixels. */
const MAX_SIZE = 2000;

export const MediaTypeOptions = { Images: "Images" };

// The browser asks by itself when the camera opens.
export const requestCameraPermissionsAsync = async () => ({ granted: true });

export const launchCameraAsync = (options: { quality: number }) =>
  pick(options.quality, true);

export const launchImageLibraryAsync = (options: { quality: number }) =>
  pick(options.quality, false);

async function pick(quality: number, useCamera: boolean) {
  const file = await chooseFile(useCamera);
  if (!file) return { canceled: true as const, assets: null };

  const photo = await shrink(file, quality);
  return {
    canceled: false as const,
    assets: [{ uri: URL.createObjectURL(photo), mimeType: photo.type }],
  };
}

function chooseFile(useCamera: boolean): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    if (useCamera) input.capture = "environment";

    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

/** Make a photo smaller, so it uploads quickly on a venue's network. */
async function shrink(file: File, quality: number): Promise<Blob> {
  const image = new Image();
  image.src = URL.createObjectURL(file);

  try {
    await image.decode();
  } catch {
    throw new Error("This photo can't be opened. Choose a different one.");
  } finally {
    URL.revokeObjectURL(image.src);
  }

  const scale = Math.min(
    1,
    MAX_SIZE / Math.max(image.naturalWidth, image.naturalHeight),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("The photo can't be prepared.")),
      "image/jpeg",
      quality,
    );
  });
}
