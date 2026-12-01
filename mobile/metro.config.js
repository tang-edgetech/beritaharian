// Metro setup so the app can use the shared TypeScript client in ../packages/api-client
// (installed as "file:../packages/api-client", which npm links into node_modules).
// The app keeps its own node_modules: it is not part of the root npm workspaces,
// because React Native needs different React versions from the Next.js apps.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const sharedClient = path.resolve(projectRoot, "../packages/api-client");

const config = getDefaultConfig(projectRoot);

// watch the shared package so edits there reload the app
config.watchFolders = [...(config.watchFolders ?? []), sharedClient];

// resolve packages (react, etc.) from this app first, before the repo root's node_modules (the Next apps use other React versions).
// Symlinked packages like @cendol/api-client are followed by default.
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, "node_modules")];

module.exports = config;
