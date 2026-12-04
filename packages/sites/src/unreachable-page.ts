// What an app's router answers a page load it forwards to liveworkspace (the Explorer, the Community, the sign-in
// pages) when liveworkspace can't be reached or doesn't answer in time (liveworkspace/docs/specs/003-accounts/
// accounts.md "When the accounts site doesn't answer", "An app's router"). Before, the browser showed the plain line
// naming the origin ("router: liveworkspace at … could not be reached", Work Tracker 1082). Now a calm page in the
// platform's look (calm-page.ts): what happened, that nothing was lost, Try Again (the same address) and the status
// page.
import { calmPage, isPageLoad } from './calm-page';

export { isPageLoad };

export const UNREACHABLE_PAGE_COPY = {
  title: 'This Page Couldn’t Load',
  body: 'liveworkspace, which serves this page, didn’t answer. Nothing you made was lost: your work is saved in its app.',
  retry: 'Try Again',
  status: 'Check the status page',
} as const;

/** The page, with the forward's status (502 or 504) and `no-store`. `statusHref` is liveworkspace's status page. */
export function unreachablePage(status: number, statusHref: string): Response {
  const { title, body, retry, status: statusLink } = UNREACHABLE_PAGE_COPY;
  return calmPage({
    status,
    title,
    body,
    icon: 'cloud-alert',
    marker: 'router-unreachable',
    primary: { label: retry, href: '' },
    links: [{ label: statusLink, href: statusHref }],
  });
}
