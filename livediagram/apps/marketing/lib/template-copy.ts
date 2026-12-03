import type { TemplatePageCopy } from '@liveworkspace/marketing-site/lib/template-pages';

// What each listed template is for and who uses it, for its page at /templates/<kind> (docs/specs/019-marketing/
// marketing-site.md "Template pages"). Written for each template, never one sentence with its name swapped in: a page
// that only repeats its title reads as thin. lib/template-pages.test.ts checks every listed template has its words
// here, and that no two are the same.
export const TEMPLATE_COPY: Readonly<Record<string, TemplatePageCopy>> = {
  mindmap: {
    useFor:
      'Getting every idea about one topic out of heads and onto the page, then seeing how they group into branches before anyone writes a plan.',
    usedBy:
      'Teams planning an offsite or launch, students revising a subject and writers outlining a talk.',
  },
  'mindmap-tree': {
    useFor:
      'Turning a topic into a tidy outline that reads left to right, when the order of the branches matters as much as the ideas on them.',
    usedBy:
      'Project leads breaking down scope, teachers planning a unit and anyone drafting a long report.',
  },
  'mindmap-bubble': {
    useFor:
      'Describing one thing with a ring of words and the evidence behind each, so a brand, a persona or a character gets a shared vocabulary.',
    usedBy:
      'Brand and marketing teams, copywriters, and teachers running a describing-words lesson.',
  },
  orgchart: {
    useFor:
      'Showing who reports to whom, where the teams sit and which roles are still open, on one page everybody can read.',
    usedBy:
      'HR and people teams, founders hiring their first managers, and new starters finding their way.',
  },
  retrospective: {
    useFor:
      'Running a team retrospective from start to finish: gather notes on what went well and what to improve, vote, then leave with owned actions.',
    usedBy: 'Scrum masters, agile coaches and engineering managers at the end of every sprint.',
  },
  flowchart: {
    useFor:
      'Mapping a process step by step with the standard symbols, including the loops and exceptions that usually live only in someone’s head.',
    usedBy:
      'Operations analysts, developers documenting logic and students learning process notation.',
  },
  swimlane: {
    useFor:
      'Showing which role or team does each step of a process, so the hand-offs and waiting points between them stand out.',
    usedBy:
      'Business analysts, operations managers and consultants mapping work across departments.',
  },
  'decision-tree': {
    useFor:
      'Walking through a decision as a chain of yes or no questions until every path ends in a clear outcome.',
    usedBy:
      'Release managers, support teams writing triage rules and analysts explaining a choice.',
  },
  'approval-workflow': {
    useFor:
      'Drawing how a request moves through sign-off, including what happens when it is sent back for rework or declined.',
    usedBy:
      'Finance and procurement teams, operations leads and anyone automating an approval chain.',
  },
  'data-flow': {
    useFor:
      'Showing where data enters a system, which processes change it and where it is stored, without getting lost in the code.',
    usedBy:
      'System analysts, security reviewers and developers explaining an architecture to auditors.',
  },
  'bpmn-process': {
    useFor:
      'Modelling a business process in standard BPMN, with pools, events, gateways and message flows a process engine or analyst can read.',
    usedBy: 'Process architects, business analysts and teams preparing work for automation.',
  },
  swot: {
    useFor:
      'Weighing strengths, weaknesses, opportunities and threats with the evidence beside each, then turning the grid into moves.',
    usedBy:
      'Strategy leads, founders writing a plan, and students analysing a company for coursework.',
  },
  timeline: {
    useFor:
      'Laying out a year of milestones on one line so everyone sees what is done, what is next and where today falls.',
    usedBy: 'Project and programme managers, and teams sharing a plan with stakeholders.',
  },
  'milestone-timeline': {
    useFor:
      'Showing a launch year to scale, with phases beneath and each milestone called out above or below the line.',
    usedBy:
      'Product marketing teams, launch managers and agencies presenting a schedule to clients.',
  },
  'milestone-timeline-vertical': {
    useFor:
      'Telling a story through time down the page, a year on one side and what happened on the other, ending with what comes next.',
    usedBy:
      'Founders writing a company history, comms teams and anyone building an anniversary page.',
  },
  venn: {
    useFor:
      'Finding where ideas overlap, naming each intersection and the sweet spot where all three circles meet.',
    usedBy: 'Product managers framing an opportunity, designers, and teachers comparing concepts.',
  },
  journey: {
    useFor:
      'Following a customer through each stage of an experience, with what they do, think and feel, and where it hurts.',
    usedBy: 'UX researchers, service designers and customer experience teams.',
  },
  fishbone: {
    useFor:
      'Digging into the causes of a problem by sorting likely reasons into categories before deciding what to fix.',
    usedBy:
      'Quality and operations teams, engineers after an incident, and Lean and Six Sigma practitioners.',
  },
  pyramid: {
    useFor:
      'Showing how a strategy builds from purpose at the top down to the initiatives that deliver it, tier by tier.',
    usedBy:
      'Leadership teams setting direction and consultants explaining a strategy on one slide.',
  },
  flywheel: {
    useFor:
      'Drawing a growth loop where each stage feeds the next, with the numbers that push it faster and the friction that slows it.',
    usedBy: 'Growth teams, founders and marketing leads explaining how the business compounds.',
  },
  gantt: {
    useFor:
      'Scheduling a project week by week, with workstreams, owners, dependencies and a launch milestone on one chart.',
    usedBy: 'Project managers, agencies and small teams that want a plan without a project tool.',
  },
  'comparison-table': {
    useFor:
      'Putting options side by side, feature by feature, so the cost and the recommended choice are plain to see.',
    usedBy:
      'Buyers choosing software, product teams comparing plans and anyone writing a recommendation.',
  },
  'system-architecture': {
    useFor:
      'Explaining how a system fits together, from clients and the edge through services to data, with each connection labelled.',
    usedBy:
      'Software architects, tech leads writing a design review and engineers onboarding a new hire.',
  },
  'er-diagram': {
    useFor:
      'Designing or documenting a database: the tables, their keys and how they relate, with the multiplicity on every line.',
    usedBy: 'Backend developers, data engineers and students learning relational modelling.',
  },
  'sequence-diagram': {
    useFor:
      'Showing the order of calls between people and services in one interaction, including the replies and the alternative paths.',
    usedBy: 'Developers designing an API flow, architects and testers writing scenarios.',
  },
  'prioritization-matrix': {
    useFor:
      'Sorting a long list by impact and effort so the team agrees on quick wins first and big bets next.',
    usedBy: 'Product managers grooming a backlog and teams planning a quarter.',
  },
  roadmap: {
    useFor:
      'Sharing what the team is working on now, next and later by theme, without promising dates it cannot keep.',
    usedBy: 'Product managers, startup founders and teams updating stakeholders.',
  },
  'raci-matrix': {
    useFor:
      'Agreeing who is responsible, accountable, consulted and informed for each task before a project starts.',
    usedBy: 'Programme managers, PMOs and leads of cross-team launches.',
  },
  'user-story-map': {
    useFor:
      'Laying out a product’s user activities and stories, then slicing them into releases that each deliver something whole.',
    usedBy: 'Product owners, agile teams starting a new product and business analysts.',
  },
  'affinity-map': {
    useFor:
      'Making sense of a pile of research notes by grouping them into themes and insights the whole team can vote on.',
    usedBy: 'UX researchers after interviews, design teams and product discovery squads.',
  },
  'lean-coffee': {
    useFor:
      'Running an agenda-less meeting where people propose topics, vote, and talk through them one timed slot at a time.',
    usedBy: 'Agile communities of practice, team leads and meetup organisers.',
  },
  brainstorm: {
    useFor:
      'Collecting as many ideas as possible on one question, then clustering them into themes and voting on the best.',
    usedBy: 'Workshop facilitators, product teams and anyone running an ideas session.',
  },
  'workshop-board': {
    useFor:
      'Opening a long workshop with a check-in, goals, a timed agenda and ground rules everyone can see.',
    usedBy: 'Facilitators, consultants and team leads running offsites and design sprints.',
  },
  'town-hall': {
    useFor:
      'Hosting an all-hands Q&A where the audience posts and upvotes questions while the panel works through them.',
    usedBy: 'Internal comms teams, CEOs and event hosts running company meetings.',
  },
  'pub-quiz': {
    useFor:
      'Running a quiz night online with timed rounds, a team scoreboard and a tie-breaker kept hidden until it is needed.',
    usedBy: 'Social committees, remote teams and teachers running an end-of-term quiz.',
  },
  'icebreaker-questions': {
    useFor:
      'Warming up a meeting by spinning a random question and a random person, two minutes each on the clock.',
    usedBy: 'Team leads starting a remote meeting and facilitators opening a workshop.',
  },
  'two-truths-and-a-lie': {
    useFor:
      'Helping a group get to know each other: everyone shares three statements and the room votes on the lie.',
    usedBy: 'New teams, onboarding cohorts and community hosts.',
  },
  'would-you-rather': {
    useFor:
      'Getting a quiet room talking with light dilemmas, each with a ready-made poll so people pick a side.',
    usedBy: 'Remote teams in a social slot, teachers and meetup hosts.',
  },
  'people-bingo': {
    useFor:
      'Getting people to mingle by finding a teammate who matches each square before the timer runs out.',
    usedBy: 'Event organisers, onboarding leads and teams meeting in person for the first time.',
  },
  'business-model-canvas': {
    useFor:
      'Describing how a business creates and captures value in nine blocks, from customers and channels to costs and revenue.',
    usedBy: 'Founders, business students and innovation teams testing a new venture.',
  },
  'lean-canvas': {
    useFor:
      'Writing a startup idea on one page: the problem, the customers, the promise and what no rival can copy.',
    usedBy: 'Early-stage founders, accelerator cohorts and side-project builders.',
  },
  'empathy-map': {
    useFor:
      'Capturing what a user says, thinks, does and feels so the team designs for a real person rather than a guess.',
    usedBy: 'UX designers, product teams and marketers building personas.',
  },
  funnel: {
    useFor:
      'Showing how many people make it through each step of a journey and where the biggest drop-off sits.',
    usedBy: 'Growth marketers, product analysts and sales teams reviewing conversion.',
  },
  sankey: {
    useFor:
      'Showing how volume flows from sources through stages to outcomes, with the width of each band telling the story.',
    usedBy: 'Analysts presenting traffic or budget flows and marketing teams tracing channels.',
  },
  'okr-tree': {
    useFor:
      'Connecting an objective to its key results and the initiatives behind them, with progress shown on each.',
    usedBy: 'Leadership teams setting quarterly OKRs and managers cascading goals.',
  },
  sitemap: {
    useFor:
      'Planning the pages of a website and how they nest, before anyone designs or builds a single screen.',
    usedBy: 'Web designers, information architects and agencies scoping a site.',
  },
  'cloud-architecture': {
    useFor:
      'Drawing a cloud deployment with real service icons, grouped by region, VPC and subnet as it is actually built.',
    usedBy:
      'Cloud and DevOps engineers, solutions architects and teams preparing a security review.',
  },
  'uml-class': {
    useFor:
      'Designing classes and how they relate, with fields, methods, inheritance and composition in standard UML.',
    usedBy:
      'Software developers, computer science students and architects documenting a domain model.',
  },
  'state-machine': {
    useFor:
      'Showing every state something can be in and what moves it between them, including guards and timeouts.',
    usedBy: 'Developers modelling an order or workflow, embedded engineers and QA teams.',
  },
  'use-case-diagram': {
    useFor:
      'Showing what a system does for each kind of user, inside a clear boundary, before writing requirements.',
    usedBy: 'Business analysts, requirements engineers and students learning UML.',
  },
  'event-storming': {
    useFor:
      'Exploring a business domain with the whole team, sticky note by sticky note, from domain events to commands and policies.',
    usedBy:
      'Domain-driven design practitioners, developers and product experts mapping a system together.',
  },
  'start-stop-continue': {
    useFor:
      'Running the simplest kind of retro, asking what to begin, what to drop and what to keep, then voting on actions.',
    usedBy: 'Teams new to retrospectives and managers gathering quick feedback.',
  },
  'mad-sad-glad': {
    useFor:
      'Running a feelings-first retro where people share what frustrated, disappointed or pleased them, anonymously if they like.',
    usedBy: 'Scrum masters checking in on team morale and coaches after a hard sprint.',
  },
  'four-ls': {
    useFor: 'Reflecting after a milestone on what the team liked, learned, lacked and longed for.',
    usedBy: 'Agile teams at the end of a release and project leads closing a phase.',
  },
  sailboat: {
    useFor:
      'Running a picture retro: what pushes the team forward, what holds it back, the risks ahead and the goal.',
    usedBy: 'Agile coaches looking for a fresh retro format and teams planning their next quarter.',
  },
  'incident-postmortem': {
    useFor:
      'Writing up an outage without blame: its impact, a timeline, the root cause and the follow-ups that stop it happening again.',
    usedBy: 'Site reliability engineers, on-call developers and engineering managers.',
  },
  'opportunity-solution-tree': {
    useFor:
      'Linking one outcome to the customer needs behind it, the solutions worth trying and the tests that check them.',
    usedBy: 'Product managers practising continuous discovery and product trios.',
  },
  'crazy-eights': {
    useFor:
      'Sketching eight ideas in eight minutes, one per frame, to push past the first obvious answer.',
    usedBy: 'Designers in a design sprint, product teams and facilitators running ideation.',
  },
  'stakeholder-map': {
    useFor:
      'Plotting stakeholders by power and interest to decide who to manage closely, keep satisfied, inform or monitor.',
    usedBy: 'Project managers, change leads and consultants starting an engagement.',
  },
  'risk-matrix': {
    useFor:
      'Rating risks by likelihood and impact on a heatmap, then tracking owners and how each one moves.',
    usedBy: 'Project managers, risk and compliance teams, and boards reviewing a register.',
  },
  'wardley-map': {
    useFor:
      'Mapping a value chain against how evolved each part is, to decide what to build, buy or rent.',
    usedBy: 'CTOs, strategists and architects planning where to invest.',
  },
  'threat-model': {
    useFor:
      'Marking trust boundaries on a data-flow diagram and listing the STRIDE threats at each one.',
    usedBy: 'Security engineers, developers in a design review and compliance teams.',
  },
  'service-blueprint': {
    useFor:
      'Mapping a service end to end, from what the customer sees to the staff and systems behind the line.',
    usedBy: 'Service designers, operations leads and CX teams fixing a broken journey.',
  },
  'metric-tree': {
    useFor:
      'Breaking a north-star metric into the input metrics each team owns, so everyone sees how their work adds up.',
    usedBy: 'Product leaders, growth teams and analysts setting team goals.',
  },
  'value-proposition-canvas': {
    useFor:
      'Matching what you offer to one customer’s jobs, pains and gains, and seeing where the fit is weak.',
    usedBy: 'Product marketers, founders and innovation teams.',
  },
  'family-tree': {
    useFor:
      'Recording three generations of a family with dates, places and the stories that go with them.',
    usedBy: 'Family historians, school projects and relatives collecting a shared record.',
  },
  'value-stream-map': {
    useFor:
      'Following work from idea to production to find where it waits, and marking the improvements worth making.',
    usedBy: 'Lean practitioners, DevOps teams and operations managers.',
  },
  'user-persona': {
    useFor:
      'Summing up a research-backed user in one profile: their goals, frustrations, habits and how the product helps.',
    usedBy: 'UX researchers, product designers and marketing teams.',
  },
  'meeting-agenda': {
    useFor:
      'Running a weekly sync that keeps to time, with roles, a timed agenda, a parking lot, and the decisions and actions captured.',
    usedBy: 'Team leads, project managers and anyone who chairs a recurring meeting.',
  },
  'objectives-planner': {
    useFor:
      'Writing personal objectives that stick, from the why to SMART key results and the check-ins along the way.',
    usedBy:
      'Employees preparing for a review, managers coaching their reports and career changers.',
  },
  sketchnote: {
    useFor:
      'Taking visual notes from a talk or lesson: a banner, the big idea, key points, quotes and questions, drawn by hand.',
    usedBy: 'Students, conference-goers and graphic recorders.',
  },
  'rich-picture': {
    useFor:
      'Drawing a messy situation as people see it, with the stakeholders, what they say and where they clash.',
    usedBy: 'Systems thinkers, consultants and teams exploring a complex problem.',
  },
  'comic-strip': {
    useFor:
      'Telling a product story in six hand-drawn panels, so a scenario lands before anything is built.',
    usedBy: 'UX designers storyboarding a feature, product managers and teachers.',
  },
  'doodle-warmup': {
    useFor:
      'Opening a meeting with a quick drawing game, a minute to sketch a teammate, then a vote for the best likeness.',
    usedBy: 'Remote team leads, facilitators and onboarding hosts.',
  },
  'paper-prototype': {
    useFor:
      'Sketching an app’s screens and the taps between them, ready to put in front of users before any code exists.',
    usedBy: 'UX designers, founders validating an idea and students in design courses.',
  },
  'journey-doodle': {
    useFor:
      'Drawing a customer’s day as a winding road with a face at each stop for how it felt and the dip where it went wrong.',
    usedBy: 'Service designers, CX teams and workshop facilitators.',
  },
  'pre-mortem': {
    useFor:
      'Imagining the project has already failed, listing the reasons why, then deciding what to do about them now.',
    usedBy: 'Project leads before a launch, product teams and risk-minded managers.',
  },
  'idea-garden': {
    useFor:
      'Growing ideas as a tree, from the question at the roots to themes as branches and the best ideas as fruit.',
    usedBy: 'Facilitators wanting a playful brainstorm, teachers and creative teams.',
  },
  'eisenhower-matrix': {
    useFor:
      'Sorting a week’s tasks by urgent and important, then deciding what to do, book, hand off or drop.',
    usedBy: 'Busy managers, freelancers and students planning their week.',
  },
  'pestle-analysis': {
    useFor:
      'Scanning the outside world through political, economic, social, technological, legal and environmental lenses.',
    usedBy: 'Strategy teams, business students and consultants before a SWOT.',
  },
  'five-forces': {
    useFor:
      'Judging how hard a market is to win, rating rivalry and the four forces pressing in, with evidence for each.',
    usedBy: 'Strategy analysts, MBA students and founders sizing up a market.',
  },
  'kwl-chart': {
    useFor:
      'Framing a topic with a class: what we know, what we want to know, and after the lesson, what we learned.',
    usedBy: 'Teachers, tutors and students starting a new unit.',
  },
  'onboarding-plan': {
    useFor:
      'Planning a new starter’s first three months, with goals to learn, contribute and lead, and check-ins along the way.',
    usedBy: 'Hiring managers, HR teams and new hires writing their own plan.',
  },
  'concept-map': {
    useFor:
      'Linking ideas into sentences with a labelled arrow between each pair, so how they connect is spelled out.',
    usedBy:
      'Students revising, teachers checking understanding and researchers organising a field.',
  },
  'network-diagram': {
    useFor:
      'Documenting an office network: routers, firewalls, switches, VLANs, Wi-Fi and the IP plan.',
    usedBy: 'IT administrators, network engineers and managed service providers.',
  },
  'c4-context': {
    useFor:
      'Showing a system at the highest level: who uses it and what it depends on, as level 1 of the C4 model.',
    usedBy: 'Software architects and tech leads explaining a system to non-engineers.',
  },
  'c4-container': {
    useFor:
      'Zooming into a system to show its apps, services and data stores with the technology of each, as C4 level 2.',
    usedBy: 'Architects, platform teams and engineers documenting a service.',
  },
  'c4-component': {
    useFor:
      'Breaking one container into its components and what each is built with, as level 3 of the C4 model.',
    usedBy: 'Senior developers, code reviewers and teams planning a refactor.',
  },
  'architecture-decision-record': {
    useFor:
      'Recording one technical decision with its context, the options weighed, what was chosen and what it costs.',
    usedBy: 'Engineering teams keeping a decision log and architects in design reviews.',
  },
  'sprint-planning': {
    useFor:
      'Planning a sprint together: set the goal, check capacity, pull stories into the commitment and test the team’s confidence.',
    usedBy: 'Scrum teams, product owners and scrum masters.',
  },
  'interview-synthesis': {
    useFor:
      'Turning customer interviews into decisions, from tagged quotes to themes, insights and How Might We questions.',
    usedBy: 'UX researchers, product managers and founders doing customer discovery.',
  },
};
