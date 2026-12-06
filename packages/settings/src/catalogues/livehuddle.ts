// livehuddle's own settings as liveworkspace.app shows them: generated from its Settings catalogue by
// deriveCatalogue (../catalogue.ts). Don't edit by hand: run its settings-site-catalogue test with
// UPDATE_SITE_CATALOGUE=1.
import type { AppCatalogue } from '../catalogue';

export const CATALOGUE: AppCatalogue = {
  shared: [
    {
      key: 'dockButtonNames',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'DockButtonNamesOn',
        off: 'DockButtonNamesOff',
      },
    },
    {
      key: 'middleMousePan',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'MiddleMousePanOn',
        off: 'MiddleMousePanOff',
      },
    },
    {
      key: 'notificationsEnabled',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'NotificationsOn',
        off: 'NotificationsOff',
      },
    },
    {
      key: 'notifyInviteResponse',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'NotifyInviteResponseOn',
        off: 'NotifyInviteResponseOff',
      },
    },
    {
      key: 'notifyMilestones',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'NotifyMilestonesOn',
        off: 'NotifyMilestonesOff',
      },
    },
    {
      key: 'notifyTips',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'NotifyTipsOn',
        off: 'NotifyTipsOff',
      },
    },
    {
      key: 'reduceMotion',
      on: true,
      off: false,
      fallback: false,
      event: {
        category: 'UI',
        on: 'ReduceMotionOn',
        off: 'ReduceMotionOff',
      },
    },
    {
      key: 'suggestNextApp',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'SuggestionsOn',
        off: 'SuggestionsOff',
      },
    },
    {
      key: 'telemetryEnabled',
      on: true,
      off: false,
      fallback: true,
      event: {
        category: 'UI',
        on: 'TelemetryOn',
        off: 'TelemetryOff',
      },
    },
  ],
  categories: [
    {
      id: 'editor',
      label: 'Editor',
      tile: 'editor',
      rows: [
        {
          kind: 'toggle',
          id: 'alignmentGuides',
          label: 'Alignment Guides',
          description:
            'Snap lines while you move or resize, so elements line up with their neighbours.',
          keywords: 'snap lines smart guides align',
          section: 'Canvas',
          key: 'alignmentGuides',
          on: true,
          off: false,
          fallback: true,
          event: {
            category: 'UI',
            on: 'AlignmentGuidesOn',
            off: 'AlignmentGuidesOff',
          },
        },
        {
          kind: 'choice',
          id: 'unusedImageChoice',
          label: 'When I Delete an Unused Image',
          description:
            'After you delete an image nothing else uses: ask whether to delete it from storage too, always delete it from storage, or always keep it.',
          keywords:
            'image picture photo delete remove storage gallery unused remember ask keep prompt',
          section: 'Canvas',
          key: 'unusedImageChoice',
          options: [
            {
              id: 'ask',
              label: 'Ask Every Time',
              value: 'ask',
            },
            {
              id: 'delete',
              label: 'Always Delete',
              value: 'delete',
            },
            {
              id: 'keep',
              label: 'Always Keep',
              value: 'keep',
            },
          ],
          fallback: 'ask',
          event: {
            category: 'UI',
            changed: 'UnusedImages',
          },
        },
      ],
    },
    {
      id: 'appearance',
      label: 'Appearance',
      tile: 'appearance',
      rows: [
        {
          kind: 'toggle',
          id: 'alwaysDaylight',
          label: 'Always Daylight',
          description:
            'Keeps Spaces in bright daylight instead of following your clock through morning, evening and night.',
          keywords:
            'daylight day night time of day clock evening dark sun light always bright spaces lighting',
          section: 'Spaces',
          key: 'alwaysDaylight',
          on: true,
          off: false,
          fallback: false,
          event: {
            category: 'UI',
            on: 'AlwaysDaylightOn',
            off: 'AlwaysDaylightOff',
          },
        },
        {
          kind: 'toggle',
          id: 'wildlife',
          label: 'Wildlife',
          description:
            'Birds, pigeons, butterflies and ducks out of doors in every Space. A Fish Tank keeps its fish either way.',
          keywords:
            'wildlife birds pigeons butterflies ducks animals creatures nature garden outdoors flying distracting motion',
          section: 'Spaces',
          key: 'wildlife',
          on: true,
          off: false,
          fallback: true,
          event: {
            category: 'UI',
            on: 'WildlifeOn',
            off: 'WildlifeOff',
          },
        },
      ],
    },
    {
      id: 'panels',
      label: 'Panels',
      aliases: ['map', 'collaborate'],
      tile: 'panels',
      rows: [
        {
          kind: 'toggle',
          id: 'hearingRing',
          label: 'Audio Proximity Ring',
          description:
            'While you talk, a ring round your character shows where people can hear you. Off, nothing else about your microphone or the call changes.',
          keywords:
            'audio proximity ring hearing range call voice microphone talking who can hear me circle zone show hide',
          section: 'Collaborate',
          key: 'hearingRing',
          on: true,
          off: false,
          fallback: true,
          event: {
            category: 'UI',
            on: 'HearingRingOn',
            off: 'HearingRingOff',
          },
        },
      ],
    },
    {
      id: 'tours',
      label: 'Getting Started',
      aliases: ['/tours'],
      tile: 'tours',
      sectionNotes: {
        'Offer Again':
          'Start a tour from the Get Started button in the bottom bar, left of Tools: it offers the tour for what you are working on. A switch is on until you have taken its tour; switch one back on and close Settings to take it again now.',
      },
      rows: [
        {
          kind: 'toggle',
          id: 'avatarTourSeen',
          label: "Receptionist's Welcome",
          description: 'The Receptionist greets you on the Avatar Pad with what to try first.',
          keywords:
            'receptionist receptionist welcome tour walkthrough onboarding tutorial avatar character walk pad topics ask replay',
          section: 'Offer Again',
          key: 'avatarTourSeen',
          on: false,
          off: true,
          fallback: true,
          event: {
            category: 'UI',
            on: 'AvatarTourSeenOff',
            off: 'AvatarTourSeenOn',
          },
        },
      ],
    },
    {
      id: 'documents',
      label: 'Explorer',
      aliases: ['/spaces'],
      tile: 'folder',
      rows: [
        {
          kind: 'toggle',
          id: 'autoOpenExplorer',
          label: 'Automatically Open Explorer',
          description:
            'Opening the homepage while signed in takes you straight to your Explorer. A link to the homepage from inside the app still shows it.',
          keywords:
            'automatically open explorer redirect home homepage start landing skip straight',
          key: 'autoOpenExplorer',
          on: true,
          off: false,
          fallback: false,
          event: {
            category: 'UI',
            on: 'AutoOpenExplorerOn',
            off: 'AutoOpenExplorerOff',
          },
        },
        {
          kind: 'toggle',
          id: 'homeBanner',
          label: 'Show Home Banner',
          description:
            "The greeting, status pills and large search at the top of Explorer Home. When it's hidden, Home's search sits in the header, as on every other Explorer page.",
          keywords: 'home banner hero greeting welcome header top search explorer hide show close',
          key: 'homeBanner',
          on: true,
          off: false,
          fallback: true,
          event: {
            category: 'UI',
            on: 'HomeBannerOn',
            off: 'HomeBannerOff',
          },
        },
      ],
    },
    {
      id: 'notifications',
      label: 'Account › Notifications',
      tile: 'account',
      rows: [
        {
          kind: 'toggle',
          id: 'joinLeaveSounds',
          label: 'Join and Leave Sounds',
          description:
            'A soft chime when someone arrives in the Space you have open, and a softer one when they leave, even while this tab is in the background.',
          keywords:
            'sound chime audio join leave arrive enter knock bell ding quiet mute background tab presence people',
          section: 'In the Editor',
          key: 'joinLeaveSounds',
          on: true,
          off: false,
          fallback: true,
          event: {
            category: 'UI',
            on: 'JoinLeaveSoundsOn',
            off: 'JoinLeaveSoundsOff',
          },
        },
        {
          kind: 'toggle',
          id: 'notifyDocumentJoin',
          label: 'Someone Joins My Space',
          description: 'A new person opens one of your shared spaces.',
          keywords: 'email join collaborator opened document',
          section: 'Email',
          key: 'notifyDocumentJoin',
          on: true,
          off: false,
          fallback: true,
          event: {
            category: 'UI',
            on: 'NotifyDocumentJoinOn',
            off: 'NotifyDocumentJoinOff',
          },
        },
      ],
    },
  ],
};
