import { Injectable, inject } from '@angular/core';
import mixpanel, { Mixpanel } from 'mixpanel-browser';
import { TacosConfigService } from '../tacos-config/tacos-config.service';

export const RECOMMENDATION_RETURNED_EVENT = 'tacos_recommendation_returned';

export interface RecommendationReturnedProps {
  search_term: string;
  source_system: string;
  display_recs: boolean;
  recommendation_count: number;
}

/**
 * Sends analytics events to Mixpanel.
 *
 * Tracking is a no-op unless a `mixpanelToken` is configured. Uses a named
 * Mixpanel instance with autocapture, page views and session replay disabled
 * so it cannot interfere with the Primo host page or any other Mixpanel
 * instance on it. Failures never propagate to the host page.
 */
@Injectable({
  providedIn: 'root',
})
export class MixpanelTrackingService {
  private config = inject(TacosConfigService);
  private client?: Mixpanel;

  trackRecommendationReturned(props: RecommendationReturnedProps): void {
    this.track(RECOMMENDATION_RETURNED_EVENT, { ...props });
  }

  private track(event: string, props: Record<string, unknown>): void {
    try {
      this.getClient()?.track(event, props);
    } catch (err) {
      console.error('MixpanelTrackingService.track error:', err);
    }
  }

  private getClient(): Mixpanel | undefined {
    const token = this.config.mixpanelToken;
    if (!token) {
      return undefined;
    }
    if (!this.client) {
      this.client = mixpanel.init(
        token,
        {
          api_host: this.config.mixpanelApiHost,
          autocapture: false,
          track_pageview: false,
          record_sessions_percent: 0,
          persistence: 'localStorage',
        },
        'tacos',
      );
    }
    return this.client;
  }
}
