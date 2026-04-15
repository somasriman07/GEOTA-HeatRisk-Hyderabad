window.NN_ARCHITECTURE = {
  modelName: "RQ1 Spatial Temperature Predictor",
  version: "2.0",
  architectureFile: "nn-architecture.js",
  documentationFile: "NN_ARCHITECTURE.md",
  inputFeatures: [
    "Latitude",
    "Longitude",
    "Latitude^2",
    "Longitude^2",
    "Latitude x Longitude",
  ],
  layerSizes: [5, 16, 8, 1],
  hiddenActivation: "tanh",
  outputActivation: "linear",
  learningRate: 0.03,
  epochs: 6500,
  seed: 42,
};
