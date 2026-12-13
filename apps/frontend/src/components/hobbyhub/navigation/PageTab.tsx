import { createLink, type LinkComponent } from "@tanstack/react-router"

import { PageTabAnchor } from "@/components/hobbyhub/navigation/PageTab/PageTabAnchor"

const PageTabLink = createLink(PageTabAnchor)

/**
 * One tab of `PageTabs`: a link, because the tab lives in the URL
 * (`/groups?tab=discover`, `/my-events?tab=hosted`), drawn as the kit's filter chip.
 */
export const PageTab: LinkComponent<typeof PageTabAnchor> = (props) => <PageTabLink {...props} />
