// metro.config.js — needed for pnpm monorepo workspace package resolution
// Adds repo root to watchFolders so Metro can find @expense-tally/core
const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

const config = getDefaultConfig(__dirname)

// Include the monorepo root so Metro resolves workspace packages
// Spread Expo's defaults so we add to (not replace) them
config.watchFolders = [...config.watchFolders, path.resolve(__dirname, '../..')]

module.exports = config
