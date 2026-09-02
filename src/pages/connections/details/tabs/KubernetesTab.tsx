// import { useStyles2 } from "@grafana/ui";
// import { getThingDetailsStyles } from "pages/things/details/thingDetails.styles";
import { useStyles2 } from "@grafana/ui";
import React, { useState } from "react";
import { Container, ConfigMap, Log, Pod } from "types/k8s.types";
import { getConnectionDetailsStyles, getLevelColor, getStatusStyle } from "../connectionDetails.styles";
import { dateTime } from "@grafana/data";
import { WoTThing } from "types/wot.types";

export const PodInfoComponent = ({podInfo}: {podInfo: Pod | undefined} ) => {

    const styles = useStyles2(getConnectionDetailsStyles);
    const theme = useStyles2((t) => t);

    if (!podInfo) {return <div>No pod data available.</div>};

    return (
    <div className={styles.card}>
      {/* HEADER */}
      <div className={styles.header}>
          <h3 className={styles.title}>{podInfo!.Name || 'Unknown Pod'}</h3>
        <div className={getStatusStyle(podInfo.Phase.toString() || 'Unknown', theme)}>
          {podInfo.Phase || 'Unknown'}
        </div>
      </div>

      {/* METADATA GRID */}
      <div className={styles.detailsList}>
        <div className={styles.detailItem}>
          <span className={styles.detailLabel}>JobId</span>
          <span className={styles.detailValue}>{podInfo.JobId}</span>
        </div>
        <div className={styles.detailItem}>
          <span className={styles.detailLabel}>Namespace</span>
          <span className={styles.detailValue}>{podInfo.Namespace}</span>
        </div>
        <div className={`${styles.detailItem} ${styles.borderLess}`}>
          <span className={styles.detailLabel}>Node</span>
          <span className={styles.detailValue}>{podInfo.Node}</span>
        </div>
        
        {/* Render Kubernetes Labels safely
        {podInfo.metadata?.labels && (
          <div className={styles.detailItem}>
            <span className={styles.detailLabel}>Labels</span>
            <div className={styles.tagList}>
              {Object.entries(podInfo.metadata.labels).map(([key, value]) => (
                <span key={key} className={styles.tag}>{key}: {String(value)}</span>
              ))}
            </div>
          </div>
        )}
      </div> */}

      {/* CONTAINERS LIST */}
      {podInfo.Containers?.length > 0 && (
        <div className={styles.containersSection}>
          <h4 className={styles.sectionTitle}>Containers</h4>
          <div className={styles.containerList}>
            
            {podInfo.Containers.map((container: Container, idx: number) => {

              
              // Determine if it's running, waiting, or terminated
              const state = container.State

              return (
                <div key={idx} className={styles.containerRow}>
                  <span className={styles.containerName}>{container.Name}</span>
                  <span className={styles.monoValue}>{container.Image}</span>
                  <div className={getStatusStyle(state, theme)}>
                    {state}
                  </div>
                </div>
              );
            })}
            
          </div>
        </div>
      )}
    </div>
    </div>
  );
}

export const ConfigInfoComponent =  ({configMap}: {configMap: ConfigMap | undefined} ) => {
  const styles = useStyles2(getConnectionDetailsStyles);

  if (!configMap) {return <div>No ConfigMap data available.</div>;}
  
  return (
    <div className={`${styles.card}`}>
      
      {/* HEADER */}
      <div className={styles.header}>
        <h3 className={styles.title}>{configMap.Name}</h3>
      </div>

      {/* METADATA - SINGLE COLUMN */}
      <div className={`${styles.detailsList} ${styles.scrollLess}`}>
        <div className={styles.detailItem}>
          <span className={styles.detailLabel}>Namespace</span>
          <span className={styles.detailValue}>{configMap.Namespace}</span>
        </div>
        
        <div className={`${styles.detailItem} ${styles.borderLess}`}>
          <span className={styles.detailLabel}>Created</span>
          <span className={styles.detailValue}>
            {dateTime(configMap.CreationTime).format('YYYY-MM-DD HH:mm:ss')} 
            <span style={{ opacity: 0.6, marginLeft: '8px' }}>
              ({dateTime(configMap.CreationTime).fromNow()})
            </span>
          </span>
        </div>
        
        {/* {configMap.Labels && Object.keys(configMap.Labels).length > 0 && (
          <div className={styles.detailItem}>
            <span className={styles.detailLabel}>Labels</span>
            <div className={styles.tagList}>
              {Object.entries(configMap.Labels).map(([key, value]) => (
                <span key={key} className={styles.tag}>{key}: {String(value)}</span>
              ))}
            </div>
          </div>
        )} */}
      </div>

      {/* DATA PAYLOAD SECTION */}
      {configMap.Data && Object.keys(configMap.Data).length > 0 && (
        <div className={styles.dataSection}>
          <h4 className={styles.sectionTitle}>Data</h4>
          <div className={styles.dataList}>
          {Object.entries(configMap.Data).map(([filename, lines]) => (
            <div key={filename} className={styles.dataBlock}>
              
              {/* File Name Header */}
              <div className={styles.dataKeyHeader}>
                {filename}
              </div>
              
              {/* Raw Config Content */}
              <pre className={styles.dataPayload}>
                {/* Join the string array with newlines so it renders like a real file */}
                {lines.join('\n')}
              </pre>
            </div>
          ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const LogComponent = ({index, log, last}: {log: Log} & {index: number} & {last: boolean}) =>  
{
    const styles = useStyles2(getConnectionDetailsStyles);
    const theme = useStyles2((t) => t);

    return (
      <div className={`${styles.logRow} ${last ? styles.lastLogRow : ''}`}>
        <div className={styles.index}>{index}</div>
          <div className={styles.timestamp}>
              {dateTime(log.time).format('YYYY-MM-DD HH:mm:ss')}
          </div>
          <div className={`${styles.level} ${getLevelColor(log.level, theme)}`}>
              {log.level}
          </div>
          <div className={styles.contentArea}>
            <div className={styles.message}>
              {log.msg}
            </div>
              
            <div className={styles.metaWrapper}>
              <span className={styles.badge}>{log["@service"]} {log.benthos_version}</span>
              <span className={styles.path}>{log.path}</span>
            </div>
        </div>
      </div>);
}

export const LogsComponent = ({logs}: {logs: Log[] | undefined} ) => {
    const styles = useStyles2(getConnectionDetailsStyles);
    // const theme = useStyles2((t) => t);

    if(logs === undefined){ return (<h3>Error</h3>) }

    return (<div className={styles.card}>
      <div className={styles.header}>
        <h4 className={styles.title}>Logs</h4>
      </div>
      <div className={styles.scrollingRowsContainer}>
        {logs.map((log, index) => <LogComponent key={index} index={index} log={log} last={index===(logs.length-1)}/>)}
      </div>
    </div>);
}

export const KubernetesTab: React.FC<{ thing: WoTThing, podInfo: Pod | undefined, podlogs: Log[] | undefined, configMapInfo: ConfigMap | undefined, reloadFunction: (id: string) => void}> = ({ thing, podInfo, podlogs, configMapInfo, reloadFunction }) => {
    const styles = useStyles2(getConnectionDetailsStyles);

    const [isLoading, setIsLoading] = useState(false);

    const handleReload = async () => {
      setIsLoading(true);
      await reloadFunction(thing.id);
      setIsLoading(false);
    }

    return (<>
        <div className={styles.k8sHeader}>
          <h3>Kubernetes</h3>
          <button 
            className={`${styles.reloadButton} ${isLoading ? styles.loading : ''}`}
            onClick={(e) => {e.preventDefault(); handleReload();}}
            disabled={isLoading}
          >Reload pod info
          <span className={`${isLoading ? styles.spinner : ''}`}
                style={{marginLeft: "5px"}}
          >↻</span></button>
        </div>
        <div className={styles.innerScroll}>
              <ConfigInfoComponent configMap={configMapInfo}/>
              
              <div>
                <PodInfoComponent podInfo={podInfo}/>
                <LogsComponent logs={podlogs}/>
              </div>
        </div>
    </>);
}
