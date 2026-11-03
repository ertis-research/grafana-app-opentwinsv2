import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { Drawer, Icon, IconName, Tooltip, useStyles2, useTheme2 } from '@grafana/ui';
import { SceneComponentProps } from '@grafana/scenes';

import type { TwinFormScene } from './TwinFormScene';
import { CONTEXT_COLOR, EXISTING_THING_COLOR, NEW_THING_COLOR } from './TwinFormNodes';
import { HelpTopic } from './twinForm.types';

// -----------------------------------------------------------------------------
// Contextual hint
// -----------------------------------------------------------------------------

interface HelpHintProps {
  model: TwinFormScene;
  /** One or two sentences: the hint must be understandable without opening the help panel. */
  text: string;
  /** Section of the help panel opened by "Learn more". Leave it out inside modals, which cover the panel. */
  topic?: HelpTopic;
}

/** Small "?" icon next to a concept, with a short explanation and a link to the full help section. */
export const HelpHint = ({ model, text, topic }: HelpHintProps) => {
  const styles = useStyles2(getStyles);
  const content = (
    <div className={styles.hintContent}>
      <span>{text}</span>
      {topic && (
        <button type="button" className={styles.linkButton} onClick={() => model.openHelp(topic)}>
          Learn more
        </button>
      )}
    </div>
  );

  return (
    <Tooltip content={content} interactive placement="top">
      <span className={styles.hintIcon} tabIndex={0} role="img" aria-label="More information">
        <Icon name="question-circle" size="sm" />
      </span>
    </Tooltip>
  );
};

// -----------------------------------------------------------------------------
// Help panel
// -----------------------------------------------------------------------------

/** "How to build a twin" side panel: the concepts a first-time user needs, from the basics to saving. */
export const TwinFormHelpDrawer = ({ model }: SceneComponentProps<TwinFormScene>) => {
  const { isHelpOpen, helpTopic } = model.useState();
  if (!isHelpOpen) {
    return null;
  }
  return (
    <Drawer title={<HelpHeader />} size="sm" onClose={model.closeHelp}>
      {/* Remounted per topic so the requested section opens expanded even if the panel was already open */}
      <HelpSections key={helpTopic ?? 'overview'} topic={helpTopic} />
    </Drawer>
  );
};

/** Compact header in the style of the section cards, instead of the large default drawer title. */
const HelpHeader = () => {
  const styles = useStyles2(getStyles);
  return (
    <div className={styles.header}>
      <span className={styles.headerIcon}>
        <Icon name="question-circle" size="lg" />
      </span>
      <span className={styles.cardHeading}>
        <span className={styles.headerTitle}>Twin editor guide</span>
        <span className={styles.cardSummary}>Everything you need to build your first twin</span>
      </span>
    </div>
  );
};

const HelpSections = ({ topic }: { topic?: HelpTopic }) => {
  const styles = useStyles2(getStyles);
  // Without a topic (opened from the toolbar), the introduction is the entry point
  const [openTopics, setOpenTopics] = useState<HelpTopic[]>([topic ?? HelpTopic.WHAT_IS_A_TWIN]);
  const initialSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    initialSectionRef.current?.scrollIntoView({ block: 'start' });
  }, []);

  const toggle = (sectionTopic: HelpTopic) =>
    setOpenTopics((current) =>
      current.includes(sectionTopic) ? current.filter((t) => t !== sectionTopic) : [...current, sectionTopic]
    );

  return (
    <div className={styles.sections}>
      {SECTIONS.map(({ topic: sectionTopic, title, summary, icon, Content }) => {
        const isOpen = openTopics.includes(sectionTopic);
        return (
          <section
            key={sectionTopic}
            ref={sectionTopic === (topic ?? HelpTopic.WHAT_IS_A_TWIN) ? initialSectionRef : undefined}
            className={styles.card}
          >
            <button type="button" className={styles.cardHeader} aria-expanded={isOpen} onClick={() => toggle(sectionTopic)}>
              <span className={styles.cardIcon}>
                <Icon name={icon} />
              </span>
              <span className={styles.cardHeading}>
                <span className={styles.cardTitle}>{title}</span>
                <span className={styles.cardSummary}>{summary}</span>
              </span>
              <Icon name={isOpen ? 'angle-up' : 'angle-down'} className={styles.cardChevron} />
            </button>
            {isOpen && (
              <div className={styles.cardBody}>
                <Content />
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};

// -----------------------------------------------------------------------------
// Sections
// -----------------------------------------------------------------------------

const WhatIsATwin = () => {
  const styles = useStyles2(getStyles);
  return (
    <>
      <p>
        A <strong>digital twin</strong> is a digital representation of a real system: a factory, a building, a vehicle
        fleet... In OpenTwins, a twin is a <strong>graph</strong>: a set of elements (the nodes) and the relationships
        between them (the arrows).
      </p>
      <p>
        The twin describes the <em>structure</em> of the system: what it is made of and how everything is connected. It
        does not store live data itself. The live values (a temperature, a speed, a status) come from the{' '}
        <strong>Things</strong> it contains, which are connected to the real world.
      </p>
      <ExampleGraph />
      <p className={styles.muted}>
        In this example, the twin says that Alice is a Person and that she drives a car. The car&apos;s live speed comes
        from the Thing &quot;Car&quot;.
      </p>
    </>
  );
};

const BuildingBlocks = () => {
  const styles = useStyles2(getStyles);
  return (
    <>
      <p>A twin can contain three kinds of nodes. Each one has its own color and label on the canvas.</p>
      <dl className={styles.definitions}>
        <dt>
          <NodeSample color={EXISTING_THING_COLOR} kind="Thing" title="Car" />
        </dt>
        <dd>
          An element <strong>already registered</strong> in the platform: a sensor, a machine, a vehicle, a person...
          It exposes live data through its <em>properties</em> (state, e.g. speed), <em>actions</em> (operations, e.g.
          start) and <em>events</em> (notifications, e.g. overheated). Things are <strong>shared</strong>: the same Thing
          can be part of many twins. Add them from the &quot;Existing Things&quot; list.
        </dd>
        <dt>
          <NodeSample color={NEW_THING_COLOR} kind="New Thing" title="Charging station" />
        </dt>
        <dd>
          A Thing that does not exist yet. You define its properties, actions and events in the side panel, or paste its
          Thing Description. It is <strong>registered in the platform</strong> when the twin is created, and from then on
          it can be reused by other twins.
        </dd>
        <dt>
          <NodeSample color={CONTEXT_COLOR} kind="Context" title="Parking lot" />
        </dt>
        <dd>
          A concept that only exists inside this twin to give it context: a room, a zone, a department... It can have
          fixed values (e.g. floor = 2), but it receives no live data and is not registered as a Thing.
        </dd>
      </dl>
      <h6 className={styles.subheading}>Node types (@type)</h6>
      <p>
        A node can be marked as being <em>of the type</em> of another node of the twin, shown as «Type» in its header.
        For example, Alice «Person» means that Alice is a Person. Set the types from the &quot;Types&quot; section of the
        side panel or from the node menu (right-click).
      </p>
      <h6 className={styles.subheading}>IDs</h6>
      <p>
        Every twin and every Thing needs a unique ID. IDs are URNs: they always start with <code>urn:</code>, which is
        already filled in for you. Use something readable, e.g. <code>urn:factory:line-1:press-3</code>.
      </p>
    </>
  );
};

const Relationships = () => {
  const styles = useStyles2(getStyles);
  const theme = useTheme2();
  return (
    <>
      <p>
        Relationships connect two nodes and have a name that says how they are related, e.g. <em>drives</em>,{' '}
        <em>monitors</em> or <em>locatedIn</em>. To create one, drag the <Icon name="link" size="sm" /> grip that appears
        on a node onto another node, or use &quot;Add relationship&quot; in the side panel or the node menu.
      </p>
      <h6 className={styles.subheading}>Kinds of relationship</h6>
      <ul className={styles.bullets}>
        <li>
          <strong>Associative</strong>: a generic relationship with the name you choose. It can go in one direction or
          both (e.g. Alice <em>knows</em> Bob, and Bob knows Alice).
        </li>
        <li>
          <strong>Aggregation</strong> (<code>otv2:hasPart</code>): one node groups others that can also exist on their
          own, e.g. a fleet has cars.
        </li>
        <li>
          <strong>Composition</strong> (<code>otv2:hasChild</code>): one node is made of others that only make sense as
          part of it, e.g. a machine has its motor.
        </li>
      </ul>
      <h6 className={styles.subheading}>Relationships vs. WoT links</h6>
      <div className={styles.edgeSamples}>
        <EdgeSample label="drives" color={theme.colors.text.maxContrast} />
        <span>Relationship: only exists in this twin.</span>
        <EdgeSample label={'\u{1F517} drives'} color={theme.colors.primary.text} />
        <span>WoT link: stored in the Thing, appears in every twin.</span>
        <EdgeSample label={'\u{1F517} drives'} color={theme.colors.primary.text} dashed />
        <span>WoT link not saved yet: it is stored when the twin is created.</span>
        <EdgeSample label="@type" color={theme.colors.text.disabled} dotted />
        <span>Type of a node.</span>
      </div>
      <p>
        A plain <strong>relationship</strong> belongs only to this twin. Use it for context, or to try out scenarios that
        are not real (e.g. &quot;what if this pump fed the other tank?&quot;).
      </p>
      <p>
        A <strong>WoT link</strong> is a real relationship of the domain and is stored inside the Thing itself. Because
        Things are shared, the link will appear in <strong>every twin</strong> that contains both Things. Only
        relationships between two Things can be links: turn on &quot;Save as WoT link&quot; when creating the
        relationship. Links that are already stored in a registered Thing cannot be removed from here.
      </p>
    </>
  );
};

const Modes = () => {
  const styles = useStyles2(getStyles);
  return (
    <>
      <p>There are two ways to build a twin. Choose one with the selector next to the Twin ID.</p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th />
            <th>From scratch</th>
            <th>From ontology</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>When to use it</th>
            <td>You want full freedom to model the system.</td>
            <td>Your domain already has an ontology and the twin must follow its rules.</td>
          </tr>
          <tr>
            <th>Nodes</th>
            <td>Existing Things, new Things and context nodes.</td>
            <td>Only instances of the ontology classes.</td>
          </tr>
          <tr>
            <th>Relationships</th>
            <td>Any name, plus WoT links between Things.</td>
            <td>Only the ones the ontology allows between the two classes.</td>
          </tr>
        </tbody>
      </table>
      <p>
        An <strong>ontology</strong> is the rulebook of a domain: it defines which kinds of elements (classes) exist and
        how they can be related. For example, a water network ontology may say that a <em>Pump</em> can <em>feed</em> a{' '}
        <em>Tank</em>. In this mode, the classes are drawn as dashed nodes and you create <strong>instances</strong> of
        them: each instance is a new element of that class (e.g. &quot;Pump A&quot;).
      </p>
      <p className={styles.muted}>Changing the mode clears the canvas, so choose it before you start.</p>
    </>
  );
};

const StepByStep = () => {
  const styles = useStyles2(getStyles);
  return (
    <ol className={styles.steps}>
      <li>
        <strong>Name the twin.</strong> Type its ID after <code>urn:</code> in the toolbar.
      </li>
      <li>
        <strong>Choose how to build it:</strong> From scratch or From ontology (and pick the ontology).
      </li>
      <li>
        <strong>Add nodes.</strong> Pick existing Things from the side list, or right-click the canvas to add a new
        Thing or a context node. In ontology mode, create instances of the classes.
      </li>
      <li>
        <strong>Fill in the details.</strong> Click a node to edit it in the side panel. New Things and context nodes
        need at least an ID; empty ones are removed when you click elsewhere.
      </li>
      <li>
        <strong>Relate the nodes.</strong> Drag the <Icon name="link" size="sm" /> grip of a node onto another one, or use
        &quot;Add relationship&quot;.
      </li>
      <li>
        <strong>Review.</strong> &quot;View JSON-LD&quot; shows exactly what will be sent. Right-click a relationship to
        edit, disable or delete it.
      </li>
      <li>
        <strong>Create the twin.</strong> If something is missing, a message tells you what to fix.
      </li>
    </ol>
  );
};

const OnCreate = () => {
  const styles = useStyles2(getStyles);
  return (
    <>
      <p>Creating a twin runs these steps in order:</p>
      <ol className={styles.steps}>
        <li>
          <strong>New Things are registered</strong> in the platform, so they can be used by this and other twins.
        </li>
        <li>
          <strong>The twin is created</strong> with all its nodes and relationships. If this fails, the new Things from
          step 1 are removed again, so nothing is left half done.
        </li>
        <li>
          <strong>WoT links are added to the existing Things.</strong> Since these Things are shared with other twins,
          you are asked to confirm first, with the list of Things that will change.
        </li>
      </ol>
      <p>When it finishes, you are taken to the new twin, and the form is cleared for the next one.</p>
    </>
  );
};

const Glossary = () => {
  const styles = useStyles2(getStyles);
  return (
    <dl className={styles.glossary}>
      <dt>Digital twin</dt>
      <dd>Digital representation of a real system, modeled as a graph of nodes and relationships.</dd>
      <dt>Thing</dt>
      <dd>Element registered in the platform that connects a real (or virtual) object with its digital twin.</dd>
      <dt>Thing Description (TD)</dt>
      <dd>JSON document that describes a Thing: its ID, title, properties, actions, events and links.</dd>
      <dt>WoT (Web of Things)</dt>
      <dd>W3C standard that defines how Things and their Thing Descriptions are described.</dd>
      <dt>WoT link</dt>
      <dd>Relationship stored in the Thing Description of a Thing, shared by every twin that contains it.</dd>
      <dt>Context node</dt>
      <dd>Node that only exists in one twin to give it context. It has no live data.</dd>
      <dt>Ontology</dt>
      <dd>Rulebook of a domain: the classes of elements that exist and the relationships allowed between them.</dd>
      <dt>Instance</dt>
      <dd>Concrete element of an ontology class, e.g. &quot;Pump A&quot; is an instance of Pump.</dd>
      <dt>@type</dt>
      <dd>Says what kind of element a node is, by pointing to another node (its type).</dd>
      <dt>URN</dt>
      <dd>
        Unique identifier that starts with <code>urn:</code>, e.g. <code>urn:factory:press-3</code>.
      </dd>
      <dt>JSON-LD</dt>
      <dd>JSON format for linked data. It is the format in which the twin graph is sent and stored.</dd>
    </dl>
  );
};

/** Help panel sections, in reading order. */
const SECTIONS: Array<{ topic: HelpTopic; title: string; summary: string; icon: IconName; Content: React.ComponentType }> = [
  { topic: HelpTopic.WHAT_IS_A_TWIN, title: 'What is a twin?', summary: 'A graph that describes a real system', icon: 'sitemap', Content: WhatIsATwin },
  { topic: HelpTopic.BUILDING_BLOCKS, title: 'Building blocks', summary: 'Things, new Things, context nodes and types', icon: 'cube', Content: BuildingBlocks },
  { topic: HelpTopic.RELATIONSHIPS, title: 'Relationships and WoT links', summary: 'How nodes are connected', icon: 'link', Content: Relationships },
  { topic: HelpTopic.MODES, title: 'From scratch or from ontology', summary: 'Two ways to build a twin', icon: 'code-branch', Content: Modes },
  { topic: HelpTopic.STEP_BY_STEP, title: 'Step by step', summary: 'From an empty canvas to a twin', icon: 'list-ol', Content: StepByStep },
  { topic: HelpTopic.ON_CREATE, title: 'When you click "Create twin"', summary: 'What is saved, and in which order', icon: 'rocket', Content: OnCreate },
  { topic: HelpTopic.GLOSSARY, title: 'Glossary', summary: 'Terms used across OpenTwins', icon: 'book', Content: Glossary },
];

// -----------------------------------------------------------------------------
// Visual samples: same colors and labels as the canvas, so the user recognizes them there
// -----------------------------------------------------------------------------

const NodeSample = ({ color, kind, title, type }: { color: string; kind: string; title: string; type?: string }) => {
  const styles = useStyles2(getStyles);
  return (
    <div className={styles.nodeSample} style={{ borderColor: color }}>
      <div className={styles.nodeSampleHeader} style={{ background: color }}>
        <span className={styles.nodeSampleKind}>{kind}</span>
        {type && <span className={styles.nodeSampleType}>«{type}»</span>}
        <span className={styles.nodeSampleTitle}>{title}</span>
      </div>
    </div>
  );
};

const EdgeSample = ({ label, color, dashed, dotted }: { label: string; color: string; dashed?: boolean; dotted?: boolean }) => {
  const styles = useStyles2(getStyles);
  return (
    <span className={styles.edgeSample} style={{ color }}>
      <span className={styles.edgeSampleLabel}>{label}</span>
      <span className={styles.edgeSampleLine} style={{ borderTopStyle: dotted ? 'dotted' : dashed ? 'dashed' : 'solid' }} />
      <Icon name="angle-right" size="sm" className={styles.edgeSampleArrow} />
    </span>
  );
};

const ExampleGraph = () => {
  const styles = useStyles2(getStyles);
  const theme = useTheme2();
  return (
    // Fixed grid so the narrow panel never wraps an arrow away from the node it starts at:
    // Alice -drives-> Car on the first row, and Alice's @type pointing down to Person
    <div className={styles.exampleGraph} aria-label="Example: Alice, a Person, drives a Car">
      <NodeSample color={EXISTING_THING_COLOR} kind="Thing" title="Alice" type="Person" />
      <EdgeSample label="drives" color={theme.colors.text.maxContrast} />
      <NodeSample color={EXISTING_THING_COLOR} kind="Thing" title="Car" />
      <span className={styles.verticalEdge} style={{ color: theme.colors.text.disabled }}>
        <span className={styles.verticalEdgeLine} />
        <Icon name="angle-down" size="sm" className={styles.verticalEdgeArrow} />
        <span className={styles.verticalEdgeLabel}>@type</span>
      </span>
      <span />
      <span />
      <NodeSample color={CONTEXT_COLOR} kind="Context" title="Person" />
    </div>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  header: css({ display: 'flex', alignItems: 'center', gap: theme.spacing(1.5) }),
  headerIcon: css({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: 36,
    height: 36,
    borderRadius: theme.shape.radius.default,
    background: theme.colors.primary.transparent,
    color: theme.colors.primary.text,
  }),
  headerTitle: css({ fontSize: theme.typography.h5.fontSize, fontWeight: theme.typography.fontWeightMedium }),
  verticalEdge: css({
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    height: 44,
  }),
  verticalEdgeLine: css({ flex: 1, borderLeft: '2px dotted currentColor' }),
  verticalEdgeArrow: css({ marginTop: -6 }),
  verticalEdgeLabel: css({
    position: 'absolute',
    top: '50%',
    left: 'calc(100% + 6px)',
    transform: 'translateY(-50%)',
    fontSize: 11,
    whiteSpace: 'nowrap',
  }),
  hintIcon: css({
    display: 'inline-flex',
    alignItems: 'center',
    marginLeft: theme.spacing(0.5),
    color: theme.colors.text.secondary,
    cursor: 'help',
    verticalAlign: 'middle',
    '&:hover, &:focus-visible': { color: theme.colors.text.primary },
  }),
  hintContent: css({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: theme.spacing(0.5),
    maxWidth: 280,
  }),
  linkButton: css({
    padding: 0,
    border: 'none',
    background: 'none',
    color: theme.colors.text.link,
    cursor: 'pointer',
    '&:hover': { textDecoration: 'underline' },
  }),
  sections: css({ display: 'flex', flexDirection: 'column', gap: theme.spacing(1) }),
  card: css({
    border: `1px solid ${theme.colors.border.weak}`,
    borderRadius: theme.shape.radius.default,
    background: theme.colors.background.primary,
    // Leaves room above the section when it is scrolled into view
    scrollMarginTop: theme.spacing(1),
  }),
  cardHeader: css({
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.5),
    width: '100%',
    padding: theme.spacing(1, 1.5),
    border: 'none',
    background: 'none',
    color: theme.colors.text.primary,
    textAlign: 'left',
    cursor: 'pointer',
    borderRadius: theme.shape.radius.default,
    '&:hover': { background: theme.colors.action.hover },
  }),
  cardIcon: css({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: 28,
    height: 28,
    borderRadius: theme.shape.radius.default,
    background: theme.colors.primary.transparent,
    color: theme.colors.primary.text,
  }),
  cardHeading: css({ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }),
  cardTitle: css({ fontSize: theme.typography.bodySmall.fontSize, fontWeight: theme.typography.fontWeightMedium }),
  cardSummary: css({ fontSize: 12, color: theme.colors.text.secondary }),
  cardChevron: css({ flexShrink: 0, color: theme.colors.text.secondary }),
  cardBody: css({
    padding: theme.spacing(0.5, 1.5, 1.5),
    fontSize: theme.typography.bodySmall.fontSize,
    lineHeight: 1.6,
    color: theme.colors.text.primary,
    '& p': { margin: theme.spacing(0, 0, 1) },
    '& strong': { fontWeight: theme.typography.fontWeightMedium },
    '& code': {
      padding: '0 4px',
      borderRadius: theme.shape.radius.default,
      background: theme.colors.background.secondary,
      fontSize: 12,
    },
  }),
  subheading: css({
    margin: theme.spacing(2, 0, 0.75),
    fontSize: 11,
    fontWeight: theme.typography.fontWeightMedium,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: theme.colors.text.secondary,
  }),
  muted: css({ color: theme.colors.text.secondary, fontSize: 12 }),
  bullets: css({
    margin: theme.spacing(0, 0, 1),
    paddingLeft: theme.spacing(2),
    '& li': { marginBottom: theme.spacing(0.5) },
  }),
  // Numbered steps with round badges instead of plain list numbers
  steps: css({
    listStyle: 'none',
    counterReset: 'step',
    margin: theme.spacing(0, 0, 1),
    padding: 0,
    '& li': {
      position: 'relative',
      counterIncrement: 'step',
      padding: theme.spacing(0, 0, 1, 4),
    },
    '& li::before': {
      content: 'counter(step)',
      position: 'absolute',
      left: 0,
      top: 1,
      width: 20,
      height: 20,
      borderRadius: '50%',
      background: theme.colors.primary.transparent,
      color: theme.colors.primary.text,
      fontSize: 11,
      fontWeight: theme.typography.fontWeightMedium,
      lineHeight: '20px',
      textAlign: 'center',
    },
  }),
  definitions: css({
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
    margin: 0,
    '& dt': { margin: 0 },
    '& dd': { margin: theme.spacing(0, 0, 1), color: theme.colors.text.secondary },
  }),
  glossary: css({
    margin: 0,
    '& dt': { fontWeight: theme.typography.fontWeightMedium, marginTop: theme.spacing(1) },
    '& dt:first-of-type': { marginTop: 0 },
    '& dd': { margin: 0, color: theme.colors.text.secondary },
  }),
  table: css({
    width: '100%',
    margin: theme.spacing(0, 0, 1),
    borderCollapse: 'separate',
    borderSpacing: 0,
    fontSize: 12,
    border: `1px solid ${theme.colors.border.weak}`,
    borderRadius: theme.shape.radius.default,
    overflow: 'hidden',
    '& th, & td': {
      padding: theme.spacing(0.75, 1),
      textAlign: 'left',
      verticalAlign: 'top',
      borderBottom: `1px solid ${theme.colors.border.weak}`,
    },
    '& tr:last-child th, & tr:last-child td': { borderBottom: 'none' },
    '& thead th': { background: theme.colors.background.secondary, fontWeight: theme.typography.fontWeightMedium },
    '& tbody th': { color: theme.colors.text.secondary, fontWeight: 'normal', whiteSpace: 'nowrap' },
  }),
  nodeSample: css({
    display: 'inline-block',
    minWidth: 90,
    border: '2px solid',
    borderRadius: theme.shape.radius.default,
    overflow: 'hidden',
    background: theme.colors.background.primary,
  }),
  nodeSampleHeader: css({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: theme.spacing(0.5, 1),
    color: 'white',
    textAlign: 'center',
  }),
  nodeSampleKind: css({
    padding: '0 8px',
    borderRadius: 8,
    background: 'rgba(255,255,255,0.25)',
    fontSize: 10,
    fontWeight: 600,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  }),
  nodeSampleType: css({ fontSize: 11, fontStyle: 'italic' }),
  nodeSampleTitle: css({ fontSize: 12, fontWeight: theme.typography.fontWeightMedium }),
  edgeSamples: css({
    display: 'grid',
    gridTemplateColumns: 'auto 1fr',
    gap: theme.spacing(1, 2),
    alignItems: 'center',
    marginBottom: theme.spacing(1.5),
    fontSize: theme.typography.bodySmall.fontSize,
  }),
  edgeSample: css({
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    minWidth: 72,
    paddingTop: 14,
  }),
  edgeSampleLabel: css({
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 11,
    whiteSpace: 'nowrap',
  }),
  edgeSampleLine: css({ flex: 1, borderTop: '2px solid currentColor' }),
  edgeSampleArrow: css({ marginLeft: -6 }),
  exampleGraph: css({
    display: 'grid',
    gridTemplateColumns: 'auto minmax(64px, auto) auto',
    alignItems: 'center',
    justifyItems: 'center',
    justifyContent: 'center',
    columnGap: theme.spacing(1),
    padding: theme.spacing(1.5),
    marginBottom: theme.spacing(1),
    background: theme.colors.background.canvas,
    border: `1px solid ${theme.colors.border.weak}`,
    borderRadius: theme.shape.radius.default,
  }),
});
