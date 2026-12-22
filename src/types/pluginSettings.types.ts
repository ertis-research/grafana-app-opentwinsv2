/** Non-sensitive plugin settings saved in Grafana. Each URL is read by a route of `plugin.json` (the plugin proxy). */
export type JsonData = {
  apiUrl?: string;
  mlApiUrl?: string;
  inferencePipelinesApiUrl?: string;
  /** Former name of `inferencePipelinesApiUrl`; only read so that saving the form migrates it. */
  opentrackApiUrl?: string;
  bentloyApiUrl?: string;
};
