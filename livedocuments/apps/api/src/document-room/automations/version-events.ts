// livedocuments' own triggers' moments, queued where they happen (docs/specs/013-workspace/automations.md "Triggers
// of its own"; blueprint automations.md "Event call sites"): Version Named and Version Restored through the
// platform's version events (@liveworkspace/automations/room version-steps.ts) over livedocuments' kinds, and Agent Made
// Changes through the platform's own. Who did it is a person (an Editor), an agent (an API token, by its name) or a
// rule's own step (its `source`, so the chain rules decide whether it starts another rule).
import {
  VERSION_NAME_DATA,
  VERSION_NAMED_EVENT,
  VERSION_RESTORED_EVENT,
} from '@livedocuments/document/automations';
import {
  queueVersionEvent as queueItemVersionEvent,
  type ItemHost,
  type VersionWho,
} from '@liveworkspace/automations/room';

export {
  hearsEvent as hearsVersion,
  personWho,
  queueAgentChanged,
  ruleWho,
  type VersionWho,
} from '@liveworkspace/automations/room';

const KINDS = {
  named: VERSION_NAMED_EVENT,
  restored: VERSION_RESTORED_EVENT,
  nameData: VERSION_NAME_DATA,
};

/** A tab's version named (`named`) or the tab restored to one (`restored`). `name`: the version's name ('' for an
 *  unnamed one). */
export const queueVersionEvent = (
  host: Pick<ItemHost, 'AUTOMATIONS'>,
  kind: 'named' | 'restored',
  input: { tab: string; version: string; name: string | null; who: VersionWho },
): void => queueItemVersionEvent(host, KINDS, kind, input);
