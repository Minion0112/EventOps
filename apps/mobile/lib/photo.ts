import { randomUUID } from "expo-crypto";
import { requireOptionalNativeModule } from "expo-modules-core";

import { toError } from "./errors";
import { supabase } from "./supabase";

const BUCKET = "task-photos";

/** How long a link to a photo works for, in seconds. */
const LINK_LIFETIME = 60 * 60;

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

export interface PickedPhoto {
  uri: string;
  mimeType: string;
}

/** Take or choose a photo. Returns null if the user backs out. */
export async function pickPhoto(
  source: "camera" | "library",
): Promise<PickedPhoto | null> {
  if (!requireOptionalNativeModule("ExponentImagePicker")) {
    throw new Error("Install the latest version of the app to add photos.");
  }
  const ImagePicker: typeof import("expo-image-picker") = require("expo-image-picker");

  if (source === "camera") {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) {
      throw new Error("Allow camera access for Event Ops in your phone's settings.");
    }
  }

  const options = {
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    // Compressed, so photos upload quickly on a venue's network.
    quality: 0.5,
  };
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);

  if (result.canceled) return null;

  const { uri, mimeType = "image/jpeg" } = result.assets[0];
  if (!EXTENSIONS[mimeType]) {
    throw new Error("Choose a JPEG, PNG, WebP or HEIC photo.");
  }
  return { uri, mimeType };
}

/** Upload a photo for a task and return its path. */
export async function uploadTaskPhoto(
  organisationId: string,
  taskId: string,
  photo: PickedPhoto,
): Promise<string> {
  const path = `${organisationId}/${taskId}/${randomUUID()}.${EXTENSIONS[photo.mimeType]}`;
  const file = await (await fetch(photo.uri)).arrayBuffer();

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: photo.mimeType });

  if (error) throw toError(error);
  return path;
}

/** Remove an upload that was never attached to its task. */
export async function removeUnusedPhoto(path: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) console.warn("Removing an unused photo failed:", error);
}

/** A temporary link to a private photo. */
export async function getPhotoUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, LINK_LIFETIME);

  if (error) throw toError(error);
  return data.signedUrl;
}
