// The template family each template belongs to (docs/specs/013-workspace/default-folders.md
// "Entries"): the one map that routes a new space made from a family to its
// default folder. A family is a set of ordinary templates; none has one today.
// A Record over TemplateKind, so a new template kind does not compile until it is mapped.

import type { TemplateFamilyOrNone } from '@livehuddle/api-schema';
import type { TemplateKind } from './templates';

const TEMPLATE_FAMILY: Record<TemplateKind, TemplateFamilyOrNone> = {
  'blank-session': null,
  'virtual-office': null,
  'coworking-space': null,
  'team-pod': null,
  'all-hands-hall': null,
  'focus-library': null,
  'training-room': null,
  'rooftop-bar': null,
  cafe: null,
  'garden-retreat': null,
  'city-park': null,
  'company-campus': null,
  'conference-venue': null,
  'startup-hq': null,
  'school-quad': null,
  'hotel-and-suites': null,
  'coworking-tower': null,
  'expo-hall': null,
  'beach-offsite': null,
  'arcade-lounge': null,
  'games-night-den': null,
  'sports-bar': null,
  'family-house': null,
  'city-townhouse': null,
  'country-cottage': null,
  'music-hall': null,
  'festival-field': null,
  'interview-suite': null,
  'client-lounge': null,
  'document-room': null,
  classroom: null,
  'hackathon-hall': null,
  'art-gallery': null,
  'wellness-studio': null,
  'sprint-studio': null,
  'onboarding-centre': null,
  'networking-mixer': null,
  'celebration-hall': null,
  'riverside-town': null,
  'mountain-lodge': null,
  'career-fair': null,
  hospital: null,
};

/** The family a document made from this template belongs to; null for no template or no family. */
export function templateFamilyOf(kind: TemplateKind | null): TemplateFamilyOrNone {
  return kind === null ? null : TEMPLATE_FAMILY[kind];
}
