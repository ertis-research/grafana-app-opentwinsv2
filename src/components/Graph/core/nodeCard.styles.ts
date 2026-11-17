import { css, keyframes } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';

const fadeIn = keyframes({
    from: { opacity: 0, transform: 'scale(0.85)' },
    to: { opacity: 1, transform: 'scale(1)' },
});

export function getNodeCardStyles(theme: GrafanaTheme2) {
    return {
        wrapper: {
            borderRadius: '4px',
            backgroundColor: '#fff',
            minWidth: '200px',
            fontFamily: 'sans-serif',
            overflow: 'hidden',
            transition: 'all 0.3s ease',
        },
        // Cabecera base para reusar
        headerBase: {
            padding: '8px 12px',
            textAlign: 'center' as const,
            borderBottom: '1px solid #555',
            color: 'white',
        },
        thingBorder: css`
            border: 2px solid #3274d9;
            box-shadow: ${theme.shadows.z2};
        `,
        externalThingBorder: css`
            border: 2px solid #5f5f5f;
            box-shadow: ${theme.shadows.z2};
        `,
        eventBorder: css`
            border: 2px solid #d97732;
            box-shadow: ${theme.shadows.z2};
        `,
        thingHeader: {
            backgroundColor: '#3274d9',
        },
        externalThingHeader: {
            backgroundColor: '#5f5f5f',
        },
        eventHeader: {
            backgroundColor: '#d97732',
        },
        stereotype: {
            fontSize: '11px',
            fontStyle: 'italic',
            opacity: 0.9,
            marginBottom: '2px',
            letterSpacing: '0.5px'
        },
        /** Tells what the node is (Thing, Event...), so the «stereotype» line is left for its `@type`s. */
        kindBubble: css({
            display: 'inline-block',
            // Room before the «stereotype» line that follows it
            marginBottom: 6,
            padding: '0 8px',
            borderRadius: 8,
            background: 'rgba(255,255,255,0.25)',
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: 0.3,
            textTransform: 'uppercase',
        }),
        title: {
            fontWeight: 'bold',
            fontSize: '14px',
            margin: 0
        },
        subtitle: {
            fontSize: '10px',
            margin: 0,
            marginTop: '2px'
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
        /** Heading of each affordance group (properties, actions) inside a node body. */
        sectionLabel: css({
            fontSize: 10,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: 0.5,
            color: '#777',
            padding: '4px 0 2px',
            borderBottom: '1px solid rgba(0,0,0,0.12)',
        }),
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
            marginTop: '1px',
            marginBottom: '3px'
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
        },
        edge: css`
            stroke: ${theme.colors.text.maxContrast};
        `,
        ontologyWrapper: css`
            border: 2px solid ${theme.colors.border.strong};
            border-radius: 4px;
            background-color: ${theme.colors.background.primary};
            min-width: 200px;
            font-family: sans-serif;
            position: relative; /* Necesario para el expandButton absoluto */
            box-shadow: ${theme.shadows.z2};
            transition: all 0.3s ease;
            animation: ${fadeIn} 300ms ease-out;
        `,
        ontologySelected: css`
            background: ${theme.colors.primary.transparent};
        `,
        ontologyDimmed: css`
            opacity: 0.4;
        `,
        handle: css`
            opacity: 0;
            pointerEvents: none;
        `,
        nodeActions: css({
            position: 'absolute',
            right: -12,
            bottom: -12,
            display: 'flex',
            gap: 4,
            zIndex: 10,
        }),
        actionButton: css({
            minWidth: 28,
            height: 28,
            padding: '0 8px',
            borderRadius: 14,
            border: `1px solid ${theme.colors.border.strong}`,
            background: theme.colors.background.primary,
            color: theme.colors.text.primary,
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            '&:hover': { background: theme.colors.background.secondary, borderColor: theme.colors.primary.border },
        }),
        /** Hidden node action, shown while hovering the node (with the `hide-node-btn` class, see `nodeRoot`). */
        revealOnHover: css({
            opacity: 0,
            transition: 'opacity 0.15s',
        }),
        expandMenu: css({
            position: 'absolute',
            top: 'calc(100% + 4px)',
            right: 0,
            maxHeight: 320,
            overflowY: 'auto',
            zIndex: 20,
            cursor: 'default',
        }),
        nodeRoot: css({
            position: 'relative',
            '&:hover .hide-node-btn': { opacity: 1 },
        }),
        hideButton: css({
            position: 'absolute',
            top: -10,
            right: -10,
            width: 20,
            height: 20,
            padding: 0,
            borderRadius: '50%',
            border: `1px solid ${theme.colors.border.strong}`,
            background: theme.colors.background.primary,
            color: theme.colors.text.primary,
            lineHeight: '18px',
            cursor: 'pointer',
            opacity: 0,
            transition: 'opacity 0.15s',
            zIndex: 10,
        }),
    };
}
