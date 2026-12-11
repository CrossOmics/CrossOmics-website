# Role guide subpages

## Design

The user requested two guide subpages explaining tool maintainer and platform administrator access through flowcharts. Preserve the existing guide text outside the maintainer section, with two links replacing its detailed role workflows. Use the existing blue/white website styling. Render accessible HTML steps with visible arrow connectors, including the two alternative maintainer invitation routes. Avoid adding a diagram library or embedding an image so text, links and mobile layouts remain usable.

Tool maintainer: published-tool prerequisite; signed-in Contributor ID; administrator invitation OR existing-maintainer proposal with strict majority; candidate acceptance before the seven-day expiry; tool management and public records. Platform administrator: GitHub account; Contributor ID; arrangement with the platform team; operator verification and grant; Administration. The administrator flow describes existing manual authorization and does not introduce a self-service grant form.

## Execution

- Add a failing route test covering the two public guide pages, links and truthful permission workflows.
- Add shared guide/flowchart presentation and responsive styles; implement both pages.
- Replace the parent guide's detailed role paragraphs with the two page entries.
- Verify route tests, TypeScript, desktop/mobile diagrams and direct action links. Use the existing development server and preserve other project changes.


## Verification

- The new route test failed before implementation because the guide entries and subpages were absent.
- Existing route and new workflow tests passed: 71/71, no skipped tests.
- Production build passed in an isolated temporary checkout after the mobile connector adjustment. The user's development server remained running on port 3064.
- Verified parent guide links, both role pages, maintainer branch/merge diagrams and 390px mobile bounds in the browser. Restored the normal viewport.
- Role access remains unchanged. These are public instructional pages with links to existing account/management pages, not new permission-grant endpoints.
