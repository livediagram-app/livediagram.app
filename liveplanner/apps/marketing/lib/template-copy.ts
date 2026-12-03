import type { TemplatePageCopy } from '@liveworkspace/marketing-site/lib/template-pages';

// What each listed template is for and who uses it, for its page at /templates/<kind> (docs/specs/019-marketing/
// marketing-site.md "Template pages"). Written for each template, never one sentence with its name swapped in: a page
// that only repeats its title reads as thin. lib/template-pages.test.ts checks every listed template has its words
// here, and that no two are the same.
export const TEMPLATE_COPY: Readonly<Record<string, TemplatePageCopy>> = {
  kanban: {
    useFor:
      'Running continuous work on a board with WIP limits, taking new requests in through a form and watching flow, cycle time and throughput.',
    usedBy:
      'Operations teams, support engineers and anyone who works from a steady stream of requests.',
  },
  'project-planner': {
    useFor:
      'Planning a set of projects from roadmap to daily standup: a Gantt of what is coming, a backlog by project and the sprint in flight.',
    usedBy: 'Project managers, small product teams and agencies juggling several clients.',
  },
  'bug-triage': {
    useFor:
      'Collecting bug reports through a form, triaging them by priority and following each one through fixing to release.',
    usedBy: 'QA engineers, developers on bug duty and engineering managers watching quality.',
  },
  'team-retro': {
    useFor:
      'Holding a retro where notes stay hidden until the reveal, then voting, agreeing actions and keeping every past retro on file.',
    usedBy: 'Scrum masters and team leads who want retros and their follow-up in one place.',
  },
  'weekly-planner': {
    useFor:
      'Planning the week a column a day, with an inbox to capture new tasks and a calendar of everything that is due.',
    usedBy: 'Freelancers, students and anyone keeping their own week on track.',
  },
  'content-calendar': {
    useFor:
      'Taking content from idea to published: vote on what to make, move it through production and see every publish date on a calendar.',
    usedBy: 'Content marketers, social media managers and small editorial teams.',
  },
  'hiring-pipeline': {
    useFor:
      'Running hiring end to end: open roles on a timeline, candidates moving through stages, an application form and onboarding for each new starter.',
    usedBy: 'Recruiters, hiring managers and founders building their first team.',
  },
  okrs: {
    useFor:
      'Setting objectives for the quarter and tracking each key result as on track, at risk or off track, with a dashboard over them.',
    usedBy: 'Leadership teams, department heads and startups adopting OKRs.',
  },
  'product-launch': {
    useFor:
      'Coordinating a launch across workstreams, with a checklist for each, a go or no-go call on the day and progress at a glance.',
    usedBy: 'Product marketing managers, launch leads and founders shipping a release.',
  },
  'feedback-board': {
    useFor:
      'Gathering feedback from users through a form, voting on it and following what you decide to build through to shipped.',
    usedBy: 'Product managers, customer success teams and indie makers listening to users.',
  },
  'event-planner': {
    useFor:
      'Planning an event from first task to the day itself, with a guest list and RSVP replies landing straight in the sheet.',
    usedBy: 'Event organisers, office managers and community leads.',
  },
  'sales-crm': {
    useFor:
      'Tracking deals from lead to won with their company and value, beside a sheet of contacts and a dashboard of the pipeline.',
    usedBy: 'Founders doing their own sales, small sales teams and freelancers chasing clients.',
  },
  'help-desk': {
    useFor:
      'Answering support tickets by priority, taking messages in through a contact form and planning the knowledge base articles to write.',
    usedBy: 'Support agents, small customer service teams and IT help desks.',
  },
  'meeting-agenda': {
    useFor:
      'Running a recurring meeting where topics are voted into order, actions are captured and every past meeting stays on file.',
    usedBy: 'Team leads, committee chairs and anyone who runs a weekly sync.',
  },
  'personal-goals': {
    useFor:
      'Working towards personal goals with milestones on the way to each and a habits sheet that keeps the daily steps honest.',
    usedBy: 'People setting new year goals, coaches and their clients.',
  },
  'study-planner': {
    useFor:
      'Keeping on top of coursework: assignments by subject from to do to graded, revision topics and every deadline on a calendar.',
    usedBy: 'Students at school, college and university, and parents helping them plan.',
  },
  'sprint-board': {
    useFor:
      'Running a sprint on a board with a row per person and WIP limits, a backlog to make ready and a dashboard of flow.',
    usedBy: 'Scrum teams, developers and product owners working in sprints.',
  },
  'client-onboarding': {
    useFor:
      'Taking each new client from signed to live, with their tasks and what you are waiting on them for in one place.',
    usedBy: 'Agencies, consultancies and account managers bringing clients aboard.',
  },
  'editorial-pipeline': {
    useFor:
      'Moving pitches through commissioning, drafting, editing and fact check to published, with a dashboard of what is where.',
    usedBy: 'Editors, newsroom teams and publications with several writers.',
  },
  'trip-planner': {
    useFor:
      'Planning a trip together: vote ideas onto the days, track bookings with the date to make each by and share out the packing.',
    usedBy: 'Friends and families travelling together, and teams planning an offsite.',
  },
  'budget-planner': {
    useFor:
      'Setting a budget by category and comparing it with what was actually spent, with the difference worked out for you.',
    usedBy: 'Households, small business owners and team leads managing a spend.',
  },
  timesheet: {
    useFor:
      'Recording a week of hours by project and task, totalled by day and by project, ready to bill or report.',
    usedBy: 'Freelancers, contractors and teams that bill by the hour.',
  },
  'contact-list': {
    useFor:
      'Keeping everyone you deal with in one sheet: their company, role, email, phone, when you last spoke and notes.',
    usedBy: 'Networkers, small business owners and anyone who has outgrown their phone’s contacts.',
  },
  'task-tracker': {
    useFor:
      'Tracking tasks in a sheet with owners, status, priority, dates and progress, when a board is more than you need.',
    usedBy: 'Small teams, project coordinators and people who think in spreadsheets.',
  },
  invoice: {
    useFor:
      'Billing a client with line items, tax worked out and the amount due, from your details to theirs on one sheet.',
    usedBy: 'Freelancers, sole traders and small studios sending invoices.',
  },
  'expense-report': {
    useFor:
      'Claiming expenses with dates and receipts, marking what is reimbursable and totalling it by category.',
    usedBy: 'Employees after a work trip, finance teams and contractors recharging costs.',
  },
  'loan-calculator': {
    useFor:
      'Working out a loan’s monthly payment from its amount, rate and term, with a yearly schedule of what is left to pay.',
    usedBy: 'Home buyers, small business owners and anyone comparing loan offers.',
  },
  'sales-pipeline': {
    useFor:
      'Forecasting sales from deals by stage, each weighted by how likely it is to close, with a chart of the total.',
    usedBy: 'Sales managers, founders reporting to investors and account executives.',
  },
  inventory: {
    useFor:
      'Keeping count of stock on hand and what it is worth, and flagging the items that are due a reorder.',
    usedBy: 'Shop owners, makers selling online and small warehouses.',
  },
  'guest-list': {
    useFor:
      'Tracking invitations, RSVPs, plus-ones and dietary needs, with the headcount totalled for the caterer.',
    usedBy: 'Couples planning a wedding, party hosts and event coordinators.',
  },
  'grade-book': {
    useFor:
      'Recording each student’s scores, working out their average and grade, and seeing how the class is doing overall.',
    usedBy: 'Teachers, tutors and teaching assistants.',
  },
  'habit-tracker': {
    useFor:
      'Ticking off habits each day against a weekly goal, with streaks counted and charted so progress is easy to see.',
    usedBy: 'Anyone building a routine, from fitness to reading to learning a language.',
  },
  'bug-report-form': {
    useFor:
      'Letting anyone report a bug through a shared link, each report landing on your triage board with the details you need.',
    usedBy: 'Software teams, beta testers and internal tools owners.',
  },
  'feedback-form': {
    useFor: 'Collecting ratings and comments through a shared link, ready to sort and act on.',
    usedBy: 'Customer success teams, event hosts and trainers after a session.',
  },
  'feature-request-form': {
    useFor:
      'Taking feature ideas from customers or colleagues through a link, then voting on them as a team.',
    usedBy: 'Product managers and founders deciding what to build next.',
  },
  'rsvp-form': {
    useFor:
      'Asking guests through a shared link whether they are coming and what they need, with every reply recorded.',
    usedBy: 'Event organisers, party hosts and community meetup leads.',
  },
  'job-application-form': {
    useFor:
      'Taking job applications through a shared link, with each candidate going straight into your hiring pipeline.',
    usedBy: 'Recruiters and small businesses hiring without an applicant tracking system.',
  },
  'contact-form': {
    useFor:
      'Putting a contact form on a link, with each message arriving as something you can assign to someone and close.',
    usedBy: 'Small businesses, clubs and support teams answering enquiries.',
  },
};
