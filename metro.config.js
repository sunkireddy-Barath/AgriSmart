const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Exclude large files and data directories from bundling
config.resolver.blockList = [
    // Exclude large ML model files
    /.*\.pkl$/,
    /.*\.h5$/,
    /.*\.model$/,
    /.*\.onnx$/,
    /.*\.pt$/,
    /.*\.pth$/,
    /.*\.pb$/,
    /.*\.tflite$/,
    // Exclude large data files
    /.*\.csv$/,
    /.*\.parquet$/,
    // Exclude backend directories from bundling
    /gemini-backend\/.*/,
    /ml_server\/.*/,
    /gemini-proxy\/.*/,
];

// Reduce bundle size by excluding unnecessary asset extensions
config.resolver.assetExts = config.resolver.assetExts.filter(
    ext => !['pkl', 'h5', 'model', 'csv', 'parquet', 'sql'].includes(ext)
);

module.exports = config;
