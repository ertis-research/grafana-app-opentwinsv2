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
      inputData: '{\n  "features": [1.0, 2.0, 3.0]\n}', // Default example
      ...initialState,
    });

    // Check API health as soon as the plugin starts
    this.checkApiHealth();
  }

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

  onModelChange = (modelName: string) => {
    this.setState({ selectedModel: modelName });
  };

  onInputChange = (data: string) => {
    this.setState({ inputData: data });
  };

  // Executes the prediction against the BentoML gateway
  executePredict = async () => {
    const { selectedModel, inputData, availableModels } = this.state;

    // Bulletproof check: If selectedModel is lost, forcefully grab the first one from the list
    const finalModelName = selectedModel || availableModels[0];

    if (!finalModelName) {
      this.setState({ predictionResult: 'Error: No model selected or available.' });
      return;
    }

    this.setState({ isRunningModel: true, predictionResult: 'Calculating prediction...' });

    try {
      const idPlugin = plugnJson.id;
      const proxyUrl = `/api/plugin-proxy/${idPlugin}/api/predict`;

      const parsedData = JSON.parse(inputData);

      // Create the EXACT payload expected by the BentoML Gateway
      const payload = {
        model_name: finalModelName,
        data: parsedData,
      };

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
}
