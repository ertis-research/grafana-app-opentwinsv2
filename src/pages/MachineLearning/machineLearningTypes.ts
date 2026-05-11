import { SceneObjectState } from '@grafana/scenes';

// Defines the shape of the state for our Machine Learning Scene, including API health status
export interface MachineLearningSceneState extends SceneObjectState {
  loading: boolean;
  isRunningModel: boolean;
  predictionResult: string | null;
  apiStatus: 'connected' | 'disconnected' | 'loading'; // New state variable to track API health
  availableModels: string[]; // Array to store model names
  selectedModel: string | null; // Currently selected model from the dropdown
  inputData: string; // JSON string provided by the user for prediction
  
}