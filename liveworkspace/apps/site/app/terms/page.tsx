import { lucideGlyph } from '@livediagram/ui';
import {
  lucideDownload,
  lucideGift,
  lucideHandshake,
  lucideScale,
} from '@liveworkspace/icons/lucide';
import type { Metadata } from 'next';
import { LegalPage, type LegalHighlight, type LegalSection } from '@/components/LegalPage';
import { SECURITY_ADVISORY_URL } from '@liveworkspace/sites/security';
import { CONTACT_URL, LEGAL_UPDATED } from '@/lib/legal';
import { proOn } from '@liveworkspace/subscription-ui/flag';

export const metadata: Metadata = {
  title: 'Terms of Use · liveworkspace',
  description:
    'The terms for liveworkspace and its apps (livediagram, liveplanner, livedocuments, livedesign, livehuddle and liveknowledge): what you agree to, and what the free service promises.',
  alternates: { canonical: '/terms' },
  openGraph: {
    title: 'Terms of Use · liveworkspace',
    description:
      'The terms for liveworkspace and its apps (livediagram, liveplanner, livedocuments, livedesign, livehuddle and liveknowledge): what you agree to, and what the free service promises.',
    url: '/terms',
    siteName: 'liveworkspace',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Terms of Use · liveworkspace',
    description:
      'The terms for liveworkspace and its apps (livediagram, liveplanner, livedocuments, livedesign, livehuddle and liveknowledge): what you agree to, and what the free service promises.',
  },
};

const GiftIcon = lucideGlyph(lucideGift, 20);
const HandshakeIcon = lucideGlyph(lucideHandshake, 20);
const DownloadIcon = lucideGlyph(lucideDownload, 20);
const ScaleIcon = lucideGlyph(lucideScale, 20);

const HIGHLIGHTS: LegalHighlight[] = [
  {
    icon: <GiftIcon />,
    ...(proOn()
      ? {
          title: 'Free to use',
          body: 'Every app is free, with generous limits. Pro, if you choose it, raises them.',
        }
      : {
          title: 'Completely free',
          body: 'Every app, every feature. No paywalls, no subscriptions.',
        }),
  },
  {
    icon: <HandshakeIcon />,
    title: 'Yours to own',
    body: 'You own what you make. We only store and show it for you.',
  },
  {
    icon: <DownloadIcon />,
    title: 'Yours to take',
    body: 'Export your documents, or close your account, any time.',
  },
  {
    icon: <ScaleIcon />,
    title: 'Fair use',
    body: 'Keep it legal, and don’t spoil the apps for anyone else.',
  },
];

// The one set of terms for liveworkspace.app and every app in it (liveworkspace/docs/specs/010-site/site.md
// "Privacy and terms"), built from the apps' own terms, which said the same things app by app. What only one
// app does is in that app's section.
const SECTIONS: LegalSection[] = [
  {
    id: 'your-account',
    title: 'Your account',
    body: (
      <>
        <p>
          You can use every app without an account. If you create one, it signs you in to all of
          them. You are responsible for what happens under your account and for keeping access to
          your email address secure, since that is how you sign in. Closing your liveworkspace
          account from any app that uses it closes it for all of them.
        </p>
      </>
    ),
  },
  {
    id: 'your-content',
    title: 'Your content',
    body: (
      <>
        <p>
          You own what you make. We do not claim ownership of it. You grant us the limited
          permission we need to store, process and display it so we can provide the Service to you
          and to the people you share it with. You are responsible for your content, and for having
          the right to use anything you add to it.
        </p>
      </>
    ),
  },
  {
    id: 'sharing',
    title: 'Sharing',
    body: (
      <>
        <p>
          When you create a share link, anyone with it can open the document; an editor link lets
          them change it. You decide who gets a link, you can protect it with a password or an
          expiry, and you can revoke it at any time. Treat share links like keys.
        </p>
      </>
    ),
  },
  {
    id: 'sharing-to-the-community',
    title: 'Sharing to the Community',
    body: (
      <>
        <p>Each app&rsquo;s Community is a public gallery. When you share a document to it:</p>
        <ul>
          <li>
            <strong>It becomes public.</strong> Anyone, with or without an account, can find it,
            view it and make their own copy. Copies are theirs, and stay theirs if you later remove
            your post.
          </li>
          <li>
            <strong>It stays live.</strong> The Community shows the document&rsquo;s latest saved
            version, so later changes are public too, along with its document and tab names.
          </li>
          <li>
            <strong>You choose how you are credited.</strong> Posts are anonymous unless you turn
            that off.
          </li>
          <li>
            <strong>You give us permission to show it publicly</strong> in the Community and in
            places that point to it, for as long as it is shared. You still own it, and you can
            remove it at any time, unless it has been hidden after reports.
          </li>
          <li>
            <strong>Only share what is yours to share.</strong> It must not contain anyone&rsquo;s
            personal information without their permission, and beyond the rules below, it must not
            be spam, advertising, or offensive, hateful, sexual or violent.
          </li>
        </ul>
        <p>
          Anyone can report a post. A post several people report is hidden automatically and for
          good; nobody reviews posts by hand. We may still take down a post where the law requires
          it. If you believe a post infringes your rights, report it or contact us.
        </p>
      </>
    ),
  },
  {
    id: 'api-access',
    title: 'API access',
    body: (
      <>
        <p>
          You can create API tokens on liveworkspace.app to use the apps programmatically, from the
          command line, a script or an AI tool. A token acts as your account in every app&rsquo;s
          API, and in our MCP server, which reaches every app but livehuddle, or only reads, if you
          make it read-only, so keep it secret and revoke any that might have been exposed. You are
          responsible for what is done with your tokens. We may apply rate limits to keep the
          Service healthy. If you connect a third-party or AI tool, you authorise it to act for you
          with that access, until you revoke its token, and what it does is done by you. The
          tool&rsquo;s own terms and privacy policy govern what it does with what it reads.
        </p>
        <p>
          If you add a connection, you choose where the messages your items&rsquo; automation rules
          post (or, as a team&rsquo;s admin, the team&rsquo;s) are sent, and the service at that
          address handles them under its own terms.
        </p>
      </>
    ),
  },
  {
    id: 'ai-features',
    title: 'AI features',
    body: (
      <>
        <p>
          Some features use AI to answer, summarise, draft or change what you are making (a 3D
          model). They run only when you use them, and the{' '}
          <a href="/privacy#ai-features">Privacy Policy</a> says what each one sends and to whom.
        </p>
        <ul>
          <li>
            <strong>Check what it writes.</strong> AI output can be wrong, incomplete or similar to
            what it gives others. You are responsible for reviewing it and for how you use it, and
            for having the right to use what you ask it about.
          </li>
          <li>
            <strong>Check before you print.</strong> A 3D model, whoever or whatever made it, and
            its print estimate are guides: sizes, fits, strength, time, filament and cost can differ
            on your printer. You are responsible for checking a model before printing it and for
            what you make and how it is used.
          </li>
          <li>
            <strong>Built-in AI</strong> comes with daily limits, which may change, and is provided
            on the same &ldquo;as is&rdquo; basis as the rest of the Service.
          </li>
          <li>
            <strong>Your own key.</strong> If you or your team add an AI provider&rsquo;s key, that
            provider bills the key&rsquo;s owner and its own terms govern the calls on it. A team
            key is the team admins&rsquo; to set and to remove.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'the-forum',
    title: 'The Forum',
    body: (
      <p>
        What you post in the Community Forum is public, shown with the name your account shows, and
        the acceptable use rules below apply to it. Each post is checked automatically before it is
        listed, and one that does not pass is not shown to others. You can edit or delete your own
        posts at any time.
      </p>
    ),
  },
  {
    id: 'communications',
    title: 'Communications',
    body: (
      <>
        <p>
          We send sign-in codes when you ask for them, and, if you have an account, account and
          service emails, notifications about your work and a short onboarding series, and, if you
          turn them on, phone notifications. You can turn off the notifications and onboarding
          emails, and each kind of phone notification, in Settings. We do not send advertising.
        </p>
      </>
    ),
  },
  {
    id: 'calls',
    title: 'Calls, cameras and screen sharing',
    body: (
      <>
        <p>
          In livehuddle, what you say, show on camera or share from your screen reaches the people
          who can hear you, live. We do not record it. It is your content like anything else you
          add, so the rules below apply to it, and only share a screen or a camera picture you have
          the right to show. To keep the free service affordable, calls may sometimes be limited to
          audio, or paused, while everything else in a Space carries on.
        </p>
      </>
    ),
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable use',
    body: (
      <>
        <p>Do not use the Service to:</p>
        <ul>
          <li>break the law or infringe someone else&rsquo;s rights;</li>
          <li>store or share malicious, harmful or illegal content;</li>
          <li>disrupt the Service or gain unauthorised access to it or its infrastructure;</li>
          <li>get around its limits or rate limits, including the daily limits on built-in AI;</li>
          <li>abuse it in a way that degrades it for other people.</li>
        </ul>
        <p>
          Good-faith security research that you report to us privately, through{' '}
          <a href={SECURITY_ADVISORY_URL}>GitHub&rsquo;s private advisory form</a>, is authorised
          and does not breach these rules.
        </p>
      </>
    ),
  },
  {
    id: 'availability-and-changes',
    title: 'Availability and changes',
    body: (
      <>
        <p>
          {proOn()
            ? 'The Service is free to use, with generous limits; paid plans raise some of them. '
            : 'The Service is free to use, with no feature behind a paywall. '}
          We work to keep it running, but provide it &ldquo;as is&rdquo; and &ldquo;as
          available&rdquo;, without warranties of any kind. We may change, suspend or discontinue
          any part of it, and we may update these terms; if we make significant changes, we will
          update the date at the top.
        </p>
      </>
    ),
  },
  {
    id: 'limitation-of-liability',
    title: 'Limitation of liability',
    body: (
      <>
        <p>
          To the fullest extent allowed by law, we are not liable for any indirect, incidental or
          consequential damages, or for any loss of data or profits, arising from your use of the
          Service. You can export your documents at any time, or, with an account, download
          everything you own as one file.
        </p>
      </>
    ),
  },
  {
    id: 'termination',
    title: 'Termination',
    body: (
      <>
        <p>
          You can stop using the Service at any time. We may suspend or end access where these terms
          are breached.
        </p>
      </>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <>
        <p>
          Questions about these terms? Reach us through our <a href={CONTACT_URL}>contact form</a>.
        </p>
      </>
    ),
  },

  {
    id: 'the-software',
    title: 'The software',
    body: (
      <p>
        The apps&rsquo; source code (livediagram, liveplanner, livedocuments, livedesign, livehuddle
        and liveknowledge) is public and MIT-licensed, and that licence governs the code itself.
        These terms cover your use of the hosted apps on their .app addresses and liveworkspace.app.
      </p>
    ),
  },
];

export default function Terms() {
  return (
    <LegalPage
      title="Terms of Use"
      path="/terms"
      updated={LEGAL_UPDATED}
      highlights={HIGHLIGHTS}
      sections={SECTIONS}
      intro={
        <p>
          These terms cover your use of <strong>liveworkspace.app</strong>, including your
          liveworkspace account, and the hosted apps <strong>livediagram.app</strong>,{' '}
          <strong>liveplanner.app</strong>, <strong>livedocuments.app</strong>,{' '}
          <strong>livedesign.app</strong>, <strong>livehuddle.app</strong> and{' '}
          <strong>liveknowledge.app</strong> (together, the &ldquo;Service&rdquo;), operated by the
          liveworkspace team (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By using the Service you agree to
          them. If you do not agree, please do not use it. They are the same for every app, and work
          alongside our <a href="/privacy">Privacy Policy</a>, which explains what the Service does
          with your data.
        </p>
      }
    />
  );
}
