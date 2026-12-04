'use client';

// The footer's mount of Report a Bug (liveworkspace/docs/specs/007-community/bug-reports.md "Where it is"): each app's
// ChromeControls places it with its app and the cluster's button classes; the person comes from the app's session
// (an account's address, or none for a guest or someone signed out), the Community service from the build
// (NEXT_PUBLIC_COMMUNITY_API, production's when unset) and the version from its build id.
import { useMemo } from 'react';
import { COMMUNITY_API_URL } from '@liveworkspace/community';
import { useDeferredAuth } from '@liveworkspace/workbench/components/providers/deferred-auth';
import type { BugReportApp } from '../index';
import { BugReportButton } from './BugReportButton';

const communityBase = () => process.env.NEXT_PUBLIC_COMMUNITY_API || COMMUNITY_API_URL;
const buildId = () => process.env.NEXT_PUBLIC_BUILD_ID || undefined;

export function BugReportControl({ app, className }: { app: BugReportApp; className: string }) {
  const { isSignedIn, user, getToken } = useDeferredAuth();
  const email = isSignedIn ? (user?.email ?? null) : null;
  const reporter = useMemo(() => ({ email, getToken }), [email, getToken]);
  return (
    <BugReportButton
      app={app}
      base={communityBase()}
      reporter={reporter}
      appVersion={buildId()}
      className={className}
    />
  );
}
