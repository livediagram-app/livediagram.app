# Canvas blueprints

Follow the references below only as needed; never upfront.

- ./arrow-anchors.md - when implementing or changing anchors, outline projection, the creation anchor, the fan, or the auto-rebind and its swaps
- ./arrow-labels.md - when implementing or changing arrow label layout, wrap, knockout, or the label editor
- ./arrow-bending.md - when implementing or changing drag-to-bend, the free-arrow move frame, or the double-press ledger
- ./element-indicators.md - when implementing or changing element indicators: placement inside any outline, the Top / Footer / Off styles, the pip, commands on hover
- ./corner-radius.md - when implementing or changing how a corner preset is drawn (`cornerRadiusPx`, the quarter cap) or the Excalidraw roundness mapping
- ./quick-style-panel.md - gone from livehuddle; records how the quick style panel was built, its swatches, placement, or style memory
- ./selection-clicks.md - when implementing or changing what a plain click or Shift-click does to the selection
- ./resize.md - when implementing or changing resize handles, the aspect lock, Shift constraints, draw-to-size with Shift, or where selection grips draw
- ./canvas-performance.md - when implementing or changing the gesture store, element view stability, the element grid, or the performance probe
- ./viewport-store.md - when implementing or changing where the pan and zoom live, or who renders for a pan or zoom
- ./peer-motion-store.md - when implementing or changing where peers' cursors and characters live, or who renders when a collaborator moves
- ./avatar-pose-store.md - when implementing or changing where your own character's per-frame pose lives, or who renders while anyone walks
- ./selection-store.md - when implementing or changing where the selection lives, who re-renders on a selection change, or the canvas boundary
- ./drag-preview.md - when implementing or changing the drag preview store, the commit on release, affected arrows, or live drags
- ./tidy-up.md - when implementing or changing the Auto-align command, its verdicts or the tidy engine (livehuddle has no Tidy Up button)
- ./finish.md - when implementing or changing finishes: resolution, Professional fallbacks, sketch strokes, hatching, sketched arrowheads, the Finish menu and dialog tab
- ./accent-edge.md - when implementing or changing the accent edge: kinds, geometry, colour, the Border row or its export
- ./avatar-speech.md - when implementing or changing speech bubbles, the composer, the avatar palette's Say and the message popover, or the Receptionist's relaunch event
- ./receptionist.md - when implementing or changing the Receptionist: his day, greetings, Ask Receptionist, his bubble, topics or the footer's Ask Receptionist
- ./opening-walking.md - when implementing or changing Avatar in the picker or search, a Space opening walking, the Walk In button's start spot (boards made before the pads), or Recommended leading the start
- ./duplicate-placement.md - when implementing or changing where a duplicate lands: the free-spot search, a Room's shared wall, a Door or Window sliding along its wall
- ./space-mini-view.md - when implementing or changing the mini view: Pop Out, the Picture-in-Picture window, who it shows, its knock and Back to Space
- ./3d-view.md - when implementing or changing the 3D view: the stage and its phases, the projection, the standing walls and their culling, the cut-away, the billboards or the switch
- ./wildlife.md - when implementing or changing the wildlife (places, motion, the creatures' meshes, the pigeons' scatter, the Fish Tank's life) or its measured cost
- ./3d-engine.md - when implementing or changing Real 3D: the WebGL layer over the 3D view, its projection, mesh kit, block models and figures, the ink pass and the contact sheet
- ./sky-and-weather.md - when implementing or changing the time of day's light, the night wash, lamp glow, the weather layers or the window views
- ./walk-stick.md - when implementing or changing the touch walk stick: its push and pace, the channel to the walk, standing up and resting, its placement, or its pinch and pan guards
- ./DEFAULTS.md - when a canvas blueprint applies a default the spec leaves open
- ./COMPLETENESS.md - when checking which completeness categories a canvas blueprint covers
