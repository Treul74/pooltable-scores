const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Add support for WASM files (needed for expo-sqlite on web)
config.resolver.assetExts.push('wasm');

module.exports = config;
