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
  showRawLogsTrain: boolean;

  predictResponseObj: any | null;
  deployResponseObj: any | null;
  batchPredictObj: any | null;
  trainResponseObj: any | null;

  // DFlow: Train Experiment Variables

  isTrainingModel: boolean;
  trainCsvFile: File | null;
  trainModelType: string;
  trainExperimentName: string;
  trainModelName: string;
  trainConfigJson: string;
  trainResult: string;

  // DFlow: Experiments List Variables

  experimentsList: Experiment[]; // Array to store experiments
  isLoadingExperiments: boolean;
  isDeletingExperiment: boolean;
  experimentsMessage: string;
  selectedExperimentName: string | null;
  selectedExperimentRuns: any[];
  isLoadingRuns: boolean;
  showRunsHistory: boolean;
  selectedRunId: string | null;
  showEvolutionCharts: boolean;
  filterStartYear: number | null;
  filterEndYear: number | null;
  hiddenYears: number[];
}

export interface Experiment {
  experiment_id: string;
  experiment_name?: string;
  [key: string]: any;
}

export interface ExperimentsResponse {
  experiments?: Record<string, any>;
  [key: string]: any;
}
