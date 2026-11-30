// An image picker's gallery in its spaces (liveworkspace/docs/specs/006-media/media.md "Team galleries", "In the
// editors"): on a team's item the team's pictures come first under the team's name, then the person's own under My
// Work; on their own item, their own alone, with no heading. Each picker draws its own tiles (`renderTiles`), told
// whose they are, so a team's picture carries no Delete there (its admins delete it in the Explorer).
import type { ReactNode } from 'react';
import type { ImageSummary } from '@liveworkspace/api-schema/image-summary';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideUser, lucideUsers } from '@liveworkspace/icons/lucide';

const TeamGlyph = lucideGlyph(lucideUsers, 12);
const MineGlyph = lucideGlyph(lucideUser, 12);

export type PickerGallerySection = {
  key: string;
  label: string;
  team: boolean;
  images: ImageSummary[];
};

/** The list in its spaces: the team's first (as the list holds them), then the person's own. One section, unnamed
 *  in the picker, when there is no team's. */
export function pickerGallerySections(gallery: readonly ImageSummary[]): PickerGallerySection[] {
  const team = gallery.find((image) => image.team)?.team;
  const own = gallery.filter((image) => !image.team);
  if (!team) return [{ key: 'own', label: 'My Work', team: false, images: own }];
  return [
    {
      key: `team:${team.id}`,
      label: team.name || 'Team',
      team: true,
      images: gallery.filter((image) => image.team),
    },
    { key: 'own', label: 'My Work', team: false, images: own },
  ];
}

export function PickerGallerySections({
  gallery,
  renderTiles,
}: {
  gallery: readonly ImageSummary[];
  renderTiles: (images: ImageSummary[], whose: { team: boolean }) => ReactNode;
}) {
  const sections = pickerGallerySections(gallery);
  if (sections.length === 1) return <>{renderTiles(sections[0]!.images, { team: false })}</>;
  return (
    <div className="space-y-4">
      {sections.map((section) => (
        <section key={section.key} aria-label={section.label} data-picker-space={section.key}>
          <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
            <span aria-hidden className="flex text-slate-400 dark:text-slate-500">
              {section.team ? <TeamGlyph /> : <MineGlyph />}
            </span>
            <span className="truncate">{section.label}</span>
            <span className="font-medium normal-case tracking-normal text-slate-400 dark:text-slate-500">
              {section.images.length}
            </span>
          </h3>
          {section.images.length > 0 ? (
            renderTiles(section.images, { team: section.team })
          ) : (
            // Only My Work's can be empty: a team's section is drawn only with its pictures.
            <p className="text-xs text-slate-500 dark:text-slate-400">Your own images show here.</p>
          )}
        </section>
      ))}
    </div>
  );
}
