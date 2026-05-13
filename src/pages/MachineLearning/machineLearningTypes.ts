import { SceneObjectState } from '@grafana/scenes';

// Defines the shape of the state for our Machine Learning Scene, including API health status
export interface MachineLearningSceneState extends SceneObjectState {
  loading: boolean;
  isRunningModel: boolean;
  predictionResult: string | null;

  apiStatus: 'connected' | 'disconnected' | 'loading'; // variable to track API health
  availableModels: string[]; // Array to store model names
  selectedModel: string | null; // Currently selected model from the dropdown
  inputData: string; // JSON string provided by the user for prediction

  isDeployingModel: boolean; // Optional flag to indicate if a model is being deployed
  deployModelName: string; // Optional name of the model being deployed
  deployVersion: string; // Optional version of the model being deployed
  operationId: string; // Optional ID for tracking long-running operations
  deployResult: string; // Optional result message for deployment operations

  isBatchPredicting: boolean;
  batchInputData: string;
  batchPredictionResult: string | null;

  showRawLogsPredict: boolean;
  showRawLogsDeploy: boolean;
  showRawLogsBatch: boolean;

  predictResponseObj: any | null;
  deployResponseObj: any | null;
  batchPredictObj: any | null;
}