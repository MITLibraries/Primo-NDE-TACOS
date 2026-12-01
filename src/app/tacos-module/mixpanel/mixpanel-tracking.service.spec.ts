import { TestBed } from '@angular/core/testing';
import mixpanel from 'mixpanel-browser';
import { MixpanelTrackingService } from './mixpanel-tracking.service';
import { TacosConfigService } from '../tacos-config/tacos-config.service';

describe('MixpanelTrackingService', () => {
  const props = {
    search_term: 'foo',
    source_system: 'nde',
    display_recs: false,
    recommendation_count: 1,
  };
  let trackSpy: jasmine.Spy;
  let initSpy: jasmine.Spy;
  let config: { mixpanelToken: string; mixpanelApiHost: string };

  beforeEach(() => {
    trackSpy = jasmine.createSpy('track');
    initSpy = spyOn(mixpanel, 'init').and.returnValue({
      track: trackSpy,
    } as any);
    config = {
      mixpanelToken: 'test-token',
      mixpanelApiHost: 'https://api-eu.mixpanel.com',
    };
    TestBed.configureTestingModule({
      providers: [{ provide: TacosConfigService, useValue: config }],
    });
  });

  it('does nothing when no token is configured', () => {
    config.mixpanelToken = '';

    TestBed.inject(MixpanelTrackingService).trackRecommendationReturned(props);

    expect(initSpy).not.toHaveBeenCalled();
    expect(trackSpy).not.toHaveBeenCalled();
  });

  it('initializes once with autocapture off and tracks the event', () => {
    const service = TestBed.inject(MixpanelTrackingService);

    service.trackRecommendationReturned(props);
    service.trackRecommendationReturned(props);

    expect(initSpy).toHaveBeenCalledOnceWith(
      'test-token',
      jasmine.objectContaining({
        api_host: 'https://api-eu.mixpanel.com',
        autocapture: false,
        track_pageview: false,
      }),
      'tacos',
    );
    expect(trackSpy).toHaveBeenCalledTimes(2);
    expect(trackSpy).toHaveBeenCalledWith(
      'tacos_recommendation_returned',
      props,
    );
  });

  it('swallows SDK errors', () => {
    const consoleErrorSpy = spyOn(console, 'error');
    trackSpy.and.throwError('boom');

    expect(() =>
      TestBed.inject(MixpanelTrackingService).trackRecommendationReturned(
        props,
      ),
    ).not.toThrow();
    expect(consoleErrorSpy).toHaveBeenCalled();
  });
});
