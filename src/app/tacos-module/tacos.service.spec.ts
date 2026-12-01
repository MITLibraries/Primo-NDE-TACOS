import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  provideHttpClientTesting,
  HttpTestingController,
} from '@angular/common/http/testing';
import { TacosService } from './tacos.service';
import { TacosConfigService } from './tacos-config/tacos-config.service';
import { buildLogSearchEventQuery } from './tacos-query/tacos-query.builder';
import { MixpanelTrackingService } from './mixpanel/mixpanel-tracking.service';

describe('TacosService', () => {
  let service: TacosService;
  let httpTesting: HttpTestingController;
  let tacosConfigServiceMock: jasmine.SpyObj<TacosConfigService>;
  let fakeTacosUrl: string;
  let fakeSourceSystem: string;
  let mixpanelTrackingMock: jasmine.SpyObj<MixpanelTrackingService>;

  beforeEach(() => {
    fakeTacosUrl = 'https://fake-tacos.test/graphql';
    fakeSourceSystem = 'nde-sandbox';
    tacosConfigServiceMock = jasmine.createSpyObj(
      'TacosConfigService',
      {},
      {
        tacosUrl: fakeTacosUrl,
        sourceSystem: fakeSourceSystem,
        displayRecs: false,
      },
    );
    mixpanelTrackingMock = jasmine.createSpyObj('MixpanelTrackingService', [
      'trackRecommendationReturned',
    ]);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        TacosService,
        { provide: TacosConfigService, useValue: tacosConfigServiceMock },
        { provide: MixpanelTrackingService, useValue: mixpanelTrackingMock },
      ],
    });

    service = TestBed.inject(TacosService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  describe('getTacosResponse', () => {
    it('makes POST request to URL from TacosConfigService', () => {
      const searchTerm = 'foo';

      service.getTacosResponse(searchTerm).subscribe();

      const req = httpTesting.expectOne(fakeTacosUrl);
      expect(req.request.method).toBe('POST');
      req.flush({});
    });

    it('sends correct GraphQL query and variables in request body', () => {
      const searchTerm = 'foo';
      const { query, variables } = buildLogSearchEventQuery(
        searchTerm,
        fakeSourceSystem,
      );

      service.getTacosResponse(searchTerm).subscribe();

      const req = httpTesting.expectOne(fakeTacosUrl);
      expect(req.request.body.query).toBe(query);
      expect(req.request.body.variables).toEqual(variables);
      req.flush({});
    });

    it('sets correct headers', () => {
      const searchTerm = 'foo';

      service.getTacosResponse(searchTerm).subscribe();

      const req = httpTesting.expectOne(fakeTacosUrl);
      expect(req.request.headers.get('Accept')).toBe('application/json');
      expect(req.request.headers.get('Content-Type')).toBe('application/json');
      req.flush({});
    });

    it('handles special characters in searchTerm safely', () => {
      const searchTerm = 'foo"bar\\baz';

      service.getTacosResponse(searchTerm).subscribe();

      const req = httpTesting.expectOne(fakeTacosUrl);
      expect(req.request.body.variables.searchTerm).toBe(searchTerm);
      req.flush({});
    });

    it('logs HTTP errors and completes without emitting a response', () => {
      const consoleErrorSpy = spyOn(console, 'error');
      let completed = false;

      service.getTacosResponse('foo').subscribe({
        next: () => fail('Expected no response after an HTTP error'),
        complete: () => {
          completed = true;
        },
      });

      const req = httpTesting.expectOne(fakeTacosUrl);
      req.flush('Server error', {
        status: 500,
        statusText: 'Internal Server Error',
      });

      expect(consoleErrorSpy).toHaveBeenCalled();
      expect(completed).toBe(true);
    });
  });

  describe('Mixpanel tracking', () => {
    it('tracks when TACOS returns recommendations, even when displayRecs is false', () => {
      service.getTacosResponse('foo').subscribe();

      httpTesting.expectOne(fakeTacosUrl).flush({
        data: {
          logSearchEvent: {
            phrase: 'foo',
            detectors: {
              suggestedResources: [
                { title: 'A', url: 'https://a.test' },
                { title: 'B', url: 'https://b.test' },
              ],
            },
          },
        },
      });

      expect(
        mixpanelTrackingMock.trackRecommendationReturned,
      ).toHaveBeenCalledOnceWith({
        search_term: 'foo',
        source_system: fakeSourceSystem,
        display_recs: false,
        recommendation_count: 2,
      });
    });

    it('does not track when suggestedResources is empty', () => {
      service.getTacosResponse('corn').subscribe();

      httpTesting.expectOne(fakeTacosUrl).flush({
        data: {
          logSearchEvent: {
            phrase: 'corn',
            detectors: { suggestedResources: [] },
          },
        },
      });

      expect(
        mixpanelTrackingMock.trackRecommendationReturned,
      ).not.toHaveBeenCalled();
    });

    it('does not track when detectors is missing', () => {
      service.getTacosResponse('foo').subscribe();

      httpTesting.expectOne(fakeTacosUrl).flush({
        data: { logSearchEvent: { phrase: 'foo', detectors: null } },
      });

      expect(
        mixpanelTrackingMock.trackRecommendationReturned,
      ).not.toHaveBeenCalled();
    });
  });
});
