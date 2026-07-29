enum phase {
    "Pending", "Running", "Succeeded", "Failed", "Unknown"
}

enum restartPolicy {
    "Always", "OnFailure", "Never"
}

export interface Container{
    Name: string,
    Ready: boolean,
    RestartCount: number,
    Image: string,
    State: string
}

export interface Pod{
    Name: string,
    JobId: string,
    Namespace: string,
    Phase: phase,
    Node: string,
    StartTime: Date,
    RestartPolicy: restartPolicy | 'Unknown',
    Containers: Container[]
}

export interface Log{
    '@service': string | null,
    benthos_version: string | null,
    level: string,
    msg: string,
    path: string | null,
    time: Date
}

export interface ConfigMap{
    Name: string,
    Namespace: string,
    CreationTime: Date,
    Labels: Record<string, string> | null,
    Data: Record<string, string[]> | null
} 
