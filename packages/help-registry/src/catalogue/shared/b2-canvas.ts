// The merged articles of the canvas batch (liveworkspace/docs/specs/017-help/help-centre.md): one entry per path, `apps`
// the apps whose help had the article, in registry order. Keywords are the union of the copies'.

import type { Article } from '../../types';

export const articles: Article[] = [
  {
    slug: 'animations',
    title: 'Animating Elements',
    description: 'Animate shapes, text, notes, drawings, media, tables, arrows, and icons.',
    keywords:
      'animate animation motion pulse loop effects moving flow wiggle typewriter typing reveal text words cascade highlight underline flutter sticky draw trace ken burns zoom pan photo table rows',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Styling Elements',
    apps: ['livediagram', 'livedocuments', 'livedesign'],
  },
  {
    slug: 'annotations',
    title: 'Annotations',
    description: 'Drop a marker with a note that readers hover to read.',
    keywords: 'note marker callout tooltip pin footnote comment hover rich text formatting',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Text and Notes',
    apps: ['livediagram', 'livedesign'],
  },
  {
    slug: 'colours-borders-opacity',
    title: 'Colours, Borders and Opacity',
    description:
      'Recolour text, background and border, style borders and corners, and fade elements.',
    keywords:
      'colour color fill background border outline stroke text ink reset to theme picker swatch custom hex eyedropper pipette strength thickness pattern dashed dotted radius corners rounded pill circle opacity transparency fade see-through',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Styling Elements',
    // Not livehuddle: its element menus have no Appearance or Rotation (livehuddle docs/specs/002-project-scope/
    // not-in-livehuddle.md "Element looks, layers, opacity and rotation").
    apps: ['livediagram', 'livedocuments', 'livedesign'],
  },
  {
    slug: 'element-indicators',
    title: 'Element Indicators',
    description:
      'The small icons that show an element has a link, a note, an action or comments, and how to set them to Top, Footer or Off.',
    keywords:
      'indicators indicator badges badge icons markers chip pip status metadata link note action comment comments count top footer off hide hidden mind map edit outline tidy settings editor color colour resources',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Styling Elements',
    apps: ['livediagram', 'livedocuments', 'livedesign'],
  },
  {
    slug: 'finish',
    title: 'Choosing a Finish',
    description:
      'Draw a tab or an element Flexible, Professional, hand-drawn Sketch or bold Marker.',
    keywords:
      'finish sketch sketchy hand drawn handdrawn whiteboard rough wobbly hatching professional crisp print clean flexible look style drawing marker felt tip sharpie flip chart bold ink',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Styling Elements',
    apps: ['livediagram', 'livedocuments', 'livedesign'],
  },
  {
    slug: 'follow-along',
    title: 'Following Someone',
    description: "Pin your pan, zoom and tab to a collaborator's until you move the canvas.",
    keywords:
      'follow following me along presenter presentation present audience viewport view camera pan zoom tab sync synchronise synchronize mirror watch spectate lead guide tour walkthrough demo',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Basics',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
  {
    slug: 'layer-order',
    title: 'Layer Order and Opacity',
    description: 'Send elements to the front or back layer, and fade them with opacity.',
    keywords:
      'transparency transparent translucent alpha fade see through bring to front send back stacking z index overlap behind above layer',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Layers and Locking',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
    byApp: {
      livehuddle: {
        group: 'Basics',
        description:
          'Keep grass and other big pieces in place: clicks pass through them to the canvas.',
      },
    },
  },
  {
    slug: 'layers',
    title: 'Layers',
    description:
      'How a tab stacks its elements in layers: Bring to Front and Send to Back make them, and some apps manage them from a Layers panel.',
    keywords:
      'photoshop stack hide lock organise organize panel z order layer front back hidden locked opacity',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Layers and Locking',
    apps: ['livediagram', 'livedocuments', 'livedesign'],
  },
  {
    slug: 'links',
    title: 'Links',
    description:
      'Turn a shape, text, sticky note, image or table into a clickable link to another tab, another file, or the web.',
    keywords:
      'url hyperlink bookmark card website jump navigate external resources add link edit remove set change',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Basics',
    apps: ['livediagram', 'livedesign'],
    byApp: {
      livediagram: { title: 'Links and Link Cards' },
    },
  },
  {
    slug: 'locking',
    title: 'Locking Elements',
    description: 'Protect an element from accidental moves, resizes, and deletion.',
    keywords: 'lock protect freeze prevent editing pin fixed immovable',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Layers and Locking',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
  {
    slug: 'notes',
    title: 'Notes',
    description:
      'Attach a longer written note to any element, formatted and out of sight until opened.',
    keywords:
      'note notes memo remark caveat detail context description rich text formatting bold italic underline heading bullet numbered list link popover badge resources',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Text and Notes',
    apps: ['livediagram', 'livedesign'],
  },
  {
    slug: 'quick-style-panel',
    title: 'Quick Style',
    description:
      'The most-used style choices, within reach whenever shapes, arrows or text are selected, and remembered for the next one you draw.',
    keywords:
      'quick style panel colour color stroke background fill width thickness dashed dotted flowing animated arrow align alignment icon remember memory next shape clear styles reset format custom swatch override picker hex brand highlighter highlight marker corners ink turn off disable settings',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Styling Elements',
    apps: ['livediagram', 'livedocuments', 'livedesign'],
    byApp: {
      livediagram: { title: 'Quick Style Panel' },
      livedocuments: { title: 'Quick Style Bar' },
      livedesign: { title: 'Quick Style Bar' },
    },
  },
  {
    slug: 'redo',
    title: 'Redo',
    description: 'Re-apply a change you just undid.',
    keywords: 'ctrl y cmd shift z repeat restore forward again history',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Basics',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
  {
    slug: 'rotation',
    title: 'Rotating Elements',
    description:
      'Snap an element to a preset 45° angle from the right-click menu or search palette.',
    keywords: 'rotate turn angle spin degrees tilt flip orientation',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Styling Elements',
    // Not livehuddle: its element menus have no Appearance or Rotation (livehuddle docs/specs/002-project-scope/
    // not-in-livehuddle.md "Element looks, layers, opacity and rotation").
    apps: ['livediagram', 'livedocuments', 'livedesign'],
  },
  {
    slug: 'selecting-and-grouping',
    title: 'Selecting Many Elements',
    description: 'Marquee, multi-select, and the format painter.',
    byApp: {
      livehuddle: {
        description:
          'Select many pieces at once with a marquee or Shift-click, and act on them together.',
      },
    },
    keywords: 'multi select marquee group ungroup lasso rubber band combine several many',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Basics',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
  {
    slug: 'multi-select',
    title: 'Marquee and Multi-Select',
    description: 'Select many elements at once and act on them together.',
    keywords:
      'lasso rubber band shift click select all several box save to library filter duplicate',
    category: 'Canvas',
    categorySlug: 'canvas/selecting-and-grouping',
    parentSlug: 'selecting-and-grouping',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
  {
    slug: 'shadows',
    title: 'Element Shadows',
    description: 'Lift an element with a drop shadow: five presets plus offset/blur sliders.',
    keywords:
      'shadow drop depth elevation blur offset lift float soft hard card 3d shade video image picture appearance photo link',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Styling Elements',
    apps: ['livediagram', 'livedocuments', 'livedesign'],
  },
  {
    slug: 'size',
    title: 'Size',
    description: 'Type an exact width and height, lock the ratio, or reset a stretched shape.',
    keywords:
      'size width height dimensions exact pixels px resize scale bigger smaller aspect ratio lock proportion square stretch squash reset match',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Styling Elements',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
  {
    slug: 'snapping',
    title: 'Alignment & Snapping',
    description:
      'Drag or resize to snap elements into line and match sizes; hold Cmd/Ctrl to place freely.',
    keywords:
      'snap align guides grid free placement override precise position resize size match equal spacing distribute alignment',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Basics',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
  {
    slug: 'templates',
    title: 'Templates',
    description:
      'Start from a ready-made template instead of a blank start, find the one you need, and restyle it with any theme.',
    keywords:
      'c4 model system context container diagram architecture decision record adr sprint planning capacity commitment interview synthesis user research themes how might we run sheet talk track wardley map value chain evolution threat modelling stride security trust boundary register service blueprint frontstage backstage line of visibility metric tree north star kpi driver what if proposition canvas jobs pains gains working backwards pr faq press release amazon family genealogy ancestry stream vsm lead time flow efficiency kaizen town hall pub quiz night trivia icebreaker icebreakers two truths and a lie would you rather bingo find someone who games starter flowchart swot gantt sankey wireframe prebuilt scaffold quick start retro sailboat postmortem risk stakeholder persona agenda objectives crazy 8s opportunity standup stand-up new wizard mode filter draw workshop popular blank category categories meetings workshops timelines roadmaps search words slate eisenhower matrix urgent important pestle pestel macro environment kwl chart know want to learned 30 60 90 day plan onboarding concept propositions network lan vlan firewall router it brainstorming decisions goals metrics people teams processes workflows product ux software teaching learning classroom template templates slide deck article infographic tab illustration empty page group card storyboard floor project brief event poster year in review resume cv recipe data story works versus social carousel launch keynote quarterly team welcome kickoff conference wedding toast pitch school presentation class lesson meeting notes minutes business proposal design doc rfc status report cover letter careers events celebrations home hobbies lessons marketing pitches launches plans proposals reports speeches talks pages making recommended logo artboard phone tablet website laptop watch app photo edit editor picture branding shopping websites messaging travel music video fitness sign up work productivity store blog delivery ride lockup wordmark emblem badge virtual office rooms coworking cowork pod all hands auditorium space spaces',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Basics',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
  {
    slug: 'text-and-fonts',
    title: 'Text and Fonts',
    description: 'Editing labels and choosing from eleven fonts per element or tab.',
    keywords: 'label typography font family typeface type writing edit size colour color',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Text and Notes',
    apps: ['livediagram', 'livedocuments', 'livedesign'],
  },
  {
    slug: 'choosing-fonts',
    title: 'Choosing Fonts',
    description: 'Set a font per element or a default font for the whole tab.',
    keywords: 'typeface typography font family type text style',
    category: 'Canvas',
    categorySlug: 'canvas/text-and-fonts',
    parentSlug: 'text-and-fonts',
    apps: ['livediagram', 'livedocuments', 'livedesign'],
  },
  {
    slug: 'formatting-label-text',
    title: 'Formatting Label Text',
    description: 'Bold, headings, lists, alignment and per-word colour in a label, plus padding.',
    keywords:
      'bold italic underline strikethrough heading paragraph bullet numbered list block type alignment align vertical centre text colour word rich toolbar padding font size format label',
    category: 'Canvas',
    categorySlug: 'canvas/text-and-fonts',
    parentSlug: 'text-and-fonts',
    apps: ['livediagram', 'livedocuments', 'livedesign'],
  },
  {
    slug: 'the-canvas',
    title: 'The Canvas',
    description: 'The infinite canvas, the palette, and adding elements.',
    keywords: 'board workspace drawing area infinite surface whiteboard pages',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Basics',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
  {
    slug: 'adding-elements',
    title: 'Adding Elements',
    description: 'Add elements from the palette or a single key, with a tap or drawn to size.',
    keywords: 'place insert drop create add double click new draw to size tap shortcut keyboard',
    category: 'Canvas',
    categorySlug: 'canvas/the-canvas',
    parentSlug: 'the-canvas',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
  {
    slug: 'changing-the-background',
    title: 'Changing the Canvas Background',
    description: 'Pick a canvas pattern and colours in the Tab Style dialog.',
    keywords:
      'backdrop color colour pattern grid dots lines paper dark floor floors carpet tiles wood parquet marble terrazzo concrete decking paving cobbles grass sand mud strength',
    category: 'Canvas',
    categorySlug: 'canvas/the-canvas',
    parentSlug: 'the-canvas',
    apps: ['livediagram', 'livedocuments', 'livedesign'],
    byApp: {
      livedocuments: {
        description: 'Set the background new pages start on, and the canvas around them.',
      },
      livedesign: {
        description: 'Set the background new pages start on, and the canvas around them.',
      },
    },
  },
  {
    slug: 'pan-and-zoom',
    title: 'Panning and Zooming',
    description: 'Move around the infinite canvas and fit the view.',
    keywords:
      'navigate move scroll magnify fit view wheel pinch hand trackpad middle mouse space zoom in out percent',
    category: 'Canvas',
    categorySlug: 'canvas/the-canvas',
    parentSlug: 'the-canvas',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
  {
    slug: 'themes',
    title: 'Themes',
    description: 'Restyle a whole tab, including multi-colour themes.',
    keywords: 'color colour scheme restyle recolour recolor appearance style palette',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Styling Elements',
    apps: ['livediagram', 'livedocuments', 'livedesign'],
  },
  {
    slug: 'changing-theme',
    title: 'Changing the Theme',
    description: 'Open the Tab Style dialog and browse themes by category.',
    keywords:
      'apply browse switch restyle colours colors dialog pick paintbrush look feel looks finish filter flexible professional sketch marker spectrum mashup random surprise shuffle dice billboard patchwork coffeehouse schematic flipchart sketchbook greenboard picnic mural field notes aurora seasonal holiday christmas halloween easter new year snowflakes to all tabs every tab same style match consistent',
    category: 'Canvas',
    categorySlug: 'canvas/themes',
    parentSlug: 'themes',
    apps: ['livediagram', 'livedocuments', 'livedesign'],
  },
  {
    slug: 'multicolour-themes',
    title: 'Multicolour Themes',
    description: 'Tint each branch of a hierarchy its own hue.',
    keywords: 'multicolor rainbow branch hue tint colorful colourful palette',
    category: 'Canvas',
    categorySlug: 'canvas/themes',
    parentSlug: 'themes',
    apps: ['livediagram', 'livedocuments', 'livedesign'],
  },
  {
    slug: 'undo',
    title: 'Undo',
    description: 'Step back your most recent change, with a keyboard shortcut and a button.',
    keywords: 'ctrl z cmd revert back mistake reverse cancel history 500 steps collaborator escape',
    category: 'Canvas',
    categorySlug: 'canvas',
    group: 'Basics',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
];
