import { TabElement } from "pages/TabManager";
import { ThingFormSceneRenderer } from "pages/things/form/ThingFormRenderer";

export const ConnectionFormRenderer = (tabs: TabElement[]) => ThingFormSceneRenderer("Connection", tabs); 

// export const ConnectionFormRenderer = ({ model }: SceneComponentProps<ConnectionDetailsScene>) => {
//     const styles = useStyles2(getConnectionFormStyles)

//     return (<div className={styles.container}>
//         hola
//     </div>)
// }
