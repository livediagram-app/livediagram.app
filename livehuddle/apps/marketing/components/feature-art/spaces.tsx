// The template cards (docs/specs/019-marketing/marketing-site.md "Card illustrations"): the Spaces a team starts
// from, each its own template preview as the picker shows it. The cards that show a Space in use are real captures
// (./captures).

import { TemplatePreview } from '@livehuddle/template-previews';
import type { TemplateKind } from '@livehuddle/templates';
import { Frame } from '@liveworkspace/marketing-site/components/feature-art/shared';
import { at } from './card-delay';

/** Spaces to start from: four of them, the Virtual Office, the Team Pod, the Coworking Space and the All-Hands Hall. */
export function FourSpacesArt() {
  const kinds: TemplateKind[] = ['virtual-office', 'team-pod', 'coworking-space', 'all-hands-hall'];
  return (
    <Frame canvas>
      <div className="absolute inset-0 grid grid-cols-4 gap-2 p-2.5">
        {kinds.map((kind, i) => (
          <div
            key={kind}
            className={`fa-a-pop flex items-center justify-center overflow-hidden rounded-md border bg-white p-1 dark:bg-slate-900 [&_svg]:h-full [&_svg]:w-full ${
              i === 0
                ? 'border-brand-500 ring-2 ring-brand-500/25'
                : 'border-slate-200 dark:border-slate-700'
            }`}
            style={at(0.2 + i * 0.25)}
          >
            <TemplatePreview kind={kind} />
          </div>
        ))}
      </div>
    </Frame>
  );
}

/**
 * A Space for every meeting: the Spaces a meeting starts from, side by side as the template picker shows them, each
 * its own preview and name: the Team Pod for the stand-up, the Interview Suite and the Client Lounge for people from
 * outside, and the Classroom.
 */
export function EveryMeetingArt() {
  const spaces: { kind: TemplateKind; name: string }[] = [
    { kind: 'team-pod', name: 'Team Pod' },
    { kind: 'interview-suite', name: 'Interview Suite' },
    { kind: 'client-lounge', name: 'Client Lounge' },
    { kind: 'classroom', name: 'Classroom' },
  ];
  return (
    <Frame canvas>
      <div className="absolute inset-0 grid grid-cols-4 gap-2 p-2.5">
        {spaces.map(({ kind, name }, i) => (
          <div
            key={kind}
            className={`fa-a-pop flex flex-col overflow-hidden rounded-md border bg-white dark:bg-slate-900 ${
              i === 0
                ? 'border-brand-500 ring-2 ring-brand-500/25'
                : 'border-slate-200 dark:border-slate-700'
            }`}
            style={at(0.2 + i * 0.25)}
          >
            <div className="flex min-h-0 flex-1 items-center justify-center p-1 [&_svg]:h-full [&_svg]:w-full">
              <TemplatePreview kind={kind} />
            </div>
            <p className="truncate border-t border-slate-100 px-0.5 py-0.5 text-center text-[7.5px] font-semibold leading-tight text-slate-700 dark:border-slate-800 dark:text-slate-200">
              {name}
            </p>
          </div>
        ))}
      </div>
    </Frame>
  );
}
