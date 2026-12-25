'use strict';

/**
 * What HelloRun may do with each activity provider.
 *
 * This file records permission, not ambition. A capability is allowed only when it is
 * listed under `allowed` with evidence that the provider's terms permit it. Everything
 * else is denied, including names nobody has thought of yet. Runner consent does not
 * change an entry here, because consent does not override provider terms.
 *
 * To allow something new: obtain written permission, record it in the controlled
 * compliance record, then change this file in a reviewed commit.
 */

const CAPABILITIES = Object.freeze([
  'connect',
  'privateView',
  'persist',
  'backgroundSync',
  'eventProof',
  'organizerDisplay',
  'rankings',
  'certificates',
  'achievements',
  'analytics',
  'export'
]);

function freezeProvider(provider) {
  for (const grant of Object.values(provider.allowed)) {
    Object.freeze(grant.scopes);
    Object.freeze(grant);
  }
  Object.freeze(provider.allowed);
  return Object.freeze(provider);
}

const PROVIDERS = Object.freeze({
  strava: freezeProvider({
    id: 'strava',
    label: 'Strava',
    releaseFlag: 'STRAVA_PRIVATE_VIEWER_ENABLED',
    policySource: 'https://www.strava.com/legal/api_policy',
    policyReviewedOn: '2026-12-25',
    allowed: {
      connect: {
        evidence: 'docs/implementation/private-strava-viewer-launch.md',
        purpose: 'Let a runner authorize a private view of their own activities.',
        retention: 'Encrypted tokens until disconnect, deauthorization or account deletion.',
        scopes: ['read', 'activity:read']
      },
      privateView: {
        evidence: 'docs/implementation/private-strava-viewer-launch.md',
        purpose: 'Show a runner their own recent activities when they ask.',
        retention: 'None. The response is request-scoped.',
        scopes: ['activity:read']
      }
    }
  }),
  // Guidance only: HelloRun records that the runner finished a setup in another app.
  coros_strava_bridge: freezeProvider({
    id: 'coros_strava_bridge',
    label: 'COROS via Strava',
    releaseFlag: 'STRAVA_PRIVATE_VIEWER_ENABLED',
    policySource: 'docs/reference/architecture/integrations/coros-partner-api-readiness.md',
    policyReviewedOn: '2026-12-25',
    allowed: {}
  }),
  // Feasibility experiment. Its code is not loaded by the server.
  coros_mcp: freezeProvider({
    id: 'coros_mcp',
    label: 'COROS MCP',
    releaseFlag: 'COROS_DIRECT_INTEGRATION_ENABLED',
    policySource: 'https://support.coros.com/hc/en-us/articles/53181619102996-Build-on-COROS-MCP',
    policyReviewedOn: null,
    allowed: {}
  }),
  coros_partner: freezeProvider({
    id: 'coros_partner',
    label: 'COROS Partner API',
    releaseFlag: 'COROS_DIRECT_INTEGRATION_ENABLED',
    policySource: 'docs/reference/architecture/integrations/coros-partner-api-readiness.md',
    policyReviewedOn: null,
    allowed: {}
  })
});

module.exports = { CAPABILITIES, PROVIDERS };
