# Development Requests naming and route compatibility

Public navigation and the request listing now use **Development Requests** in place of Tools Wanted. The creation page is titled **Submit a Development Request**, with **Submit a Request** for its entry point and **Publish request** for the final publishing action. Form and detail labels use request terminology; the existing optional reward/recognition field retains its meaning.

The canonical public route is `/community/requests`, including `/new` and request-ID detail pages. Existing `/community/bounties/:path*` links permanently redirect with their query parameters preserved. Internal API paths, permissions, data structures and database tables remain compatible with the existing backend.

Existing deployed OAuth services validate legacy return paths. The website accepts canonical request return destinations and maps them to the already-allowed legacy path for authentication; after sign-in, the permanent website redirect returns visitors to the canonical request page. No backend deployment or SQL migration is required.

Validation: 147 frontend tests and production build passed. Regression tests cover legacy list/new/detail redirects, filter/pagination preservation, authenticated request creation pages and canonical-path sign-in compatibility. Browser acceptance covered the renamed listing, publishing entry, legacy filtered links and 390px layout without horizontal overflow; temporary viewport settings were reset.

Local preview: http://localhost:3000/community/requests . The current local frontend reads the existing remote API; actual OAuth callbacks and write-origin restrictions remain governed by that backend's configuration. No production records were created or edited during acceptance.
