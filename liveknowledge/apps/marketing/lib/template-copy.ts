import type { TemplatePageCopy } from '@liveworkspace/marketing-site/lib/template-pages';

// What each knowledgebase structure is for and who uses it, for its page at /templates/<id> (docs/specs/019-marketing/
// marketing-site.md "Template pages"). Written for each structure, never one sentence with its name swapped in: a page
// that only repeats its title reads as thin. lib/template-pages.test.ts checks every structure has its words here, and
// that no two are the same.
export const TEMPLATE_COPY: Readonly<Record<string, TemplatePageCopy>> = {
  'company-knowledgebase': {
    useFor:
      'Putting everything about the company in one place, from who does what to how things work and the latest news, so nobody has to ask twice.',
    usedBy: 'Founders, operations leads and growing companies replacing a scattered shared drive.',
  },
  'team-handbook': {
    useFor:
      'Writing down who the team is, how it works together and the policies everyone follows, in pages people actually read.',
    usedBy: 'Team leads, managers of remote teams and people teams.',
  },
  onboarding: {
    useFor:
      'Giving a new starter a path through their first weeks, with what to read and do at each step.',
    usedBy: 'Hiring managers, HR teams and buddies welcoming new joiners.',
  },
  'people-operations': {
    useFor:
      'Documenting how people are hired, paid, grown and looked after, from the first interview to the last day.',
    usedBy: 'HR and people operations teams, and founders writing their first policies.',
  },
  'engineering-handbook': {
    useFor:
      'Recording how the systems fit together, how code is written and reviewed, and how it ships to production.',
    usedBy: 'Engineering managers, staff engineers and teams onboarding new developers.',
  },
  runbooks: {
    useFor:
      'Knowing what to do when something breaks: the on-call rota, the incident process and a runbook for each system.',
    usedBy: 'SRE and platform teams, on-call engineers and DevOps leads.',
  },
  'design-system': {
    useFor:
      'Documenting the foundations, components and patterns a product is built from, and how to propose a change.',
    usedBy: 'Design system teams, product designers and front-end engineers.',
  },
  'api-docs': {
    useFor:
      'Giving developers everything they need to use an API: getting started, every endpoint and a changelog.',
    usedBy: 'API product teams, developer relations and backend engineers.',
  },
  'product-docs': {
    useFor:
      'Explaining what a product does and how to use it, with guides, feature pages and release notes.',
    usedBy: 'Product managers, technical writers and support teams.',
  },
  'research-library': {
    useFor:
      'Keeping every user study in one place with what they add up to, so research is found and reused rather than redone.',
    usedBy: 'UX researchers, research ops and product teams.',
  },
  'project-hub': {
    useFor:
      'Running one project from start to finish with its plan, decisions, meeting notes and a look back at how it went.',
    usedBy: 'Project managers, consultants and cross-functional project teams.',
  },
  'product-strategy': {
    useFor:
      'Setting out where the product is going and why: the vision, the roadmap, the bets and how each is measured.',
    usedBy: 'Heads of product, founders and product leadership teams.',
  },
  'support-knowledgebase': {
    useFor:
      'Answering customers and the support team alike, with common questions, troubleshooting and how support works.',
    usedBy: 'Support leads, customer service teams and SaaS companies with a help centre.',
  },
  'sales-playbook': {
    useFor:
      'Teaching the team who buys and why, each stage of a deal, and what to say and show at each one.',
    usedBy: 'Sales leaders, account executives and founders handing over sales.',
  },
  'customer-success': {
    useFor:
      'Getting customers to their first result, keeping their accounts healthy and renewing them on time.',
    usedBy: 'Customer success managers and account management teams.',
  },
  'marketing-playbook': {
    useFor:
      'Keeping the brand, the message and the channels in one place, with how a campaign runs from brief to results.',
    usedBy: 'Marketing teams, brand managers and agencies working with them.',
  },
  'it-security': {
    useFor:
      'Explaining how people get access, look after their devices and keep data safe, and what to do when something goes wrong.',
    usedBy: 'IT managers, security leads and companies preparing for an audit.',
  },
  'finance-legal': {
    useFor:
      'Recording how money is spent, claimed and approved, and the contracts and rules the company is bound by.',
    usedBy: 'Finance teams, operations managers and in-house legal.',
  },
  'data-analytics': {
    useFor:
      'Defining what every metric means, where the data comes from and how to find, trust and ask for a number.',
    usedBy: 'Data teams, analytics engineers and anyone tired of arguing about definitions.',
  },
  'meetings-decisions': {
    useFor:
      'Keeping every meeting’s notes and every decision with its reasons, so nothing has to be decided twice.',
    usedBy: 'Leadership teams, chiefs of staff and committees.',
  },
  'client-projects': {
    useFor:
      'Holding each client’s brief and the work in flight, with how projects are won, run and handed over.',
    usedBy: 'Agencies, consultancies and freelancers with several clients.',
  },
  'open-source': {
    useFor:
      'Telling users how to use an open source project, contributors how to help and everyone how it is run.',
    usedBy: 'Open source maintainers, contributors and foundations.',
  },
  'community-nonprofit': {
    useFor:
      'Recording a charity or club’s purpose, its volunteers and members, and how it raises and spends money.',
    usedBy: 'Charities, clubs, volunteer groups and their trustees.',
  },
  'event-planning': {
    useFor:
      'Keeping everything an event needs together: the plan, the venue, the programme, the guests and the lessons learned.',
    usedBy: 'Event organisers, conference teams and community hosts.',
  },
  'course-handbook': {
    useFor:
      'Running a course with the syllabus, each week’s lessons, the assignments and answers to what students ask.',
    usedBy: 'Teachers, lecturers and course leaders.',
  },
  'study-notes': {
    useFor:
      'Keeping notes for every subject with the reading, revision plans and the deadlines that matter.',
    usedBy: 'Students at school, college and university.',
  },
  'training-academy': {
    useFor:
      'Listing the training on offer at work, the learning paths through it and how a course is booked.',
    usedBy: 'L&D teams, enablement leads and HR.',
  },
  'research-lab': {
    useFor:
      'Documenting a lab’s people, projects and methods, and how a paper goes from draft to print.',
    usedBy: 'Principal investigators, research groups and PhD students.',
  },
  'second-brain': {
    useFor:
      'Keeping everything worth remembering in one place: ideas, notes on what you read, your projects and the areas of your life.',
    usedBy: 'Knowledge workers, writers and anyone building a personal knowledge system.',
  },
  'job-search': {
    useFor:
      'Running a job hunt with what you want, every role you apply for, each interview and the stories to tell in them.',
    usedBy: 'Job seekers, career changers and graduates.',
  },
  'recipe-book': {
    useFor:
      'Collecting your recipes by meal, with meal plans, a shopping list and notes from the kitchen.',
    usedBy: 'Home cooks, families and food lovers.',
  },
  'home-manual': {
    useFor:
      'Keeping everything about running a home together: the bills, the appliances, the contacts and what to do when something breaks.',
    usedBy: 'Home owners, households sharing chores and landlords.',
  },
};
