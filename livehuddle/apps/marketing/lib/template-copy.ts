import type { TemplatePageCopy } from '@liveworkspace/marketing-site/lib/template-pages';

// What each listed template is for and who uses it, for its page at /templates/<kind> (docs/specs/019-marketing/
// marketing-site.md "Template pages"). Written for each template, never one sentence with its name swapped in: a page
// that only repeats its title reads as thin. lib/template-pages.test.ts checks every listed template has its words
// here, and that no two are the same.
export const TEMPLATE_COPY: Readonly<Record<string, TemplatePageCopy>> = {
  'virtual-office': {
    useFor:
      'Giving a remote team an office to walk into, with rooms for focus, meetings and a coffee, so people can drop in on each other.',
    usedBy: 'Remote and hybrid teams who miss bumping into each other.',
  },
  'coworking-space': {
    useFor:
      'Working alongside others on an open floor, stepping into a phone booth for a call and meeting at the coffee bar.',
    usedBy: 'Freelancers, co-working communities and distributed startups.',
  },
  'team-pod': {
    useFor:
      'Giving a small team its own corner, with four desks together and a table for a short daily stand-up.',
    usedBy: 'Small agile teams and squads within a larger remote company.',
  },
  'all-hands-hall': {
    useFor:
      'Holding a town hall or demo day with a stage and rows of seats, so the room faces whoever is speaking.',
    usedBy: 'Company leaders, internal comms teams and event hosts.',
  },
  'focus-library': {
    useFor:
      'Working quietly with others nearby, at study desks or in a reading nook, with pods to step into for a call.',
    usedBy: 'Students studying together, writers and teams holding focus hours.',
  },
  'training-room': {
    useFor:
      'Running a training session with a small stage for the trainer and tables for group work.',
    usedBy: 'Trainers, L&D teams and facilitators running workshops.',
  },
  'rooftop-bar': {
    useFor:
      'Hosting after-work drinks on a terrace, with a long bar and lounges where small groups can talk.',
    usedBy: 'Social committees, remote teams on a Friday and community organisers.',
  },
  cafe: {
    useFor:
      'Meeting for a casual catch-up at a counter, a shared table or a sofa nook, without the feel of a meeting room.',
    usedBy: 'Mentors and mentees, friends and teammates having a one-to-one.',
  },
  'garden-retreat': {
    useFor:
      'Taking a meeting outdoors in a fenced garden, with a summer house to gather in and places to sit.',
    usedBy: 'Teams wanting a calmer setting for a planning day or a one-to-one.',
  },
  'city-park': {
    useFor:
      'Strolling and chatting in a park with benches, a picnic table, a fountain and a bandstand.',
    usedBy: 'Remote teams taking a walking break and communities holding a social.',
  },
  'company-campus': {
    useFor:
      'Putting the whole company in one place to walk round, with offices, an auditorium, a bar and a games room.',
    usedBy: 'Fully remote companies and growing startups building a shared home.',
  },
  'conference-venue': {
    useFor:
      'Running a day of talks with a main stage, breakout rooms, a foyer bar and a courtyard for the breaks.',
    usedBy: 'Conference organisers, meetup hosts and companies running an internal summit.',
  },
  'startup-hq': {
    useFor:
      'Giving a small company a home with a studio of desks, a town hall, a kitchen bar and a garden with pods.',
    usedBy: 'Early-stage startups and small remote companies.',
  },
  'school-quad': {
    useFor:
      'Teaching and studying together with a lecture hall, classrooms, a library and a canteen round a quad.',
    usedBy: 'Teachers, online schools and student societies.',
  },
  'hotel-and-suites': {
    useFor:
      'Hosting a gathering across three floors, with a lobby bar, a ballroom, private suites and a rooftop terrace.',
    usedBy: 'Event hosts running a retreat, a launch party or a multi-room social.',
  },
  'coworking-tower': {
    useFor:
      'Running a co-working building on three floors, with hot desks, phone booths and an event floor.',
    usedBy: 'Co-working operators, communities and remote company hubs.',
  },
  'expo-hall': {
    useFor:
      'Running a trade show with sponsor booths round a keynote stage, a food court and a meeting room.',
    usedBy: 'Event organisers, industry associations and companies hosting a virtual expo.',
  },
  'beach-offsite': {
    useFor:
      'Taking the team somewhere fun for an offsite, with a beach hut to meet in and a campfire to gather round.',
    usedBy: 'Remote teams planning an offsite and social committees.',
  },
  'arcade-lounge': {
    useFor:
      'Playing together in an arcade with twenty machines, a snack bar, a party room and a chill lounge.',
    usedBy: 'Gaming communities, team socials and friends hanging out.',
  },
  'games-night-den': {
    useFor: 'Hosting a cosy games night with games tables, pool, foosball and darts round a fire.',
    usedBy: 'Friends, clubs and remote teams holding a regular social.',
  },
  'sports-bar': {
    useFor:
      'Watching the big game together in a bar with a screen lounge, ping-pong, pool and foosball.',
    usedBy: 'Sports fans, social clubs and teams gathering for a match.',
  },
  'family-house': {
    useFor:
      'Meeting family and friends in a home on two floors, with a living room by the fire and a playroom.',
    usedBy: 'Families spread across cities and friends keeping in touch.',
  },
  'city-townhouse': {
    useFor:
      'Hosting a small group in a townhouse with a kitchen-diner, a glass home office and a roof terrace.',
    usedBy: 'Small teams, flatmates and friends who want a place of their own.',
  },
  'country-cottage': {
    useFor:
      'Spending time together in a cottage with a farmhouse kitchen, a snug, a pond garden and an attic studio.',
    usedBy: 'Writing groups, small teams on a retreat and families.',
  },
  'music-hall': {
    useFor:
      'Putting on a gig with a stage, a standing floor, a foyer bar, a green room and a cloakroom.',
    usedBy: 'Musicians, DJs and community venues streaming a show.',
  },
  'festival-field': {
    useFor:
      'Running an open-air festival with a main stage, a crowd field, food stalls, a bar tent and a campfire.',
    usedBy: 'Festival organisers, music communities and large team celebrations.',
  },
  'interview-suite': {
    useFor:
      'Running interviews with a waiting area, closed interview rooms with signs to knock at and a debrief room.',
    usedBy: 'Recruiters, hiring panels and companies interviewing remotely.',
  },
  'client-lounge': {
    useFor:
      'Hosting clients with a front desk, a lounge, a pitch room, a boardroom and a quiet room for private talks.',
    usedBy: 'Agencies, consultancies and sales teams meeting prospects.',
  },
  'document-room': {
    useFor:
      'Meeting round one file shown live on a big wall screen, with two rows of chairs facing it.',
    usedBy: 'Teams reviewing a plan, a design or a report together.',
  },
  classroom: {
    useFor:
      'Teaching a class with desks facing a screen and three breakout rooms, each with a timer for group work.',
    usedBy: 'Teachers, tutors and trainers running live lessons online.',
  },
  'hackathon-hall': {
    useFor:
      'Running a hackathon with team tables, a demo stage, a mentor room, a nap room and a snack bar.',
    usedBy: 'Hackathon organisers, engineering teams and student societies.',
  },
  'art-gallery': {
    useFor:
      'Showing work in a gallery of photo walls, with a sculpture hall, a talk room and a foyer café.',
    usedBy: 'Artists, photography clubs and schools holding an exhibition.',
  },
  'wellness-studio': {
    useFor:
      'Taking time out together with a yoga studio, a meditation room, a gym, a nap room and a juice bar.',
    usedBy: 'People teams running wellbeing sessions and wellness coaches.',
  },
  'sprint-studio': {
    useFor:
      'Giving a product team a home with desk islands, a stand-up corner, a retro room and a planning room.',
    usedBy: 'Agile product teams, scrum masters and engineering managers.',
  },
  'onboarding-centre': {
    useFor:
      'Walking a new hire through their first day along a signposted trail of numbered stations.',
    usedBy: 'HR teams, people operations and managers welcoming new starters.',
  },
  'networking-mixer': {
    useFor:
      'Hosting a meetup evening with high tables, a host’s stage, a speed-networking row and a quiet corner.',
    usedBy: 'Meetup organisers, professional networks and alumni groups.',
  },
  'celebration-hall': {
    useFor:
      'Throwing a party with a dance floor, a DJ stage and karaoke, a buffet, a photo booth and a fire outside.',
    usedBy: 'Teams marking a milestone, end-of-year parties and birthday hosts.',
  },
  'riverside-town': {
    useFor:
      'Meeting in a whole town with a river, a station, buses on a loop, a square, a pub and a park.',
    usedBy: 'Large communities, role-play groups and companies wanting a place to explore.',
  },
  'mountain-lodge': {
    useFor:
      'Holding an offsite in the pines with a lodge hall, a planning room, a dining room and cabins by a river.',
    usedBy: 'Leadership teams planning the year and remote teams on retreat.',
  },
  'career-fair': {
    useFor:
      'Running a careers day with employer booths, an info desk, interview rooms and a waiting lounge.',
    usedBy: 'Universities, careers services and recruitment teams.',
  },
  hospital: {
    useFor:
      'Meeting on a ward laid out with a reception, a nurses’ station, patient rooms and a consultation room.',
    usedBy: 'Healthcare trainers, simulation teams and nursing schools.',
  },
};
