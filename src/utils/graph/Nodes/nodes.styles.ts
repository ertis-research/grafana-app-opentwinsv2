import { GrafanaTheme2 } from '@grafana/data';

export function getNodesStyles(theme: GrafanaTheme2) {
    return {
        wrapper: {
            border: '1px solid #555',
            borderRadius: '4px',
            backgroundColor: '#fff',
            minWidth: '200px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
            fontFamily: 'sans-serif',
            overflow: 'hidden'
        },
        // Cabecera base para reusar
        headerBase: {
            padding: '8px 12px',
            textAlign: 'center' as const,
            borderBottom: '1px solid #555',
            color: 'white',
        },
        // Colores específicos para diferenciar Nodos
        thingHeader: {
            backgroundColor: '#3274d9', // Azul para el Thing
        },
        eventHeader: {
            backgroundColor: '#d97732', // Naranja/Óxido para los Eventos
        },
        stereotype: {
            fontSize: '11px',
            fontStyle: 'italic',
            opacity: 0.9,
            marginBottom: '2px',
            letterSpacing: '0.5px'
        },
        title: {
            fontWeight: 'bold',
            fontSize: '14px',
            margin: 0
        },
        propertyList: {
            padding: '4px 8px', // Reducido para hacer el nodo más compacto
            display: 'flex',
            flexDirection: 'column' as const,
            gap: '0px', // Eliminado el gap general, el padding de la fila hará el trabajo
            fontSize: '12px',
            color: '#333',
            backgroundColor: '#fafafa'
        },
        propertyRow: {
            display: 'grid',
            gridTemplateColumns: '1fr 1fr', // Diseño de tabla: 2 columnas
            gap: '8px', // Espacio reducido entre columnas
            alignItems: 'center',
            borderBottom: '1px solid rgba(0,0,0,0.08)',
            padding: '4px 0', // Reducido para hacer las filas más estrechas/compactas
        },
        // --- Nuevos estilos para las columnas de la tabla ---
        propertyColName: {
            display: 'flex',
            flexDirection: 'column' as const,
            textAlign: 'left' as const,
            overflow: 'hidden',
        },
        propertyName: {
            fontWeight: 600,
            textOverflow: 'ellipsis',
            overflow: 'hidden',
            whiteSpace: 'nowrap' as const, // Evita saltos de línea para mantenerlo estrecho
        },
        propertyType: {
            fontSize: '10px', // Letra más pequeña para el tipo
            color: '#777',
            lineHeight: '1',
            marginTop: '2px',
        },
        propertyColValue: {
            textAlign: 'right' as const,
            fontWeight: 500,
            textOverflow: 'ellipsis',
            overflow: 'hidden',
            whiteSpace: 'nowrap' as const,
        },
        noProperties: {
            color: '#999',
            fontStyle: 'italic',
            textAlign: 'center' as const,
            padding: '6px'
        }
    };
}
