// The Pages tools' input and output shapes (docs/specs/024-agents/pages-for-agents.md,
// docs/specs/015-api/mcp-server.md §4.9d): change_pages. Pages are named by id, place
// or name. The layout ids each kind offers come from the catalogue the
// editor's page panel shows, so the two never disagree.
import { z } from 'zod';
import {
  LAYOUT_SLOT_ITEMS_MAX,
  LAYOUT_TABLE_COLUMNS_MAX,
  LAYOUT_TEXT_MAX,
  PAGE_CHANGES_MAX,
  PAGE_TEXT_SAMPLE_MAX,
} from '@livedesign/api-schema';
import {
  PAGE_NAME_MAX,
  PAGE_SIZE_IDS,
  WIREFRAME_DEVICE_IDS,
  WIREFRAME_FRAME_LOOKS,
  type PageKind,
  type PageSizeId,
  type WireframeDeviceId,
  type WireframeFrameLook,
} from '@livedesign/design';
import { layoutCatalogueFor } from '@livedesign/templates';
import {
  MODEL_MAX_PARTS,
  PART_SHAPES,
  PLATES,
  SURFACES,
  type PlateId,
  type SurfaceId,
} from '@livedesign/model-engine';

const layoutIds = (kind: PageKind) =>
  layoutCatalogueFor(kind)
    .layouts.map((l) => l.id)
    .join(', ');

const url = z.string().describe('Link that opens the design in the livedesign editor.');
const designId = z.string().describe('The design (from find_designs).');
const tabId = z.string().optional().describe('The tab. Absent: the first tab.');
const pageRef = z
  .union([z.string(), z.number().int().min(1)])
  .describe('A page: its id, its place (1 is the first, as a number or text) or its name.');
const size = z
  .enum(PAGE_SIZE_IDS as [PageSizeId, ...PageSizeId[]])
  .describe(
    'Page size: logo (1024) for logo pages; a wireframe page is its device (use device, not ' +
      'size); a4 is a blank page\u2019s, whose kind is not chosen yet. fit is never chosen.',
  );
const orientation = z
  .enum(['portrait', 'landscape'])
  .describe(
    'Portrait or landscape. Logo pages have none; a wireframe page turns while its device is a phone or tablet.',
  );
// A wireframe page's device (docs/specs/007-editor/wireframe-pages.md "The devices").
const device = z
  .enum(WIREFRAME_DEVICE_IDS as [WireframeDeviceId, ...WireframeDeviceId[]])
  .describe(
    'A wireframe page’s device, the page framed as it at its real screen size: iphone (393 x 852), iphone-duo ' +
      '(two iPhone screens on a hinge), android (412 x 915), ipad (820 x 1180), android-tablet (800 x 1280), laptop ' +
      '(1440 x 900), desktop (1920 x 1080), browser (a 1440 x 900 window, its address the page name) or watch (198 x 242).',
  );
// A box on the canvas, in canvas px: a page's, or a wireframe page's screen.
const canvasRect = z.object({
  x: z.number().describe('Left edge, canvas px.'),
  y: z.number().describe('Top edge, canvas px.'),
  width: z.number().describe('Width, canvas px.'),
  height: z.number().describe('Height, canvas px.'),
});

const frameLook = z
  .enum(WIREFRAME_FRAME_LOOKS as [WireframeFrameLook, ...WireframeFrameLook[]])
  .describe(
    'How a wireframe page’s device is drawn: theme (the tab theme’s colours, default), dark, light or outline.',
  );
const systemBars = z
  .boolean()
  .describe(
    'A wireframe page’s status bar and home indicator (phones, tablets, the watch); default on.',
  );
const hex = z.string().describe('A hex colour such as #0f172a.');
const background = z
  .object({
    color: hex.optional().describe('A solid fill, a hex colour.'),
    gradient: z
      .tuple([hex, hex])
      .optional()
      .describe('A two-stop gradient: the colours it runs from and to.'),
    angle: z.number().optional().describe('The gradient’s angle in degrees (default 160).'),
    pattern: z
      .enum(['dots', 'grid', 'lines', 'none'])
      .optional()
      .describe('A pattern over the fill: dots, grid, lines, or none. Logo pages take none.'),
    paper: z.literal(true).optional().describe('Back to the plain paper.'),
  })
  .describe(
    'The page’s background: one of color, gradient or paper, and optionally a pattern. A photo page has none.',
  );
const layout = z
  .string()
  .describe(
    `A ready-made arrangement put onto the page in place of what is on it. Logo: ${layoutIds('logo')}. ` +
      `Wireframe: ${layoutIds('wireframe')} ` +
      '(the wf-watch-* on a watch only, the rest anywhere else).',
  );
// A layout's words by slot (docs/specs/024-agents/pages-for-agents.md "Text slots").
const slotText = z.string().max(LAYOUT_TEXT_MAX);
const slotList = z.array(slotText).max(LAYOUT_SLOT_ITEMS_MAX);
const text = z
  .object({
    title: slotText.optional().describe('The headline: the largest words on the page.'),
    subtitle: slotText.optional().describe('The line straight under the headline.'),
    bullets: slotList
      .optional()
      .describe(
        'Each line beside a bullet dot, in order; fewer than the layout has drops the rest.',
      ),
    body: slotList
      .optional()
      .describe(
        "Every other text with words (a stat's caption, a step) in the layout's order (top to bottom, then the next column); fewer keeps the rest's sample.",
      ),
    figures: slotList
      .optional()
      .describe(
        "Each figure (a number, a time, a price, 73%, a stat's value), in the layout's order.",
      ),
    table: z
      .array(z.array(slotText).max(LAYOUT_TABLE_COLUMNS_MAX))
      .min(1)
      .max(LAYOUT_SLOT_ITEMS_MAX)
      .optional()
      .describe("The layout's table, every row, header first."),
  })
  .strict()
  .describe(
    "Words for the layout's sample text, by slot; a slot left out keeps its sample. The page's texts in the answer name each slot.",
  );
// A model page's part (docs/specs/032-model/model-pages.md "Agents"): mm, Z up, the plate's centre the origin.
const mm3 = z.tuple([z.number(), z.number(), z.number()]);
const plate = z.enum(Object.keys(PLATES) as [PlateId, ...PlateId[]]).describe(
  `The printer's build plate: ${Object.entries(PLATES)
    .map(([id, p]) => `${id} (${p.label}, ${p.width} x ${p.depth} mm)`)
    .join(', ')}.`,
);
const surface = z.enum(Object.keys(SURFACES) as [SurfaceId, ...SurfaceId[]]).describe(
  `The plate's surface, one its printer takes (absent: the one it ships with): ${Object.entries(
    PLATES,
  )
    .map(([id, p]) => `${id}: ${p.surfaces.join(', ')}`)
    .join('; ')}.`,
);
const part = z
  .object({
    id: z
      .string()
      .max(64)
      .optional()
      .describe('Its id, kept to change it later; absent makes one.'),
    shape: z
      .enum(PART_SHAPES)
      .describe(
        'box, cylinder, sphere, cone, pyramid, wedge (a ramp down to +X), torus, tube, text (3D words), outline (a drawing from SVG path data), or mesh (a model someone imported in the editor: keep it with its "mesh" as you read it; you cannot make one).',
      ),
    size: mm3.describe(
      'Width (X), depth (Y) and height (Z) in mm, before it is turned: 0.1 to 1000 each.',
    ),
    at: mm3
      .optional()
      .describe(
        "Its centre on X and Y and its bottom on Z, in mm from the plate's centre (default [0, 0, 0]: on the plate).",
      ),
    turn: mm3
      .optional()
      .describe('Degrees about X, then Y, then Z (fixed axes), about its centre.'),
    hole: z
      .boolean()
      .optional()
      .describe('A hole cuts the solids of its group; alone it cuts nothing and never prints.'),
    colour: z.string().optional().describe('Its filament colour, #rrggbb.'),
    group: z
      .string()
      .max(64)
      .optional()
      .describe(
        'Parts sharing a group id are joined: their solids united, their holes cut out of them.',
      ),
    name: z.string().max(60).optional(),
    radius: z.number().optional().describe("A box's corner radius, mm."),
    sides: z.number().int().optional().describe('A cylinder, cone or pyramid’s sides, 3 to 64.'),
    top: z.number().optional().describe("A cone's top as a share of its base, 0 to 1."),
    wall: z.number().optional().describe("A tube's wall, mm."),
    thickness: z.number().optional().describe("A torus's ring thickness, mm."),
    text: z
      .string()
      .max(100)
      .optional()
      .describe("Text's words (its letters are drawn when the editor next opens)."),
    path: z
      .string()
      .max(50000)
      .optional()
      .describe("An outline's SVG path data, filled and stretched to its size."),
    mesh: z
      .string()
      .max(64)
      .optional()
      .describe(
        "An imported model's stored triangles, as read: send it back unchanged to keep the part.",
      ),
  })
  .strict();
const name = z
  .string()
  .max(PAGE_NAME_MAX)
  .describe(`The page’s name, up to ${PAGE_NAME_MAX} characters.`);

const pageChange = z
  .discriminatedUnion('op', [
    z
      .object({
        op: z.literal('add').describe('Add a page.'),
        kind: z
          .enum(['logo', 'wireframe', 'photo', 'model'])
          .describe(
            "What the page is for (wireframe: a screen framed as a device; photo: an empty picture, edited in the editor; model: a 3D model to print, set with the model change): the tab's own kind (its first page's), as every page of a tab is one kind.",
          ),
        size: size.optional(),
        orientation: orientation.optional(),
        name: name.optional(),
        background: background.optional(),
        layout: layout.optional(),
        text: text.optional(),
        at: z.number().int().min(1).optional().describe('The place it goes to (default: the end).'),
        device: device.optional(),
        frameLook: frameLook.optional(),
        systemBars: systemBars.optional(),
        width: z
          .number()
          .int()
          .min(1)
          .max(8192)
          .optional()
          .describe('A photo page’s width in px (default 1920).'),
        height: z
          .number()
          .int()
          .min(1)
          .max(8192)
          .optional()
          .describe('A photo page’s height in px (default 1080).'),
      })
      .describe('A new page; on a fresh tab its empty first page becomes it.'),
    z
      .object({
        op: z.literal('set').describe('Change a page.'),
        page: pageRef,
        name: name.optional(),
        size: size.optional(),
        orientation: orientation.optional(),
        background: background.optional(),
        locked: z.boolean().optional().describe('Lock or unlock the page (unlocking comes first).'),
        frameLook: frameLook.optional(),
        systemBars: systemBars.optional(),
      })
      .describe(
        'A page’s name, size, orientation, background or lock, or a wireframe page’s frame and system bars (its device is fixed once added).',
      ),
    z
      .object({
        op: z.literal('layout').describe('Lay a page out.'),
        page: pageRef,
        layout,
        text: text.optional(),
      })
      .describe('Replace what is on a page with a layout.'),
    z
      .object({
        op: z.literal('move').describe('Move a page.'),
        page: pageRef,
        to: z.number().int().min(1).describe('The place to move it to.'),
      })
      .describe('Move a page, with its content.'),
    z
      .object({ op: z.literal('duplicate').describe('Copy a page.'), page: pageRef })
      .describe('A copy after it, content and all.'),
    z
      .object({
        op: z
          .literal('apply_background_to_all')
          .describe("Give every other page of this page's kind its background."),
        page: pageRef,
      })
      .describe(
        'Every other page of the same kind (every logo page, say) takes this page’s background and pattern, as the Background tab’s Apply to All; a locked page keeps its own.',
      ),
    z
      .object({ op: z.literal('delete').describe('Delete a page.'), page: pageRef })
      .describe('Delete a page and what is on it. Never the last.'),
    z
      .object({
        op: z.literal('model').describe("Set a model page's parts."),
        page: pageRef,
        parts: z
          .array(part)
          .max(MODEL_MAX_PARTS)
          .optional()
          .describe(
            'Every part of the model, in order (the whole list: parts left out are removed).',
          ),
        plate: plate.optional(),
        surface: surface.optional(),
      })
      .describe(
        "A model page's parts and plate: a 3D model to print, in mm. Read the page's parts first to change some of them.",
      ),
  ])
  .describe('One page change.');

export const changePagesShape = {
  designId,
  tabId,
  changes: z
    .array(pageChange)
    .min(1)
    .max(PAGE_CHANGES_MAX)
    .describe(
      `Up to ${PAGE_CHANGES_MAX} page changes, applied in order as one edit; places count the pages as earlier changes left them.`,
    ),
};

const pageOut = z
  .object({
    place: z.number().describe('Its place in the row, 1 first.'),
    id: z.string().describe('The page id.'),
    name: z.string().nullable().describe('Its name, or null.'),
    kind: z
      .string()
      .nullable()
      .describe(
        'logo, wireframe, photo or model; null for a blank page whose kind is not chosen yet.',
      ),
    size: z.string().describe('Its size id.'),
    orientation: z.string().nullable().describe('portrait, landscape, or null for none.'),
    rect: canvasRect.describe(
      'Where the page sits on the canvas: put elements inside it with update_design.',
    ),
    background: z.string().nullable().describe('Its background in words, or null for the paper.'),
    locked: z.boolean().describe('Whether it is locked.'),
    elements: z.number().describe('How many elements are on it.'),
    texts: z
      .array(
        z.object({
          ref: z.string().describe("The element's ref."),
          slot: z
            .string()
            .nullable()
            .describe('Its slot: title, subtitle, bullets[0], body[2], figures[0].'),
          text: z.string().describe(`Its words, cut to ${PAGE_TEXT_SAMPLE_MAX} characters.`),
          sample: z
            .literal(true)
            .optional()
            .describe("Still the layout's sample text: give its slot words, or change it by ref."),
        }),
      )
      .optional()
      .describe("A page this call laid out: its texts in the layout's order."),
    device: z.string().optional().describe('A wireframe page’s device.'),
    frameLook: z.string().optional().describe('A wireframe page’s frame look.'),
    systemBars: z.boolean().optional().describe('Whether a wireframe page shows its system bars.'),
    plate: z.string().optional().describe("A model page's plate id."),
    plateSize: z
      .object({ label: z.string(), width: z.number(), depth: z.number() })
      .optional()
      .describe("A model page's plate, mm."),
    surface: z.string().optional().describe("A model page's plate surface id."),
    parts: z
      .array(part.extend({ id: z.string() }))
      .optional()
      .describe("A model page's parts."),
    screen: canvasRect
      .optional()
      .describe(
        'A wireframe page’s screen safe area on the canvas (below its status bar, inside its gutter): put its UI here.',
      ),
  })
  .describe('A page as it is now.');

const answerOut = {
  designId: z.string().describe('The design id.'),
  tabId: z.string().describe('The tab changed.'),
  lines: z.array(z.string()).describe('What was done, one line each.'),
  pages: z.array(pageOut).describe('Every page of the tab as it now is.'),
  rev: z.number().describe('The tab revision written.'),
  url,
};

export const changePagesOutput = answerOut;
