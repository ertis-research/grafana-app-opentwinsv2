import { SceneObjectBase } from '@grafana/scenes';
import { MachineLearningSceneState, Experiment, ExperimentsResponse } from './machineLearningTypes';
import { MachineLearningRender } from './MachineLearningRender';
import { mlService } from '../../services/mlServices';

export class MachineLearningScene extends SceneObjectBase<MachineLearningSceneState> {
  static Component = MachineLearningRender;

  constructor(initialState: Partial<MachineLearningSceneState> = {}) {
    super({
      loading: false,
      isRunningModel: false,
      predictionResult: null,
      // Default API status
      apiStatus: 'loading',
      availableModels: [],
      selectedModel: null,
      inputData: '\n  1.0, 2.0, 3.0\n', // Default example

      isDeployingModel: false,
      deployModelName: '',
      deployVersion: 'latest',
      operationId: '',
      deployResult: '',

      isBatchPredicting: false,
      batchInputData: '  1.0, 2.0, 3.0\n  4.0, 5.0, 6.0\n  7.0, 8.0, 9.0', // Default example
      batchPredictionResult: null,

      showRawLogsPredict: false,
      showRawLogsDeploy: false,
      showRawLogsBatch: false,
      showRawLogsTrain: false,
      predictResponseObj: null,
      deployResponseObj: null,
      batchPredictObj: null,
      trainResponseObj: null,

      // Train experiment form state
      isTrainingModel: false,
      trainCsvFile: null as File | null,
      trainModelType: 'Ludwig',
      trainExperimentName: 'predictive_maintenance',
      trainModelName: 'predictor_v1',
      trainConfigJson: JSON.stringify(
        {
          input_features: [{ name: 'rpm', type: 'numerical' }],
          output_features: [{ name: 'failure', type: 'category' }],
          trainer: { epochs: 10 },
        },
        null,
        2
      ),
      trainResult: '',

      experimentsList: [],
      isLoadingExperiments: false,
      isDeletingExperiment: false,
      experimentsMessage: '',
      selectedExperimentName: null,
      selectedExperimentRuns: [],
      isLoadingRuns: false,
      showRunsHistory: false,
      selectedRunId: null,
      showEvolutionCharts: true,
      filterStartYear: null,
      filterEndYear: null,
      hiddenYears: [],
      ...initialState,
    });

    // Check API health as soon as the plugin starts
    this.checkApiHealth();
    // Fetch the experiments table on initialization
    this.fetchExperiments();
  }

  // UI Handlers
  onToggleLogsPredict = () => this.setState({ showRawLogsPredict: !this.state.showRawLogsPredict });
  onToggleLogsDeploy = () => this.setState({ showRawLogsDeploy: !this.state.showRawLogsDeploy });
  onToggleLogsBatch = () => this.setState({ showRawLogsBatch: !this.state.showRawLogsBatch });
  onToggleLogsTrain = () => this.setState({ showRawLogsTrain: !this.state.showRawLogsTrain });
  onModelChange = (modelName: string) => this.setState({ selectedModel: modelName });
  onInputChange = (data: string) => this.setState({ inputData: data });
  onBatchInputChange = (data: string) => this.setState({ batchInputData: data });

  // Handlers for DFlow UI inputs
  onCsvFileChange = (file: File | null) => this.setState({ trainCsvFile: file });
  onTrainModelTypeChange = (type: string) => this.setState({ trainModelType: type });
  onTrainExperimentNameChange = (name: string) => this.setState({ trainExperimentName: name });
  onTrainModelNameChange = (name: string) => this.setState({ trainModelName: name });
  onTrainConfigJsonChange = (json: string) => this.setState({ trainConfigJson: json });

  // Verifies if the backend is alive using the /healthz endpoint
  checkApiHealth = async () => {
    try {
      await mlService.checkHealth();
      // If request succeeds, API is connected
      this.setState({ apiStatus: 'connected' });
    } catch (error) {
      console.error('Health Check failed:', error);
      this.setState({ apiStatus: 'disconnected' });
    }
  };

  // Fetches available models and populates the dropdown
  fetchModels = async () => {
    // Notify the UI that we are loading data
    this.setState({ isRunningModel: true, predictionResult: 'Fetching models...' });

    try {
      const data = await mlService.listModels();

      // Log the raw response to debug if necessary
      console.log('Raw BentoML Response:', data);

      let modelNames: string[] = [];

      // If the response is the specific BentoML Gateway object
      if (data && typeof data === 'object') {
        // Helper function to extract the correct name property based on the JSON structure
        const extractNames = (arr: any[]) => {
          if (!Array.isArray(arr)) {
            return [];
          }
          return arr.map((m) => {
            // If it's just a string, return it directly
            if (typeof m === 'string') {
              return m;
            }
            // Extract the real model name looking for inferred_model_name, model_slug or name
            return m.inferred_model_name || m.model_slug || m.name || String(m);
          });
        };

        // Extract models from all possible BentoML categories
        const configured = extractNames(data.configured_models);
        const discovered = extractNames(data.discovered_models);
        const recentlyRouted = extractNames(data.recently_routed_models);

        // Combine them all into a single array
        modelNames = [...configured, ...discovered, ...recentlyRouted];

        // Remove duplicate names just in case a model appears in multiple categories
        modelNames = [...new Set(modelNames)];
      }

      // Fallback if the arrays were empty
      if (modelNames.length === 0) {
        modelNames = ['No models found'];
      }

      // Update the UI with the real model names and auto-select the first one
      this.setState({
        isRunningModel: false,
        availableModels: modelNames,
        selectedModel: modelNames[0],
        predictionResult: 'Models loaded successfully. Waiting for execution.',
      });
    } catch (error: any) {
      console.error('Fetch Models Error:', error);

      // Display the error in the result box
      this.setState({
        isRunningModel: false,
        predictionResult: `Error fetching models: ${error.data?.message || String(error)}`,
      });
    }
  };

  //Handlers for UI inputs

  // Executes the prediction against the BentoML gateway
  executePredict = async () => {
    const { selectedModel, inputData, availableModels } = this.state;
    const finalModelName = selectedModel || availableModels[0];

    if (!finalModelName) {
      this.setState({ predictionResult: 'Error: No model selected or available.' });
      return;
    }

    this.setState({ isRunningModel: true, predictionResult: 'Calculating prediction...' });

    let parsedFeatures: number[] = [];
    try {
      parsedFeatures = inputData.split(',').map((s) => {
        const val = parseFloat(s.trim());
        if (isNaN(val)) {
          throw new Error(`"${s.trim()}" no es un número válido.`);
        }
        return val;
      });
    } catch (e: any) {
      this.setState({
        isRunningModel: false,
        predictionResult: `Error de Input: ${e.message}. Usa solo números separados por comas.`,
      });
      return;
    }

    try {
      // Create the EXACT payload expected by the BentoML Gateway
      const payload = { model_name: finalModelName, data: { features: parsedFeatures } };

      // Log the payload to the console so we can visually verify it
      console.log('Sending Payload to BentoML:', payload);

      const data = await mlService.predict(payload);

      // Print the final prediction result from the AI
      this.setState({
        isRunningModel: false,
        predictResponseObj: data, // Guardamos el objeto limpio
        predictionResult: `Prediction Success!\nResult: ${JSON.stringify(data, null, 2)}`,
      });
    } catch (error: any) {
      console.error('Prediction Error:', error);
      const detailedError = error.data?.detail || error.data || String(error);

      this.setState({
        isRunningModel: false,
        predictionResult: `Validation Error Details:\n${JSON.stringify(detailedError, null, 2)}`,
      });
    }
  };

  onDeployModelNameChange = (name: string) => {
    this.setState({ deployModelName: name });
  };

  onDeployVersionChange = (name: string) => {
    this.setState({ deployVersion: name });
  };

  onOperationIdChange = (id: string) => {
    this.setState({ operationId: id });
  };

  deployModel = async () => {
    const { deployModelName, deployVersion } = this.state;
    if (!deployModelName || !deployVersion) {
      this.setState({ deployResult: 'Error: Model name and version are required for deployment.' });
      return;
    }

    this.setState({ isDeployingModel: true, deployResult: 'Deploying model...' });

    try {
      // Constructing the payload required by the Swagger schema
      const payload = {
        model_name: deployModelName,
        model_version: deployVersion || 'latest', // Default to 'latest' if version is not provided
        namespace: '',
        replicas: 1,
        run_id: '',
        tracking_uri: '',
        model_uri: '',
        target_image: '',
        insecure_registry_tls: false,
        deployed_name: '',
        append_date: false,
      };

      const data = await mlService.deployModel(payload);

      const newOpId = data?.operation_id || this.state.operationId;
      this.setState({
        isDeployingModel: false,
        operationId: newOpId,
        deployResponseObj: data,
        deployResult: `Model deployed successfully!\nResponse: ${JSON.stringify(data, null, 2)}`,
      });
    } catch (error: any) {
      console.error('Deployment Error:', error);
      const detailedError = error.data?.detail || error.data || String(error);

      this.setState({
        isDeployingModel: false,
        deployResult: `Deployment Error: ${JSON.stringify(detailedError, null, 2)}`,
      });
    }
  };

  //Check deploy status funtion
  checkDeployStatus = async () => {
    const { operationId } = this.state;
    if (!operationId) {
      this.setState({ deployResult: 'Error: Operation ID is required for checking deployment status.' });
      return;
    }

    this.setState({ isDeployingModel: true, deployResult: 'Checking deployment status...' });
    try {
      const data = await mlService.checkDeployStatus(operationId);

      this.setState({
        isDeployingModel: false,
        deployResponseObj: data,
        deployResult: `Status Response:\nResponse: ${JSON.stringify(data, null, 2)}`,
      });
    } catch (error: any) {
      console.error('Check Deployment Status Error:', error);
      const detailedError = error.data?.detail || error.data || String(error);

      this.setState({
        isDeployingModel: false,
        deployResult: `Status Check Error: ${JSON.stringify(detailedError, null, 2)}`,
      });
    }
  };

  // Executes batch prediction against the BentoML gateway
  executeBatchPredict = async () => {
    const { selectedModel, batchInputData, availableModels } = this.state;
    const finalModelName = selectedModel || availableModels[0];
    if (!finalModelName || !batchInputData) {
      return;
    }

    this.setState({
      isBatchPredicting: true,
      batchPredictObj: null,
      batchPredictionResult: 'Calculating batch prediction...',
    });

    let requestsPayload: any[] = [];

    try {
      const lines = batchInputData.split('\n').filter((l) => l.trim() !== '');
      requestsPayload = lines.map((line, index) => {
        const features = line.split(',').map((s) => {
          const val = parseFloat(s.trim());
          if (isNaN(val)) {
            throw new Error(`Número inválido "${s.trim()}" en la línea ${index + 1}.`);
          }
          return val;
        });
        return { model_name: finalModelName, data: { features: features } };
      });
    } catch (e: any) {
      this.setState({ isBatchPredicting: false, batchPredictionResult: `Error de Input: ${e.message}` });
      return;
    }

    try {
      const payload = { requests: requestsPayload };
      console.log('Sending Batch Payload:', payload); // Log payload for debugging

      const data = await mlService.batchPredict(payload);

      this.setState({
        isBatchPredicting: false,
        batchPredictObj: data,
        batchPredictionResult: `Batch Prediction Result:\nResponse: ${JSON.stringify(data, null, 2)}`,
      });
    } catch (error: any) {
      console.error('Batch Prediction Error:', error);
      const detailedError = error.data?.detail || error.data || String(error);

      this.setState({
        isBatchPredicting: false,
        batchPredictObj: null,
        batchPredictionResult: `Batch Prediction Error: ${JSON.stringify(detailedError, null, 2)}`,
      });
    }
  };

  // Experiment management functions (DFlow)

  // Triggers the asynchronous training in Kubernetes via DFlow
  executeTrainExperiment = async () => {
    const { trainCsvFile, trainModelType, trainExperimentName, trainModelName, trainConfigJson } = this.state;

    if (!trainCsvFile) {
      this.setState({ trainResult: 'Error: You must select a CSV file to train.' });
      return;
    }

    try {
      JSON.parse(trainConfigJson);
    } catch (e) {
      this.setState({ trainResult: 'Error: The Config JSON field does not have a valid JSON format.' });
      return;
    }

    this.setState({ isTrainingModel: true, trainResult: 'Uploading dataset and initializing K8s cluster...' });

    try {
      // 1. Use the browser's native FormData object
      const formData = new FormData();

      // 2. Append the file ensuring it's a native Blob (essential for FastAPI)
      // If trainCsvFile is of type File, this will work perfectly.
      formData.append('csv_file', trainCsvFile, trainCsvFile.name);

      // 3. Append the rest of the fields exactly as Python expects them
      formData.append('model_type', trainModelType);
      formData.append('experiment_name', trainExperimentName);
      formData.append('model_name', trainModelName);
      formData.append('config_json', trainConfigJson);
      formData.append('dependencies', '[]'); // Careful: FastAPI in your Python code expects "dependencies", not "dependencies_json"

      // 4. Send the payload to the backend service
      const data = await mlService.createExperiment(formData);

      this.setState({
        isTrainingModel: false,
        trainResponseObj: data,
        trainResult: `Job successfully created in Kubernetes!\nExperiment ID: ${data.experiment_id || 'Generated'}\nStatus: ${data.details?.status || 'Pending'}`,
      });

      // Refresh the experiments list automatically so the new job appears in the table
      this.fetchExperiments();
    } catch (error: any) {
      console.error('DFlow Training Error:', error);

      // Attempt to parse the specific FastAPI validation error
      let errorMessage = String(error);
      if (error.message && error.message.includes('Error 422')) {
        errorMessage =
          'Validation Error: Some fields are missing or incorrectly formatted. Check the console for details.';
      } else if (error.data?.detail) {
        errorMessage = JSON.stringify(error.data.detail, null, 2);
      }

      this.setState({
        isTrainingModel: false,
        trainResult: `DFlow Error:\n${errorMessage}`,
      });
    }
  };
  // Fetches the list of all experiments from both local tracking and MLflow history
  fetchExperiments = async () => {
    this.setState({
      isLoadingExperiments: true,
      experimentsMessage: 'Fetching experiments list...',
    });

    try {
      const data: ExperimentsResponse = await mlService.getExperiments();

      // We transform the Python dictionary into a React-friendly Array
      let formattedList: Experiment[] = [];

      // Check if data follows the expected format: {"experiments": { "id": {...} }}
      if (data && data.experiments && typeof data.experiments === 'object') {
        formattedList = Object.entries(data.experiments).map(([key, val]: [string, any]) => ({
          experiment_id: key,
          ...val,
        }));
      } else if (Array.isArray(data)) {
        // Fallback in case the API returns an array directly
        formattedList = data;
      }

      this.setState({
        isLoadingExperiments: false,
        experimentsList: formattedList,
        experimentsMessage: 'Experiments list updated successfully.',
      });
    } catch (error: any) {
      console.error('Fetch Experiments Error:', error);
      const detailedError = error.data?.detail || error.data || String(error);

      this.setState({
        isLoadingExperiments: false,
        experimentsMessage: `Error fetching experiments: ${JSON.stringify(detailedError)}`,
      });
    }
  };

  // Deletes a specific experiment and refreshes the table
  executeDeleteExperiment = async (experimentName: string) => {
    // Native browser security confirmation (optional but recommended)
    if (!window.confirm(`Are you sure you want to delete experiment "${experimentName}"?`)) {
      return;
    }

    this.setState({
      isDeletingExperiment: true,
      experimentsMessage: `Deleting experiment "${experimentName}"...`,
    });

    try {
      await mlService.deleteExperiment(experimentName);

      this.setState({
        isDeletingExperiment: false,
        experimentsMessage: `Experiment "${experimentName}" deleted successfully.`,
      });

      // Automatically refresh the list after deletion
      this.fetchExperiments();
    } catch (error: any) {
      console.error('Delete Experiment Error:', error);
      const detailedError = error.data?.detail || error.data || String(error);

      this.setState({
        isDeletingExperiment: false,
        experimentsMessage: `Error deleting experiment: ${JSON.stringify(detailedError)}`,
      });
    }
  };

  // Fetches runs for a specific experiment from MLflow
  fetchRuns = async (experimentName: string) => {
    this.setState({
      isLoadingRuns: true,
      selectedExperimentName: experimentName,
      selectedExperimentRuns: [],
      showRunsHistory: false,
    });

    try {
      const data = await mlService.getRuns(experimentName);
      const runs = data.runs || [];

      this.setState({
        isLoadingRuns: false,
        selectedExperimentRuns: runs,
        experimentsMessage: `Loaded ${runs.length} runs for experiment "${experimentName}"`,
      });
    } catch (error: any) {
      console.error('Fetch Runs Error:', error);
      const detailedError = error.data?.detail || error.data || String(error);

      this.setState({
        isLoadingRuns: false,
        experimentsMessage: `Error fetching runs: ${JSON.stringify(detailedError)}`,
      });
    }
  };

  onToggleHistory = () => {
    this.setState({ showRunsHistory: !this.state.showRunsHistory });
  };

  onSelectRun = (runId: string | null) => {
    this.setState({ selectedRunId: runId, showEvolutionCharts: false });
  };

  onToggleAnalysisView = (view: 'evolution' | 'details') => {
    this.setState({ showEvolutionCharts: view === 'evolution' });
  };

  onSetFilterStartYear = (year: number | null) => {
    this.setState({ filterStartYear: year });
  };

  onSetFilterEndYear = (year: number | null) => {
    this.setState({ filterEndYear: year });
  };

  onToggleHiddenYear = (year: number) => {
    const { hiddenYears } = this.state;
    if (hiddenYears.includes(year)) {
      this.setState({ hiddenYears: hiddenYears.filter((y) => y !== year) });
    } else {
      this.setState({ hiddenYears: [...hiddenYears, year] });
    }
  };

  onResetFilters = () => {
    this.setState({ filterStartYear: null, filterEndYear: null, hiddenYears: [] });
  };
}
