import { isMachineLearningConfigured } from '../../../src/utils/utils.plugin';

const allUrls = {
  mlApiUrl: 'http://kmlops',
  inferencePipelinesApiUrl: 'http://pipelines',
  bentloyApiUrl: 'http://bentloy',
};

describe('isMachineLearningConfigured', () => {
  it('is configured when the three URLs are set', () => {
    expect(isMachineLearningConfigured(allUrls)).toBe(true);
  });

  it('is not configured when any URL is missing', () => {
    expect(isMachineLearningConfigured({ ...allUrls, mlApiUrl: undefined })).toBe(false);
    expect(isMachineLearningConfigured({ ...allUrls, inferencePipelinesApiUrl: '' })).toBe(false);
    expect(isMachineLearningConfigured({ ...allUrls, bentloyApiUrl: undefined })).toBe(false);
  });

  it('treats a whitespace-only URL as missing', () => {
    expect(isMachineLearningConfigured({ ...allUrls, bentloyApiUrl: '   ' })).toBe(false);
  });

  it('ignores the legacy opentrackApiUrl', () => {
    const { inferencePipelinesApiUrl, ...withoutPipelines } = allUrls;
    expect(isMachineLearningConfigured({ ...withoutPipelines, opentrackApiUrl: 'http://old' })).toBe(false);
  });

  it('is not configured without settings', () => {
    expect(isMachineLearningConfigured(undefined)).toBe(false);
    expect(isMachineLearningConfigured({})).toBe(false);
  });
});
