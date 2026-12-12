import './stubIntersectionObserver';
import { SPARQLScene, SPARQLSceneState } from 'pages/sparql/SPARQLScene';
import { twinsService } from 'services/twinsService';
import { ontologyService } from 'services/ontologyService';

jest.mock('@grafana/runtime', () => ({
  getBackendSrv: jest.fn(),
  config: {},
  locationService: { push: jest.fn() },
  getAppEvents: jest.fn(() => ({ publish: jest.fn() })),
}));
jest.mock('services/twinsService', () => ({ twinsService: { postQueryTwin: jest.fn(), getTwins: jest.fn() } }));
jest.mock('services/ontologyService', () => ({ ontologyService: { postQueryOntology: jest.fn(), getOntologies: jest.fn() } }));

const postQueryTwin = twinsService.postQueryTwin as jest.Mock;
const postQueryOntology = ontologyService.postQueryOntology as jest.Mock;

// The base scene constructor resets `selected`, so the selection is applied afterwards
const buildScene = (initial: Partial<SPARQLSceneState> = {}) => {
  const scene = new SPARQLScene({ selectedStructure: 'twin' });
  scene.setState({ selected: 'twin-1', ...initial });
  return scene;
};

describe('SPARQLScene.runQuery', () => {
  beforeEach(() => jest.clearAllMocks());

  it.each(['', '   \n'])('does not call the service for an empty query (%j)', async (query) => {
    await buildScene().runQuery(query);
    expect(postQueryTwin).not.toHaveBeenCalled();
    expect(postQueryOntology).not.toHaveBeenCalled();
  });

  it('does not call the service without a selected twin', async () => {
    await buildScene({ selected: null }).runQuery('SELECT * WHERE {?s ?p ?o}');
    expect(postQueryTwin).not.toHaveBeenCalled();
  });

  it('stores the rows and stops loading on success', async () => {
    postQueryTwin.mockResolvedValue([{ s: 'a' }]);
    const scene = buildScene();
    await scene.runQuery('SELECT * WHERE {?s ?p ?o}');
    expect((scene.state as SPARQLSceneState).queryResult).toEqual([{ s: 'a' }]);
    expect(scene.state.loadingView).toBe(false);
    expect(scene.state.error).toBeNull();
  });

  it('uses the ontology service for ontologies and treats an empty answer as no rows', async () => {
    postQueryOntology.mockResolvedValue(undefined);
    const scene = buildScene({ selectedStructure: 'ontology', selected: 'onto-1' });
    await scene.runQuery('SELECT * WHERE {?s ?p ?o}');
    expect((scene.state as SPARQLSceneState).queryResult).toEqual([]);
  });

  it("shows the server's message when the query fails", async () => {
    postQueryTwin.mockRejectedValue({ status: 400, data: { title: 'Bad', errors: { stringQuery: ['The stringQuery field is required.'] } } });
    const scene = buildScene();
    await scene.runQuery('SELECT * WHERE {?s ?p ?o}');
    expect(scene.state.error).toBe('The stringQuery field is required.');
    expect(scene.state.loadingView).toBe(false);
  });

  it.each([
    [
      'SELECT WHERE {',
      '[WhereKeywordToken at Line 1 Column 8 to Line 1 Column 13] The SELECT Keyword must be followed by a list of one/more variables or a * to specify all variables',
      'The SELECT Keyword must be followed by a list of one/more variables or a * to specify all variables (line 1, column 8)',
    ],
    [
      'SELECT * WHERE { ?s ?p',
      '[RightCurlyBracketToken at Line 1 Column 25 to Line 1 Column 26] Encountered a Token which terminates a Triple Pattern but there are not enough Tokens to form a valid Triple Pattern',
      'Encountered a Token which terminates a Triple Pattern but there are not enough Tokens to form a valid Triple Pattern (line 1, column 25)',
    ],
  ])('shows a readable syntax error for the backend 400 on "%s"', async (query, parserLine, readable) => {
    const body =
      `The format of the SparQL query "${query}" is wrong:\nVDS.RDF.Parsing.RdfParseException: ${parserLine}\n` +
      '   at VDS.RDF.Parsing.SparqlQueryParser.TryParseSelectVariables(SparqlQueryParserContext context)\n' +
      '   at OpenTwinsV2.Twins.Controllers.TwinsController.SparQLQueryInTwin(String twinId, String stringQuery) in /src/Twins/Controllers/TwinsController.cs:line 775';
    postQueryTwin.mockRejectedValue({ status: 400, data: body });
    const scene = buildScene();
    await scene.runQuery(query);
    expect(scene.state.error).toBe(`The SPARQL query has a syntax error:\n${readable}`);
    expect(scene.state.error).not.toMatch(/at VDS|TwinsController\.cs|RdfParseException/);
  });

  it('ignores the result of a run superseded by a newer one', async () => {
    let resolveFirst: (rows: unknown) => void = () => undefined;
    postQueryTwin.mockReturnValueOnce(new Promise((resolve) => (resolveFirst = resolve)));
    postQueryTwin.mockResolvedValueOnce([{ s: 'new' }]);
    const scene = buildScene();
    const first = scene.runQuery('SELECT 1');
    await scene.runQuery('SELECT 2');
    resolveFirst([{ s: 'old' }]);
    await first;
    expect((scene.state as SPARQLSceneState).queryResult).toEqual([{ s: 'new' }]);
  });
});
