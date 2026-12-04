// The rule body's format in words (docs/specs/026-plan/automations.md "Agents and the CLI", "Describe a Rule"): every
// trigger, condition and step kind with its fields and limits. The one description of a rule that an agent's tools
// (the MCP's change_rules) and Describe a Rule's model are given; readRuleBody checks what comes back. A kind added to
// types.ts is described here too (rule-format.test.ts fails until it is).
import { CROSS_APP_STEPS_MAX, crossAppActions } from '@liveworkspace/automations/cross-app';
import { snapshotActions } from '@liveworkspace/automations/item';
import { ITEM_TITLE_MAX } from '../limits';
import { AUTOMATION_ACTIONS_MAX, AUTOMATION_CONDITIONS_MAX } from './types';

export const RULE_TRIGGER_FORMAT =
  'What starts the rule, exactly one: ' +
  '{"kind":"card_created","status"?:column} (a card added, by anyone or anything, optionally landing in that column); ' +
  '{"kind":"form_response","formTab"?:Form tab} (a form response makes a card); ' +
  '{"kind":"email_received","board"?:board,"sender"?:"ana@example.com" or a domain "@example.com"} (an email to a ' +
  'board’s Email to Board address makes a card; board keeps it to that board, sender to that address or domain, ' +
  'any case; its text may hold {{from}}, the sender’s address, never a recipient); ' +
  '{"kind":"card_moved","types"?:[card types],"from"?:[columns],"to"?:[columns]} (its status changes; types keeps ' +
  'it to cards of those card types, absent any type); ' +
  '{"kind":"field_changed","fields":[fields, at least one]}; ' +
  '{"kind":"comment_added"} (a thread started or replied to); ' +
  '{"kind":"manual"} (Run from a Card: run it with change_rules run); ' +
  '{"kind":"scheduled","every":"day"|"weekday"|"week"|"month","days"?:[0 Sunday to 6 Saturday, for week],' +
  '"dayOfMonth"?:1 to 31 (for month; past the month’s end is its last day),"at":"HH:MM" on the quarter hour}; ' +
  '{"kind":"due_in","days":1 to 30,"at":"HH:MM"} (that many days before a card is due); ' +
  '{"kind":"overdue","at":"HH:MM"} (the day after a card’s due date passed, not in a done column); ' +
  '{"kind":"stuck","days":1 to 90,"at":"HH:MM","statuses"?:[columns]} (daily: cards unchanged that long, outside ' +
  'done columns, once per stretch unchanged); ' +
  '{"kind":"card_archived"}; {"kind":"card_restored"}; ' +
  '{"kind":"checklist_completed"} (the last checklist item is ticked); ' +
  '{"kind":"threads_resolved"} (the last open comment thread on a card is resolved); ' +
  '{"kind":"mentioned","people"?:[people]} (a comment @mentions someone, or one of them); ' +
  '{"kind":"card_unblocked"} (the last open card blocking it is done or archived; the unblocked card runs it); ' +
  '{"kind":"related_done","related":"children"|"linked"} (the last of its children, or of the cards its Card fields ' +
  'point at, reaches a done column; that card runs it); ' +
  '{"kind":"column_limit","status":column,"limit":1 to 500} (a card goes in and the column holds more than the ' +
  'limit; once each time it goes over); ' +
  '{"kind":"incoming_webhook"} (another tool calls the rule’s own address with its secret, made once the rule is ' +
  'saved; the call names the cards, and its JSON body’s values read as {{webhook.<name>}}, up to 5 names deep); ' +
  '{"kind":"pull_request_opened","repositories"?:["owner/name"]}; {"kind":"pull_request_merged",...}; ' +
  '{"kind":"pull_request_closed",...}; ' +
  '{"kind":"pull_request_checks","result":"failing"|"passing","repositories"?:["owner/name"]} (a GitHub pull ' +
  'request the card links, by a Pull Request or Link field or by naming the card, opened ready for review, merged, ' +
  'closed unmerged, or its checks turned failing or passing; heard only once the plan is connected to GitHub, which a ' +
  'person does in the app; repositories, up to 20, keeps it to those, absent every one the plan hears; its text may ' +
  'hold {{pull_request.title}}, {{pull_request.number}} and {{pull_request.url}}, a private repository’s title ' +
  'reading its short name outside a notify message). ' +
  'A time trigger (scheduled, due_in, overdue, stuck) runs once for each card its conditions match (every card with none), ' +
  'up to 100 a moment, at the time in the rule’s timeZone, and has nobody behind it: no who condition, no ' +
  '"trigger" assignee or recipient (nor does an incoming_webhook, an email_received or a GitHub trigger).';

export const RULE_CONDITIONS_FORMAT =
  `Up to ${AUTOMATION_CONDITIONS_MAX}, every one must hold (for a time trigger, they pick its cards): ` +
  '{"kind":"type","types":[card types],"not"?:true}; ' +
  '{"kind":"column","statuses":[columns],"not"?:true}; ' +
  '{"kind":"field","field":field,"op":"is"|"is_not"|"empty"|"not_empty"|"contains"|"not_contains"|"before"|' +
  '"after"|"on_or_before"|"on_or_after"|"less_than"|"more_than","value"?:...} where value is absent for empty and ' +
  'not_empty, a day for the date ops ({"day":"YYYY-MM-DD"} or {"today":±whole days}), a number for less_than and ' +
  'more_than, else text, a number or a list; ' +
  '{"kind":"who","who":[{"person":person} or {"role":"editor"|"participant"|"agent"}],"not"?:true} (who made the ' +
  'change); {"kind":"saved_filter","tab":the board’s tab,"filter":the saved filter’s id}. ' +
  'A condition on a field the card’s type lacks does not hold. Defaults to none.';

export const RULE_STEPS_FORMAT =
  `1 to ${AUTOMATION_ACTIONS_MAX} actions in order, counting those inside an if or a for: ` +
  '{"kind":"move","status":column}; ' +
  '{"kind":"set_field","field":field,"value":{"text":"..."}|{"number":n}|{"list":["..."]}|' +
  '{"date":{"today":±days}} (today is {"date":{"today":0}})|{"date":{"day":"YYYY-MM-DD"}}|' +
  '{"from":another field of the card}} (as the field’s kind takes it: start, due and a Date field a day, as a date ' +
  'or {"text":"YYYY-MM-DD"}; the estimate and a Number, Currency, Percent, Duration or Rating field a number; ' +
  'labels and a Multiple Choice field a list; a Checkbox (flagged too) {"text":"Yes"|"No"}; priority ' +
  '{"text":"urgent"|"high"|"medium"|"low"}; the assignee and a Person field {"text":person}; a Choice field ' +
  '{"text":one of its options}; any other field text); ' +
  '{"kind":"clear_field","field":field} (neither ever sets nor clears a Time Spent, Votes, Comments or Calculated ' +
  'field); ' +
  '{"kind":"assign","to":{"person":person}|{"trigger":true} (whoever triggered it)|{"nobody":true}|' +
  '{"rotate":[2 to 10 people]} (each run the next, in turn)}; ' +
  '{"kind":"add_label","label":"..."}; {"kind":"remove_label","label":"..."}; ' +
  '{"kind":"comment","text":"..."} (a new thread on the card, by Automation); ' +
  '{"kind":"flag"}; {"kind":"unflag"}; {"kind":"archive"}; ' +
  '{"kind":"create_card","type":card type,"title":"...","status"?:column,"copy"?:["assignee","labels","due"],' +
  '"linkField"?:a Card field of the new card pointing back}; at most one a run; ' +
  '{"kind":"email","to":{"assignee":true}|{"trigger":true}|{"person":person}|{"addresses":["ana@example.com",' +
  '1 to 10]}|{"field":an Email field},"subject":"... up to 200","body":"..."} (a person of the plan with an ' +
  "account; addresses the person asked for, never made up; or the address in the card's Email field: each address " +
  'can unsubscribe, and a plan sends at most 50 such emails a day); ' +
  '{"kind":"set_type","type":card type,"map"?:[{"from":a field of any card type,"to":a field of the new type or ' +
  '"description"}, up to 13, each "to" once]} (its column must suit the new type; fields map by name and kind on ' +
  'their own, and "map" names fields whose names differ, winning over name matching and replacing the target\'s ' +
  'value); ' +
  '{"kind":"set_colour","colour":"#rrggbb"|null}; {"kind":"restore"} (out of the archive); ' +
  '{"kind":"copy_card","status"?:column} (a copy of the card, in its column or that one; counts as the run’s one ' +
  'new card); {"kind":"add_checklist","items":["... up to 200",1 to 20]} (unticked; an item already there is ' +
  'left out); {"kind":"link_card","field":a Card field,"to":{"card":card id}|{"trigger":true}} (trigger: the card ' +
  'that started it, inside a for only); ' +
  '{"kind":"mention","to":{"assignee":true}|{"trigger":true}|{"person":person},"text":"..."} (a thread ' +
  '@mentioning them, their Inbox and a mention email); {"kind":"resolve_threads"}; ' +
  '{"kind":"wait","hours":1 to 720} (top level only, up to 3 a rule: the steps after it run when the time is up, ' +
  'if the conditions still hold); ' +
  '{"kind":"notify","via":"webhook"|"slack"|"teams","webhook":the webhook’s id from the plan’s Webhooks dialog,' +
  '"text":"..."} (top level only, up to 5 a rule; only an Editor of the whole plan can name one); ' +
  '{"kind":"ai","task":"summarise","field"?:a Text or Long Text field (absent: a comment)}, ' +
  '{"kind":"ai","task":"card_type","set":true (set it)|false (comment the suggestion)} or ' +
  '{"kind":"ai","task":"triage","priority":true|false,"labels":true|false (at least one true)} (the AI actions: ' +
  'top level only, up to 3 a rule, each one of the plan’s 100 AI steps a day); ' +
  // Steps in other apps: the shared kinds' own formats (liveworkspace automations.md "Steps in other apps").
  `${crossAppActions()
    .map((a) => a.format)
    .join(
      '; ',
    )} (steps in other apps: up to ${CROSS_APP_STEPS_MAX} a rule, each run as you, only on items you can edit); ` +
  // The snapshot steps: the shared kinds' own formats (automations.md "Snapshot steps").
  `${snapshotActions()
    .map((a) => a.format)
    .join(
      '; ',
    )} (the snapshot steps: top level only, of the whole plan; on a time trigger only a scheduled rule ` +
  'with no conditions and no card steps, which then runs once for the plan); ' +
  '{"kind":"if","conditions":[conditions],"then":[actions],"else":[actions]} (actions only inside: no if, for, ' +
  'notify, ai or wait); ' +
  '{"kind":"for","related":{"kind":"linked","field"?:a Card field}|{"kind":"blocked_by"}|{"kind":"blocking"}|' +
  '{"kind":"children"}|{"kind":"saved_filter","tab":tab,"filter":id},"conditions":[conditions on the related card],' +
  '"then":[1 to 10 actions, no if, for, create_card, copy_card, notify, ai or wait]} (each related card, up to ' +
  '100). ' +
  'Text (a comment, a text value, an email body, a message, up to 2,000 characters; a new card’s title, up to ' +
  `${ITEM_TITLE_MAX}) may hold values: ` +
  '{{card.title}}, {{card.key}}, {{card.url}}, {{card.assignee}}, {{card.column}}, {{card.due}}, ' +
  '{{card.field.<Field Name>}}, {{person}} (who triggered it), {{rule}}, {{now}}, {{now.date}}, {{now + 3d}} and ' +
  '{{now - 1d}}; inside a for, {{trigger.title}}, {{trigger.key}} and {{trigger.url}} name the card that started ' +
  'it. Defaults to none: a rule with no action saves off.';
