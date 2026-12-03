import type { TemplatePageCopy } from '@liveworkspace/marketing-site/lib/template-pages';

// What each listed template is for and who uses it, for its page at /templates/<kind> (docs/specs/019-marketing/
// marketing-site.md "Template pages"). Written for each template, never one sentence with its name swapped in: a page
// that only repeats its title reads as thin. lib/template-pages.test.ts checks every listed template has its words
// here, and that no two are the same.
export const TEMPLATE_COPY: Readonly<Record<string, TemplatePageCopy>> = {
  'slide-deck': {
    useFor:
      'Pitching an idea in six slides that tell the story investors and buyers expect: the problem, your answer, the proof and the ask.',
    usedBy: 'Startup founders, sales teams and students presenting a business idea.',
  },
  'live-card': {
    useFor:
      'Sending a card the whole team signs from wherever they are, opened like a real one with everyone’s notes inside.',
    usedBy:
      'Office managers, team leads and colleagues marking a birthday, leaving do or new baby.',
  },
  storyboard: {
    useFor:
      'Planning a short video shot by shot, with timing, a sketch, the action and the sound for each frame.',
    usedBy: 'Video producers, ad agencies and marketers briefing a shoot.',
  },
  'floor-plan': {
    useFor:
      'Drawing a home to scale with its furniture, zones and dimensions, to plan a move, a refit or a listing.',
    usedBy: 'Home owners, renters planning a move, estate agents and interior designers.',
  },
  'working-backwards': {
    useFor:
      'Testing an idea by writing its launch press release and FAQ before anything is built, so the customer value is clear first.',
    usedBy: 'Product managers, founders and teams using Amazon’s PR/FAQ method.',
  },
  article: {
    useFor:
      'Making the case for a change in a written brief: why now, the goals, the plan and the questions still open.',
    usedBy: 'Project leads, consultants and managers asking for a decision.',
  },
  'event-poster': {
    useFor:
      'Announcing an event on a printable A3 poster with a bold title, the date, time and place, a photo and highlights.',
    usedBy: 'Community groups, venues, schools and small event organisers.',
  },
  'year-in-review': {
    useFor:
      'Looking back on a year in a short report: the headline numbers, a timeline of its moments and a thank-you.',
    usedBy: 'Team leads, nonprofits reporting to supporters and founders writing to their company.',
  },
  resume: {
    useFor:
      'Applying for a job with a clean one-page résumé: a short profile, experience on a timeline, skills and education.',
    usedBy: 'Job seekers, graduates and people changing careers.',
  },
  'recipe-card': {
    useFor:
      'Sharing a recipe on two pages, with serves and timings, the ingredients and the method step by step.',
    usedBy: 'Home cooks, food bloggers and families keeping their recipes together.',
  },
  'data-story': {
    useFor:
      'Telling one story in numbers on an A4 infographic, with a headline stat, pictograms and a then-and-now comparison.',
    usedBy: 'Analysts, communications teams and charities sharing their impact.',
  },
  'how-it-works': {
    useFor:
      'Explaining a product or process in five illustrated steps, tall enough for a story or a phone screen.',
    usedBy: 'Marketers, product teams and onboarding designers.',
  },
  versus: {
    useFor:
      'Comparing two options side by side on a social post, with matched pros and cons and a verdict at the foot.',
    usedBy: 'Social media managers, reviewers and creators making comparison content.',
  },
  'social-carousel': {
    useFor:
      'Posting a swipeable LinkedIn or Instagram carousel: a hook, three tips and a call to action on square slides.',
    usedBy: 'Creators, personal brands and B2B marketers posting on LinkedIn.',
  },
  'launch-keynote': {
    useFor:
      'Presenting a launch on stage or on a call, its points building one at a time over a moving background.',
    usedBy: 'Founders announcing a product, product marketers and event speakers.',
  },
  'quarterly-review': {
    useFor:
      'Reviewing a quarter with leadership: the numbers in a chart, goals as progress rings and the roadmap ahead.',
    usedBy: 'Department heads, account managers running a QBR and operations leads.',
  },
  'team-welcome': {
    useFor:
      'Welcoming a new joiner with their manager, their first week, how the team works and who to ask.',
    usedBy: 'Hiring managers, HR teams and team leads onboarding a new starter.',
  },
  'workshop-kickoff': {
    useFor:
      'Opening a workshop with its outcomes, the agenda, how each round runs and the one rule everyone keeps.',
    usedBy: 'Facilitators, consultants and team leads running a working session.',
  },
  'talk-flashcards': {
    useFor:
      'Giving a conference talk from cue cards, with cues for where to pause and the time each card should take.',
    usedBy: 'Conference speakers, meetup presenters and anyone rehearsing a talk.',
  },
  'wedding-toast': {
    useFor:
      'Delivering a warm best-person toast from five cards: a story, meeting the partner, the wishes and the raised glass.',
    usedBy: 'Best men, maids of honour and family members asked to say a few words.',
  },
  'pitch-flashcards': {
    useFor:
      'Rehearsing and delivering a short investor pitch from five cue cards, from the hook to the ask.',
    usedBy: 'Founders at a demo day, accelerator cohorts and pitch competition entrants.',
  },
  'class-presentation': {
    useFor:
      'Giving a class talk from cue cards, with a question to open, the stages to explain and what to remember.',
    usedBy: 'School pupils, students and teachers modelling a presentation.',
  },
  'meeting-notes': {
    useFor:
      'Writing up a meeting with who came, the agenda, the decisions in a table and the actions with their owners.',
    usedBy: 'Team leads, project managers and whoever takes the minutes.',
  },
  'lesson-plan': {
    useFor:
      'Planning an hour-long lesson with objectives, preparation, timings, differentiation and homework.',
    usedBy: 'Teachers, trainee teachers and tutors.',
  },
  'business-proposal': {
    useFor:
      'Winning a client with a proposal that sets out the problem, your approach, a timeline and the price.',
    usedBy: 'Freelancers, agencies and consultants responding to a brief.',
  },
  'design-doc': {
    useFor:
      'Proposing a technical design with its context, goals, the design itself with code, the options weighed and the rollout.',
    usedBy: 'Software engineers, tech leads and architects before building something big.',
  },
  'status-report': {
    useFor:
      'Reporting a project’s month: the headline, each workstream’s status, the budget, the risks and next steps.',
    usedBy: 'Project and programme managers reporting to sponsors.',
  },
  'cover-letter': {
    useFor:
      'Sending a one-page cover letter beside a job application, in three short paragraphs and a sign-off.',
    usedBy: 'Job seekers, graduates and people applying for a new role.',
  },
  'class-lesson': {
    useFor:
      'Teaching a lesson from six slides: what the class will learn, a question, the steps, a check and the homework.',
    usedBy: 'Teachers presenting to a class and trainers running a session.',
  },
  'product-one-pager': {
    useFor:
      'Describing a new feature on one page: the problem, who it is for, what will be built, how it is measured and what is out of scope.',
    usedBy: 'Product managers, founders and engineering leads aligning a team.',
  },
  'research-report': {
    useFor:
      'Writing up a study with its method, findings, recommendations and every source in a footnote.',
    usedBy: 'Researchers, analysts and students writing a dissertation or report.',
  },
  newsletter: {
    useFor:
      'Sending a monthly newsletter with a contents list, a lead story, what is new in a table and what is on.',
    usedBy: 'Small businesses, clubs, schools and internal comms teams.',
  },
  'case-study': {
    useFor:
      'Telling a client success story: the challenge, what was done, the results in a table and the client’s words.',
    usedBy: 'Agencies, B2B marketers and consultants showing their work.',
  },
  'onboarding-handbook': {
    useFor:
      'Giving a new joiner their first month on paper: a first-week checklist, who to ask, the tools, time off and pay.',
    usedBy: 'HR and people teams, office managers and founders.',
  },
  'board-update': {
    useFor:
      'Updating a board each quarter with three numbers, revenue against plan, goals, the one risk and the decision needed.',
    usedBy: 'CEOs, founders and finance leads reporting to a board.',
  },
  certificate: {
    useFor:
      'Awarding a certificate of achievement with the name set large, what it is for, two signatures and a seal.',
    usedBy: 'Teachers, trainers, clubs and course organisers.',
  },
  invitation: {
    useFor:
      'Inviting guests to a celebration with the date, time and place, the dress code and how to reply.',
    usedBy: 'Party hosts, couples and anyone organising a birthday or dinner.',
  },
  'restaurant-menu': {
    useFor:
      'Laying out a one-page menu from starters to drinks, with prices in their own column and dietary marks explained.',
    usedBy: 'Restaurants, cafes, pop-ups and caterers.',
  },
};
