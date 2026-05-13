import { SceneObjectBase } from '@grafana/scenes';
import { getBackendSrv } from '@grafana/runtime';
import { MachineLearningSceneState } from './machineLearningTypes';
import { MachineLearningRender } from './MachineLearningRender';
import { lastValueFrom } from 'rxjs';
import plugnJson from '../../plugin.json';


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
      predictResponseObj: null,
      deployResponseObj: null,
      batchPredictObj: null,
      ...initialState,
    });

    // Check API health as soon as the plugin starts
    this.checkApiHealth();
  }
  // UI Handlers
  onToggleLogsPredict = () => this.setState({ showRawLogsPredict: !this.state.showRawLogsPredict });
  onToggleLogsDeploy = () => this.setState({ showRawLogsDeploy: !this.state.showRawLogsDeploy });
  onToggleLogsBatch = () => this.setState({ showRawLogsBatch: !this.state.showRawLogsBatch });
  onModelChange = (modelName: string) => this.setState({ selectedModel: modelName });
  onInputChange = (data: string) => this.setState({ inputData: data });
  onBatchInputChange = (data: string) => this.setState({ batchInputData: data });
  // Verifies if the backend is alive using the /healthz endpoint
  checkApiHealth = async () => {
    try {
      const idPlugin = plugnJson.id;
      const proxyUrl = `/api/plugin-proxy/${idPlugin}/api/healthz`;

      await lastValueFrom(
        getBackendSrv().fetch<any>({
          url: proxyUrl,
          method: 'GET',
          responseType: 'text',
        })
      );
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
      const idPlugin = plugnJson.id;
      const proxyUrl = `/api/plugin-proxy/${idPlugin}/api/list_models`;

      // Make the POST request to the BentoML Gateway
      const response = await lastValueFrom(
        getBackendSrv().fetch<any>({
          url: proxyUrl,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          data: {},
        })
      );

      // Log the raw response to debug if necessary
      console.log('Raw BentoML Response:', response.data);

      let modelNames: string[] = [];

      // If the response is the specific BentoML Gateway object
      if (response.data && typeof response.data === 'object') {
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
        const configured = extractNames(response.data.configured_models);
        const discovered = extractNames(response.data.discovered_models);
        const recentlyRouted = extractNames(response.data.recently_routed_models);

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
        if (isNaN(val)) {throw new Error(`"${s.trim()}" no es un número válido.`);}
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
      const idPlugin = plugnJson.id;
      const proxyUrl = `/api/plugin-proxy/${idPlugin}/api/predict`;
      

      // Create the EXACT payload expected by the BentoML Gateway
      const payload = { model_name: finalModelName, data: { features: parsedFeatures } };

      // Log the payload to the console so we can visually verify it
      console.log('Sending Payload to BentoML:', payload);

      const response = await lastValueFrom(
        getBackendSrv().fetch<any>({
          url: proxyUrl,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          data: payload,
        })
      );

      // Print the final prediction result from the AI
      this.setState({
        isRunningModel: false,
        predictResponseObj: response.data, // Guardamos el objeto limpio
        predictionResult: `Prediction Success!\nResult: ${JSON.stringify(response.data, null, 2)}`,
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
      const IdPlugin = plugnJson.id;
      const proxyUrl = `/api/plugin-proxy/${IdPlugin}/api/deploy_model`;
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

      const response = await lastValueFrom(
        getBackendSrv().fetch<any>({
          url: proxyUrl,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          data: payload,
        })
      );

      const newOpId = response.data?.operation_id || this.state.operationId;
      this.setState({
        isDeployingModel: false,
        operationId: newOpId,
        deployResponseObj: response.data,
        deployResult: `Model deployed successfully!\nResponse: ${JSON.stringify(response.data, null, 2)}`,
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
      const IdPlugin = plugnJson.id;
      const proxyUrl = `/api/plugin-proxy/${IdPlugin}/api/deploy_status`;
      // Constructing the payload required by the Swagger schema
      const payLoad = { operation_id: operationId, };

      const response = await lastValueFrom(
        getBackendSrv().fetch<any>({
          url: proxyUrl,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          data: payLoad,
        })
      );

      this.setState({
        isDeployingModel: false,
        deployResponseObj: response.data,
        deployResult: `Status Response:\nResponse: ${JSON.stringify(response.data, null, 2)}`,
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
    if (!finalModelName || !batchInputData) {return};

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
          if (isNaN(val)) {throw new Error(`Número inválido "${s.trim()}" en la línea ${index + 1}.`);}
          return val;
        });
        return { model_name: finalModelName, data: { features: features } };
      });
    } catch (e: any) {
      this.setState({ isBatchPredicting: false, batchPredictionResult: `Error de Input: ${e.message}` });
      return;
    }

    try {
     const proxyUrl = `/api/plugin-proxy/${plugnJson.id}/api/batch_predict`;
     const payload = { requests: requestsPayload };
     console.log('Sending Batch Payload:', payload); // Log payload for debugging

      const response = await lastValueFrom(
        getBackendSrv().fetch<any>({
          url: proxyUrl,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          data: payload, // Send the parsed JSON object
        })
      );

      this.setState({
        isBatchPredicting: false,
        batchPredictObj: response.data,
        batchPredictionResult: `Batch Prediction Result:\nResponse: ${JSON.stringify(response.data, null, 2)}`,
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
}
