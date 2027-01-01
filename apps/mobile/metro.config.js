const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Browser versions of packages that only work in the phone apps, or need extra
// steps in a browser. Android and iOS use the real packages.
const WEB_VERSIONS = {
  "@livekit/react-native": "web/audioSession.ts",
  "livekit-client": "web/livekitClient.ts",
  "expo-image-picker": "web/imagePicker.ts",
  "expo-modules-core": "web/nativeModules.ts",
};
const webFolder = path.join(__dirname, "web");

const defaultResolver = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const replacement = platform === "web" && WEB_VERSIONS[moduleName];
  const importer = context.originModulePath;

  // Only for this app's own code. Packages, and the replacements themselves,
  // import the real ones.
  if (
    replacement &&
    !importer.includes("node_modules") &&
    !importer.startsWith(webFolder)
  ) {
    return { type: "sourceFile", filePath: path.join(__dirname, replacement) };
  }
  return (defaultResolver ?? context.resolveRequest)(
    context,
    moduleName,
    platform,
  );
};

module.exports = config;
