import type { TemplatePageCopy } from '@liveworkspace/marketing-site/lib/template-pages';

// What each listed template is for and who uses it, for its page at /templates/<kind> (docs/specs/019-marketing/
// marketing-site.md "Template pages"). Written for each template, never one sentence with its name swapped in: a page
// that only repeats its title reads as thin. lib/template-pages.test.ts checks every listed template has its words
// here, and that no two are the same.
export const TEMPLATE_COPY: Readonly<Record<string, TemplatePageCopy>> = {
  'photo-edit': {
    useFor:
      'Seeing a photo edit done with layers: a warm-up, a vignette through a mask and a crop sized for an Instagram post.',
    usedBy:
      'Social media managers, small shops editing product photos and people learning layer masks.',
  },
  'model-keyring': {
    useFor:
      'Making a 3D-printable name keyring: type a name over the raised letters and export it for the printer.',
    usedBy:
      'Hobbyists with a 3D printer, schools teaching 3D design and makers selling personalised gifts.',
  },
  'model-door-sign': {
    useFor:
      'Printing a door sign with raised lettering and countersunk screw holes, ready to put up.',
    usedBy: 'Offices labelling rooms, home makers and craft sellers.',
  },
  'model-coaster': {
    useFor:
      'Printing a round coaster with a raised rim and a word in the middle, a quick first print or a gift.',
    usedBy: 'People new to 3D printing, cafes branding their tables and gift makers.',
  },
  'model-phone-stand': {
    useFor:
      'Printing a desk stand that holds a phone upright, with a lip to stop it sliding and a gap for the cable.',
    usedBy: 'Home office workers, makers and people tidying up their desk.',
  },
  'model-cable-tidy': {
    useFor:
      'Printing a block that holds three cables at the edge of a desk, screwed down at each end.',
    usedBy: 'Desk setup enthusiasts, office managers and hobbyist makers.',
  },
  'model-wall-hook': {
    useFor:
      'Printing a strong coat hook, laid on its side so the layers carry the load, with screw holes in its back.',
    usedBy: 'Home makers fixing up a hallway and students learning to design for print strength.',
  },
  'model-pen-pot': {
    useFor:
      'Printing a six-sided pen pot with walls thick enough to print cleanly on most machines.',
    usedBy: 'Teachers running a first 3D design lesson, artists and desk organisers.',
  },
  'model-plant-label': {
    useFor:
      'Printing a plant label on a stake, with the plant’s name raised so it stays readable outdoors.',
    usedBy: 'Gardeners, allotment holders and school garden clubs.',
  },
  'logo-design': {
    useFor:
      'Exploring a logo in six lockups on their own artboards, plus a palette, then keeping the one that works.',
    usedBy: 'Founders naming a new business, freelance designers and students building a brand.',
  },
  'wireframe-mobile-app': {
    useFor:
      'Sketching a shopping app’s main screens, from onboarding and sign in to a product and checkout.',
    usedBy: 'Product designers, founders validating an app idea and UX students.',
  },
  'wireframe-website': {
    useFor:
      'Laying out a product website before it is designed: a landing page, pricing and sign in.',
    usedBy: 'Web designers, marketers planning a site and agencies scoping a build.',
  },
  'wireframe-dashboard': {
    useFor:
      'Planning a web app’s core screens: an overview dashboard, a data table and the settings page.',
    usedBy: 'SaaS product designers, developers and product managers.',
  },
  'wireframe-tablet-app': {
    useFor: 'Sketching a tablet app’s discovery feed, messages and profile for the bigger screen.',
    usedBy: 'Product designers working on iPad apps and UX students.',
  },
  'wireframe-watch-app': {
    useFor:
      'Designing for the wrist: a glance, a list and a notification, the three screens most watch apps need.',
    usedBy: 'App designers adding a watch companion and wearable startups.',
  },
  'logo-lockups': {
    useFor:
      'Trying a mark with its name every way it can sit: above, beside, stacked, divided and in a pill.',
    usedBy: 'Brand designers, founders and marketers preparing logo variants.',
  },
  'logo-wordmarks': {
    useFor:
      'Exploring type-led logos, from a plain wordmark and monogram to spaced capitals and an accented initial.',
    usedBy: 'Designers working on a name-only brand and founders without a symbol yet.',
  },
  'logo-emblems': {
    useFor:
      'Exploring contained logos such as a badge, a seal, a stamp or a hexagon, for brands that want a crest.',
    usedBy: 'Breweries, coffee shops, clubs and the designers who brand them.',
  },
  'logo-marks': {
    useFor:
      'Exploring a symbol that stands alone as an app icon or avatar, from a disc and rings to an initial or a star.',
    usedBy: 'App makers needing an icon and designers developing a brand mark.',
  },
  'wireframe-social-app': {
    useFor:
      'Sketching a social app’s main flows: the feed, stories, a post, posting, notifications and a profile.',
    usedBy: 'Product designers, founders of community apps and UX students.',
  },
  'wireframe-delivery-app': {
    useFor: 'Planning a delivery app from shop and search to the cart and live order tracking.',
    usedBy: 'Designers in food and grocery delivery, and founders pitching a marketplace.',
  },
  'wireframe-travel-app': {
    useFor:
      'Sketching a travel app’s journey: flight search, results, a boarding pass and places to explore.',
    usedBy: 'Travel startups, product designers and UX bootcamp students.',
  },
  'wireframe-ride-app': {
    useFor:
      'Planning a ride app’s flow from sign in and choosing where to, to the ride arriving and its updates.',
    usedBy: 'Mobility startups, product designers and students studying app flows.',
  },
  'wireframe-music-app': {
    useFor:
      'Sketching a music app’s browse, search and now playing screens, plus a podcast episode.',
    usedBy: 'Audio app designers, indie developers and UX students.',
  },
  'wireframe-app-onboarding': {
    useFor:
      'Designing an app’s first run: welcome, sign up, a verification code, permissions and the empty first screen.',
    usedBy: 'Product designers improving activation and growth teams testing sign-up.',
  },
  'wireframe-online-store': {
    useFor:
      'Planning an online store’s pages, from the shop and a product to the cart and checkout.',
    usedBy: 'Ecommerce founders, web designers and agencies building stores.',
  },
  'wireframe-blog': {
    useFor: 'Laying out a blog with its latest posts, an article page and a contact page.',
    usedBy: 'Writers starting a blog, web designers and content teams.',
  },
  'wireframe-company-site': {
    useFor:
      'Planning a company site’s home, team, help and contact pages before the visual design starts.',
    usedBy: 'Small businesses, web agencies and marketing teams redoing their site.',
  },
  'wireframe-project-tool': {
    useFor: 'Sketching a work app’s board, task list, calendar and team screens on a laptop frame.',
    usedBy: 'SaaS designers and product teams building productivity software.',
  },
  'wireframe-team-inbox': {
    useFor: 'Planning a shared inbox: the inbox, a conversation, notifications and settings.',
    usedBy: 'Designers of support and messaging tools, and product managers speccing them.',
  },
  'wireframe-video-app': {
    useFor: 'Sketching a video app for tablets: browse, search, watch and a profile.',
    usedBy: 'Streaming and media product teams, and UX students.',
  },
  'wireframe-fitness-watch': {
    useFor:
      'Designing watch screens for a workout, heart rate and an interval timer, glanceable mid-run.',
    usedBy: 'Fitness app designers and wearable product teams.',
  },
  'wireframe-watch-music': {
    useFor: 'Designing a music app’s watch faces for what is playing and what is up next.',
    usedBy: 'Designers adding a watch companion to a music or podcast app.',
  },
  'logo-brand-board': {
    useFor:
      'Handing over a brand on five pages: the logo, the mark and icons, the colours, the type and the logo on dark.',
    usedBy: 'Freelance designers delivering to a client and founders briefing a team.',
  },
  'wireframe-launch-site': {
    useFor:
      'Clicking through a launch site before it is built: landing, pricing, sign up, verification and the first screen, all linked.',
    usedBy: 'Founders preparing a launch, product designers and growth marketers.',
  },
  'wireframe-account-settings': {
    useFor:
      'Prototyping an account area you can click through: the profile, editing it, settings and help.',
    usedBy: 'Product designers tidying up account flows and developers planning them.',
  },
  'wireframe-class-booking': {
    useFor:
      'Prototyping how someone books a fitness class, from studios nearby to paying and the booking, all linked.',
    usedBy: 'Gym and studio owners, booking app startups and UX designers.',
  },
};
