// GENERATED FILE — do not edit by hand.
// Produced by scripts/gen-openapi-schemas.mjs from @liveplanner/api-schema.
// Regenerate with: pnpm --filter @liveplanner/api gen:openapi
// Served as the `components.schemas` of GET /api/openapi.json (docs/specs/015-api/api-documentation.md).
import type { ComponentSchemas } from '@liveworkspace/api-kit/openapi-types';

export const COMPONENT_SCHEMAS: ComponentSchemas = {
  "AccentEdge": {
    "enum": [
      "left",
      "top",
      "bottom"
    ],
    "type": "string"
  },
  "AccessLevel": {
    "enum": [
      "view",
      "participate",
      "edit"
    ],
    "type": "string"
  },
  "ActivityAction": {
    "additionalProperties": false,
    "properties": {
      "assignedToMe": {
        "type": "boolean"
      },
      "assignee": {
        "additionalProperties": false,
        "properties": {
          "name": {
            "type": [
              "string",
              "null"
            ]
          },
          "userId": {
            "type": [
              "string",
              "null"
            ]
          }
        },
        "required": [
          "userId",
          "name"
        ],
        "type": "object"
      },
      "assigner": {
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {
            "type": [
              "string",
              "null"
            ]
          }
        },
        "required": [
          "id",
          "name"
        ],
        "type": "object"
      },
      "createdAt": {
        "type": "number"
      },
      "createdByMe": {
        "type": "boolean"
      },
      "description": {
        "type": "string"
      },
      "elementId": {
        "type": "string"
      },
      "elementLabel": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "projectId": {
        "type": "string"
      },
      "projectName": {
        "type": "string"
      },
      "shareCode": {
        "type": [
          "string",
          "null"
        ]
      },
      "tabId": {
        "type": "string"
      },
      "tabName": {
        "type": "string"
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      },
      "updatedAt": {
        "type": "number"
      },
      "via": {
        "enum": [
          "own",
          "team",
          "shared"
        ],
        "type": "string"
      }
    },
    "required": [
      "assignedToMe",
      "assignee",
      "assigner",
      "createdAt",
      "createdByMe",
      "description",
      "elementId",
      "elementLabel",
      "id",
      "name",
      "projectId",
      "projectName",
      "shareCode",
      "tabId",
      "tabName",
      "teamId",
      "updatedAt",
      "via"
    ],
    "type": "object"
  },
  "ActivityCard": {
    "additionalProperties": false,
    "properties": {
      "board": {
        "anyOf": [
          {
            "additionalProperties": false,
            "properties": {
              "elementId": {
                "type": "string"
              },
              "tabId": {
                "type": "string"
              },
              "tabName": {
                "type": "string"
              },
              "title": {
                "type": "string"
              }
            },
            "required": [
              "tabId",
              "tabName",
              "elementId",
              "title"
            ],
            "type": "object"
          },
          {
            "type": "null"
          }
        ]
      },
      "column": {
        "anyOf": [
          {
            "additionalProperties": false,
            "properties": {
              "color": {
                "type": "string"
              },
              "done": {
                "type": "boolean"
              },
              "name": {
                "type": "string"
              }
            },
            "required": [
              "name",
              "done"
            ],
            "type": "object"
          },
          {
            "type": "null"
          }
        ]
      },
      "id": {
        "type": "string"
      },
      "key": {
        "type": "number"
      },
      "projectId": {
        "type": "string"
      },
      "projectName": {
        "type": "string"
      },
      "ref": {
        "type": "string"
      },
      "shareCode": {
        "type": [
          "string",
          "null"
        ]
      },
      "status": {
        "type": [
          "string",
          "null"
        ]
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      },
      "title": {
        "type": "string"
      },
      "type": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      },
      "via": {
        "enum": [
          "own",
          "team",
          "shared"
        ],
        "type": "string"
      }
    },
    "required": [
      "projectId",
      "projectName",
      "teamId",
      "via",
      "shareCode",
      "board",
      "id",
      "key",
      "type",
      "title",
      "status",
      "updatedAt"
    ],
    "type": "object"
  },
  "ActivityCardThread": {
    "additionalProperties": false,
    "properties": {
      "board": {
        "anyOf": [
          {
            "additionalProperties": false,
            "properties": {
              "elementId": {
                "type": "string"
              },
              "tabId": {
                "type": "string"
              },
              "tabName": {
                "type": "string"
              },
              "title": {
                "type": "string"
              }
            },
            "required": [
              "tabId",
              "tabName",
              "elementId",
              "title"
            ],
            "type": "object"
          },
          {
            "type": "null"
          }
        ]
      },
      "column": {
        "anyOf": [
          {
            "additionalProperties": false,
            "properties": {
              "color": {
                "type": "string"
              },
              "done": {
                "type": "boolean"
              },
              "name": {
                "type": "string"
              }
            },
            "required": [
              "name",
              "done"
            ],
            "type": "object"
          },
          {
            "type": "null"
          }
        ]
      },
      "commentCount": {
        "type": "number"
      },
      "firstAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "key": {
        "type": "number"
      },
      "latest": {
        "additionalProperties": false,
        "properties": {
          "at": {
            "type": "number"
          },
          "authorColor": {
            "type": "string"
          },
          "authorName": {
            "type": "string"
          },
          "text": {
            "type": "string"
          }
        },
        "required": [
          "text",
          "authorName",
          "authorColor",
          "at"
        ],
        "type": "object"
      },
      "mentionsYou": {
        "type": "boolean"
      },
      "onYourProject": {
        "type": "boolean"
      },
      "projectId": {
        "type": "string"
      },
      "projectName": {
        "type": "string"
      },
      "ref": {
        "type": "string"
      },
      "shareCode": {
        "type": [
          "string",
          "null"
        ]
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      },
      "threadId": {
        "type": "string"
      },
      "threadTitle": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "type": {
        "type": "string"
      },
      "via": {
        "enum": [
          "own",
          "team",
          "shared"
        ],
        "type": "string"
      },
      "youCommented": {
        "type": "boolean"
      }
    },
    "required": [
      "board",
      "commentCount",
      "firstAt",
      "id",
      "key",
      "latest",
      "mentionsYou",
      "onYourProject",
      "projectId",
      "projectName",
      "shareCode",
      "teamId",
      "threadId",
      "threadTitle",
      "title",
      "type",
      "via",
      "youCommented"
    ],
    "type": "object"
  },
  "ActivityFormResponses": {
    "additionalProperties": false,
    "properties": {
      "boardTabId": {
        "type": [
          "string",
          "null"
        ]
      },
      "heading": {
        "type": "string"
      },
      "latestAt": {
        "type": "number"
      },
      "projectId": {
        "type": "string"
      },
      "projectName": {
        "type": "string"
      },
      "tabId": {
        "type": "string"
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      },
      "unseen": {
        "type": "number"
      },
      "via": {
        "enum": [
          "own",
          "team"
        ],
        "type": "string"
      }
    },
    "required": [
      "projectId",
      "projectName",
      "teamId",
      "via",
      "tabId",
      "heading",
      "boardTabId",
      "unseen",
      "latestAt"
    ],
    "type": "object"
  },
  "ActivityThread": {
    "additionalProperties": false,
    "properties": {
      "commentCount": {
        "type": "number"
      },
      "elementId": {
        "type": "string"
      },
      "elementLabel": {
        "type": "string"
      },
      "firstAt": {
        "type": "number"
      },
      "latest": {
        "additionalProperties": false,
        "properties": {
          "at": {
            "type": "number"
          },
          "authorColor": {
            "type": "string"
          },
          "authorName": {
            "type": "string"
          },
          "text": {
            "type": "string"
          }
        },
        "required": [
          "text",
          "authorName",
          "authorColor",
          "at"
        ],
        "type": "object"
      },
      "mentionsYou": {
        "type": "boolean"
      },
      "onYourProject": {
        "type": "boolean"
      },
      "projectId": {
        "type": "string"
      },
      "projectName": {
        "type": "string"
      },
      "shareCode": {
        "type": [
          "string",
          "null"
        ]
      },
      "tabId": {
        "type": "string"
      },
      "tabName": {
        "type": "string"
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      },
      "via": {
        "enum": [
          "own",
          "team",
          "shared"
        ],
        "type": "string"
      },
      "youCommented": {
        "type": "boolean"
      }
    },
    "required": [
      "commentCount",
      "elementId",
      "elementLabel",
      "firstAt",
      "latest",
      "mentionsYou",
      "onYourProject",
      "projectId",
      "projectName",
      "shareCode",
      "tabId",
      "tabName",
      "teamId",
      "via",
      "youCommented"
    ],
    "type": "object"
  },
  "AgentPresenceResult": {
    "additionalProperties": false,
    "properties": {
      "expiresAt": {
        "type": "number"
      },
      "focus": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "status": {
        "type": [
          "string",
          "null"
        ]
      },
      "tabId": {
        "type": "string"
      }
    },
    "required": [
      "tabId",
      "status",
      "focus",
      "expiresAt"
    ],
    "type": "object"
  },
  "Aggregate": {
    "enum": [
      "sum",
      "average",
      "min",
      "max",
      "count",
      "countDone",
      "earliest",
      "latest"
    ],
    "type": "string"
  },
  "Anchor": {
    "description": "The sixteen anchors on a box's connector outline, clockwise from the top.",
    "enum": [
      "n",
      "nne",
      "ne",
      "ene",
      "e",
      "ese",
      "se",
      "sse",
      "s",
      "ssw",
      "sw",
      "wsw",
      "w",
      "wnw",
      "nw",
      "nnw"
    ],
    "type": "string"
  },
  "AnimationSpeed": {
    "enum": [
      "slowest",
      "slow",
      "normal",
      "fast"
    ],
    "type": "string"
  },
  "AnnotationElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "fillColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "headerFill": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "rotation": {
        "type": "number"
      },
      "strokeColor": {
        "type": "string"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "annotation",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "AnswerTarget": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "to": {
            "const": "description",
            "type": "string"
          }
        },
        "required": [
          "to"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "to": {
            "const": "title",
            "type": "string"
          }
        },
        "required": [
          "to"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "fieldId": {
            "type": "string"
          },
          "to": {
            "const": "field",
            "type": "string"
          }
        },
        "required": [
          "to",
          "fieldId"
        ],
        "type": "object"
      }
    ]
  },
  "ApiToken": {
    "additionalProperties": false,
    "properties": {
      "createdAt": {
        "type": "number"
      },
      "expiresAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "lastUsedAt": {
        "type": [
          "number",
          "null"
        ]
      },
      "name": {
        "type": [
          "string",
          "null"
        ]
      },
      "readOnly": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "name",
      "createdAt",
      "lastUsedAt",
      "expiresAt",
      "readOnly"
    ],
    "type": "object"
  },
  "App": {
    "enum": [
      "livediagram",
      "liveplanner",
      "livedocuments",
      "livedesign",
      "livehuddle",
      "liveknowledge"
    ],
    "type": "string"
  },
  "ArrowElement": {
    "additionalProperties": false,
    "properties": {
      "arrowEnds": {
        "$ref": "#/components/schemas/ArrowEnds"
      },
      "arrowStyle": {
        "$ref": "#/components/schemas/ArrowStyle"
      },
      "arrowheadColor": {
        "type": "string"
      },
      "arrowheadShape": {
        "$ref": "#/components/schemas/ArrowheadShape"
      },
      "arrowheadSize": {
        "$ref": "#/components/schemas/ArrowheadSize"
      },
      "arrowheadStartShape": {
        "$ref": "#/components/schemas/ArrowheadShape"
      },
      "curveOffset": {
        "additionalProperties": false,
        "properties": {
          "dx": {
            "type": "number"
          },
          "dy": {
            "type": "number"
          }
        },
        "required": [
          "dx",
          "dy"
        ],
        "type": "object"
      },
      "curvePoints": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "dx": {
              "type": "number"
            },
            "dy": {
              "type": "number"
            }
          },
          "required": [
            "dx",
            "dy"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "elbowOffset": {
        "additionalProperties": false,
        "properties": {
          "dx": {
            "type": "number"
          },
          "dy": {
            "type": "number"
          }
        },
        "required": [
          "dx",
          "dy"
        ],
        "type": "object"
      },
      "exactEnd": {
        "type": "boolean"
      },
      "exactStart": {
        "type": "boolean"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "flow": {
        "$ref": "#/components/schemas/ArrowFlow"
      },
      "flowRepeat": {
        "type": "boolean"
      },
      "flowSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "font": {
        "type": "string"
      },
      "from": {
        "$ref": "#/components/schemas/Endpoint"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "labelFill": {
        "type": "string"
      },
      "labelMaxWidth": {
        "type": "number"
      },
      "labelOffset": {
        "additionalProperties": false,
        "properties": {
          "offset": {
            "type": "number"
          },
          "t": {
            "type": "number"
          }
        },
        "required": [
          "t",
          "offset"
        ],
        "type": "object"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "opacity": {
        "type": "number"
      },
      "penColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "penTextColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "routeBehind": {
        "type": "boolean"
      },
      "strokeColor": {
        "type": "string"
      },
      "strokeStyle": {
        "$ref": "#/components/schemas/BorderStyle"
      },
      "strokeSwatch": {
        "$ref": "#/components/schemas/QuickSwatchSlot"
      },
      "strokeWidth": {
        "type": "number"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "to": {
        "$ref": "#/components/schemas/Endpoint"
      },
      "type": {
        "const": "arrow",
        "type": "string"
      }
    },
    "required": [
      "id",
      "type",
      "from",
      "to"
    ],
    "type": "object"
  },
  "ArrowEnds": {
    "description": "Which ends of an arrow carry a head.",
    "enum": [
      "from",
      "to",
      "both",
      "none"
    ],
    "type": "string"
  },
  "ArrowFlow": {
    "enum": [
      "dashes",
      "dots",
      "beads",
      "pulse",
      "grow",
      "glow",
      "heartbeat",
      "breathe",
      "shimmer",
      "signal",
      "draw",
      "comet",
      "rainbow",
      "strobe",
      "wind"
    ],
    "type": "string"
  },
  "ArrowStyle": {
    "enum": [
      "straight",
      "curved",
      "angled"
    ],
    "type": "string"
  },
  "ArrowheadShape": {
    "enum": [
      "triangle",
      "triangle-hollow",
      "line",
      "circle",
      "circle-hollow",
      "diamond",
      "diamond-hollow",
      "one",
      "zero-or-one",
      "many",
      "zero-or-many",
      "one-or-many"
    ],
    "type": "string"
  },
  "ArrowheadSize": {
    "enum": [
      "small",
      "medium",
      "large",
      "extra-large"
    ],
    "type": "string"
  },
  "AttachPoint": {
    "enum": [
      "top-left",
      "top",
      "top-right",
      "right",
      "bottom-right",
      "bottom",
      "bottom-left",
      "left"
    ],
    "type": "string"
  },
  "AutomationAction": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "move",
            "type": "string"
          },
          "status": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "status"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "field": {
            "type": "string"
          },
          "kind": {
            "const": "set_field",
            "type": "string"
          },
          "value": {
            "$ref": "#/components/schemas/AutomationSetValue"
          }
        },
        "required": [
          "kind",
          "field",
          "value"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "field": {
            "type": "string"
          },
          "kind": {
            "const": "clear_field",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "field"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "assign",
            "type": "string"
          },
          "to": {
            "$ref": "#/components/schemas/AutomationAssignee"
          }
        },
        "required": [
          "kind",
          "to"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "add_label",
            "type": "string"
          },
          "label": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "label"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "remove_label",
            "type": "string"
          },
          "label": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "label"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "comment",
            "type": "string"
          },
          "text": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "text"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "flag",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "unflag",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "archive",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "copy": {
            "items": {
              "enum": [
                "assignee",
                "labels",
                "due"
              ],
              "type": "string"
            },
            "type": "array"
          },
          "kind": {
            "const": "create_card",
            "type": "string"
          },
          "linkField": {
            "type": "string"
          },
          "status": {
            "type": "string"
          },
          "title": {
            "type": "string"
          },
          "type": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "type",
          "title"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "body": {
            "type": "string"
          },
          "kind": {
            "const": "email",
            "type": "string"
          },
          "subject": {
            "type": "string"
          },
          "to": {
            "$ref": "#/components/schemas/AutomationEmailRecipient"
          }
        },
        "required": [
          "kind",
          "to",
          "subject",
          "body"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "set_type",
            "type": "string"
          },
          "map": {
            "items": {
              "additionalProperties": false,
              "properties": {
                "from": {
                  "type": "string"
                },
                "to": {
                  "type": "string"
                }
              },
              "required": [
                "from",
                "to"
              ],
              "type": "object"
            },
            "type": "array"
          },
          "type": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "type"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "colour": {
            "type": [
              "string",
              "null"
            ]
          },
          "kind": {
            "const": "set_colour",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "colour"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "restore",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "copy_card",
            "type": "string"
          },
          "status": {
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "items": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "kind": {
            "const": "add_checklist",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "items"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "field": {
            "type": "string"
          },
          "kind": {
            "const": "link_card",
            "type": "string"
          },
          "to": {
            "anyOf": [
              {
                "additionalProperties": false,
                "properties": {
                  "card": {
                    "type": "string"
                  }
                },
                "required": [
                  "card"
                ],
                "type": "object"
              },
              {
                "additionalProperties": false,
                "properties": {
                  "trigger": {
                    "const": true,
                    "type": "boolean"
                  }
                },
                "required": [
                  "trigger"
                ],
                "type": "object"
              }
            ]
          }
        },
        "required": [
          "kind",
          "field",
          "to"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "mention",
            "type": "string"
          },
          "text": {
            "type": "string"
          },
          "to": {
            "$ref": "#/components/schemas/AutomationRecipient"
          }
        },
        "required": [
          "kind",
          "to",
          "text"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "resolve_threads",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationAi": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "field": {
            "type": "string"
          },
          "kind": {
            "const": "ai",
            "type": "string"
          },
          "task": {
            "const": "summarise",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "task"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "ai",
            "type": "string"
          },
          "set": {
            "type": "boolean"
          },
          "task": {
            "const": "card_type",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "task",
          "set"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "ai",
            "type": "string"
          },
          "labels": {
            "type": "boolean"
          },
          "priority": {
            "type": "boolean"
          },
          "task": {
            "const": "triage",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "task",
          "priority",
          "labels"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationAssignee": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "person": {
            "type": "string"
          }
        },
        "required": [
          "person"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "trigger": {
            "const": true,
            "type": "boolean"
          }
        },
        "required": [
          "trigger"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "nobody": {
            "const": true,
            "type": "boolean"
          }
        },
        "required": [
          "nobody"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "rotate": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "rotate"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationBranch": {
    "additionalProperties": false,
    "properties": {
      "conditions": {
        "items": {
          "$ref": "#/components/schemas/AutomationCondition"
        },
        "type": "array"
      },
      "kind": {
        "const": "for",
        "type": "string"
      },
      "related": {
        "$ref": "#/components/schemas/AutomationRelated"
      },
      "then": {
        "items": {
          "$ref": "#/components/schemas/AutomationAction"
        },
        "type": "array"
      }
    },
    "required": [
      "kind",
      "related",
      "conditions",
      "then"
    ],
    "type": "object"
  },
  "AutomationClock": {
    "type": "string"
  },
  "AutomationCondition": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "type",
            "type": "string"
          },
          "not": {
            "const": true,
            "type": "boolean"
          },
          "types": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "kind",
          "types"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "column",
            "type": "string"
          },
          "not": {
            "const": true,
            "type": "boolean"
          },
          "statuses": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "kind",
          "statuses"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "field": {
            "type": "string"
          },
          "kind": {
            "const": "field",
            "type": "string"
          },
          "op": {
            "$ref": "#/components/schemas/AutomationFieldOp"
          },
          "value": {
            "anyOf": [
              {
                "type": "string"
              },
              {
                "type": "number"
              },
              {
                "items": {
                  "type": "string"
                },
                "type": "array"
              },
              {
                "$ref": "#/components/schemas/AutomationDay"
              }
            ]
          }
        },
        "required": [
          "kind",
          "field",
          "op"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "who",
            "type": "string"
          },
          "not": {
            "const": true,
            "type": "boolean"
          },
          "who": {
            "items": {
              "$ref": "#/components/schemas/AutomationWho"
            },
            "type": "array"
          }
        },
        "required": [
          "kind",
          "who"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "filter": {
            "type": "string"
          },
          "kind": {
            "const": "saved_filter",
            "type": "string"
          },
          "tab": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "tab",
          "filter"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationDay": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "day": {
            "type": "string"
          }
        },
        "required": [
          "day"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "today": {
            "type": "number"
          }
        },
        "required": [
          "today"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationDraftPick": {
    "additionalProperties": false,
    "properties": {
      "path": {
        "type": "string"
      },
      "pick": {
        "enum": [
          "column",
          "type",
          "field",
          "label",
          "people",
          "webhook",
          "target",
          "snapshot"
        ],
        "type": "string"
      }
    },
    "required": [
      "path",
      "pick"
    ],
    "type": "object"
  },
  "AutomationDraftRequest": {
    "additionalProperties": false,
    "properties": {
      "prompt": {
        "type": "string"
      },
      "timeZone": {
        "type": "string"
      }
    },
    "required": [
      "prompt",
      "timeZone"
    ],
    "type": "object"
  },
  "AutomationDraftResponse": {
    "additionalProperties": false,
    "properties": {
      "picks": {
        "items": {
          "$ref": "#/components/schemas/AutomationDraftPick"
        },
        "type": "array"
      },
      "rule": {
        "$ref": "#/components/schemas/AutomationRuleBody"
      }
    },
    "required": [
      "rule",
      "picks"
    ],
    "type": "object"
  },
  "AutomationEmailRecipient": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/AutomationRecipient"
      },
      {
        "additionalProperties": false,
        "properties": {
          "addresses": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "addresses"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "field": {
            "type": "string"
          }
        },
        "required": [
          "field"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationFieldOp": {
    "enum": [
      "is",
      "is_not",
      "empty",
      "not_empty",
      "contains",
      "not_contains",
      "before",
      "after",
      "on_or_before",
      "on_or_after",
      "less_than",
      "more_than"
    ],
    "type": "string"
  },
  "AutomationGone": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "kind": {
        "enum": [
          "column",
          "type",
          "field",
          "person",
          "filter",
          "snapshot"
        ],
        "type": "string"
      },
      "more": {
        "items": {
          "type": "string"
        },
        "type": "array"
      }
    },
    "required": [
      "kind",
      "id"
    ],
    "type": "object"
  },
  "AutomationHookAccepted": {
    "additionalProperties": false,
    "properties": {
      "queued": {
        "type": "number"
      }
    },
    "required": [
      "queued"
    ],
    "type": "object"
  },
  "AutomationHookInfo": {
    "additionalProperties": false,
    "properties": {
      "secret": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/AutomationHookSecret"
          },
          {
            "type": "null"
          }
        ]
      },
      "url": {
        "type": "string"
      }
    },
    "required": [
      "url",
      "secret"
    ],
    "type": "object"
  },
  "AutomationHookRequest": {
    "additionalProperties": {},
    "properties": {
      "cards": {
        "items": {
          "type": "number"
        },
        "type": "array"
      }
    },
    "type": "object"
  },
  "AutomationHookSecret": {
    "additionalProperties": false,
    "properties": {
      "last4": {
        "type": "string"
      },
      "madeAt": {
        "type": "number"
      },
      "usedAt": {
        "type": [
          "number",
          "null"
        ]
      }
    },
    "required": [
      "last4",
      "madeAt",
      "usedAt"
    ],
    "type": "object"
  },
  "AutomationIf": {
    "additionalProperties": false,
    "properties": {
      "conditions": {
        "items": {
          "$ref": "#/components/schemas/AutomationCondition"
        },
        "type": "array"
      },
      "else": {
        "items": {
          "$ref": "#/components/schemas/AutomationAction"
        },
        "type": "array"
      },
      "kind": {
        "const": "if",
        "type": "string"
      },
      "then": {
        "items": {
          "$ref": "#/components/schemas/AutomationAction"
        },
        "type": "array"
      }
    },
    "required": [
      "kind",
      "conditions",
      "then",
      "else"
    ],
    "type": "object"
  },
  "AutomationListedRule": {
    "additionalProperties": false,
    "properties": {
      "attention": {
        "items": {
          "$ref": "#/components/schemas/AutomationNeed"
        },
        "type": "array"
      },
      "chain": {
        "type": "boolean"
      },
      "conditions": {
        "items": {
          "$ref": "#/components/schemas/AutomationCondition"
        },
        "type": "array"
      },
      "edited": {
        "$ref": "#/components/schemas/AutomationStamp"
      },
      "enabled": {
        "type": "boolean"
      },
      "hook": {
        "$ref": "#/components/schemas/AutomationHookInfo"
      },
      "id": {
        "type": "string"
      },
      "made": {
        "$ref": "#/components/schemas/AutomationStamp"
      },
      "name": {
        "type": "string"
      },
      "needs": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "paused": {
        "additionalProperties": false,
        "properties": {
          "at": {
            "type": "number"
          },
          "gone": {
            "$ref": "#/components/schemas/AutomationGone"
          },
          "reason": {
            "type": "string"
          },
          "webhook": {
            "type": "string"
          }
        },
        "required": [
          "reason",
          "at"
        ],
        "type": "object"
      },
      "stats": {
        "$ref": "#/components/schemas/AutomationRuleStats"
      },
      "steps": {
        "items": {
          "$ref": "#/components/schemas/AutomationStep"
        },
        "type": "array"
      },
      "timeZone": {
        "type": "string"
      },
      "trigger": {
        "$ref": "#/components/schemas/AutomationTrigger"
      }
    },
    "required": [
      "attention",
      "chain",
      "conditions",
      "edited",
      "enabled",
      "id",
      "made",
      "name",
      "needs",
      "stats",
      "steps",
      "timeZone",
      "trigger"
    ],
    "type": "object"
  },
  "AutomationNeed": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string"
          },
          "kind": {
            "enum": [
              "column",
              "type",
              "field",
              "person",
              "filter",
              "form",
              "board",
              "webhook",
              "card",
              "snapshot"
            ],
            "type": "string"
          },
          "name": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "id"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "unheard",
            "type": "string"
          },
          "name": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "name"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "github",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "repositories",
            "type": "string"
          },
          "names": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "kind",
          "names"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationOrderRequest": {
    "additionalProperties": false,
    "properties": {
      "ids": {
        "items": {
          "type": "string"
        },
        "type": "array"
      }
    },
    "required": [
      "ids"
    ],
    "type": "object"
  },
  "AutomationOutgoing": {
    "additionalProperties": false,
    "properties": {
      "kind": {
        "const": "notify",
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "text": {
        "type": "string"
      },
      "via": {
        "enum": [
          "webhook",
          "slack",
          "teams"
        ],
        "type": "string"
      },
      "webhook": {
        "type": "string"
      }
    },
    "required": [
      "kind",
      "via",
      "webhook",
      "text"
    ],
    "type": "object"
  },
  "AutomationRecipient": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "assignee": {
            "const": true,
            "type": "boolean"
          }
        },
        "required": [
          "assignee"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "trigger": {
            "const": true,
            "type": "boolean"
          }
        },
        "required": [
          "trigger"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "person": {
            "type": "string"
          }
        },
        "required": [
          "person"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationRelated": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "field": {
            "type": "string"
          },
          "kind": {
            "const": "linked",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "blocked_by",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "blocking",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "children",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "filter": {
            "type": "string"
          },
          "kind": {
            "const": "saved_filter",
            "type": "string"
          },
          "tab": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "tab",
          "filter"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationResult": {
    "enum": [
      "done",
      "no_match",
      "skipped",
      "failed",
      "waiting"
    ],
    "type": "string"
  },
  "AutomationRuleBody": {
    "additionalProperties": false,
    "properties": {
      "chain": {
        "type": "boolean"
      },
      "conditions": {
        "items": {
          "$ref": "#/components/schemas/AutomationCondition"
        },
        "type": "array"
      },
      "name": {
        "type": "string"
      },
      "steps": {
        "items": {
          "$ref": "#/components/schemas/AutomationStep"
        },
        "type": "array"
      },
      "timeZone": {
        "type": "string"
      },
      "trigger": {
        "$ref": "#/components/schemas/AutomationTrigger"
      }
    },
    "required": [
      "name",
      "trigger",
      "conditions",
      "steps",
      "chain",
      "timeZone"
    ],
    "type": "object"
  },
  "AutomationRuleResponse": {
    "additionalProperties": false,
    "properties": {
      "rule": {
        "$ref": "#/components/schemas/AutomationListedRule"
      }
    },
    "required": [
      "rule"
    ],
    "type": "object"
  },
  "AutomationRuleStats": {
    "additionalProperties": false,
    "properties": {
      "failuresInARow": {
        "type": "number"
      },
      "lastRunAt": {
        "type": [
          "number",
          "null"
        ]
      },
      "nextAt": {
        "type": [
          "number",
          "null"
        ]
      },
      "runsThisWeek": {
        "type": "number"
      }
    },
    "required": [
      "lastRunAt",
      "runsThisWeek",
      "failuresInARow"
    ],
    "type": "object"
  },
  "AutomationRuleSummary": {
    "additionalProperties": false,
    "properties": {
      "conditions": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "id": {
        "type": "string"
      },
      "made": {
        "additionalProperties": false,
        "properties": {
          "at": {
            "type": "number"
          },
          "by": {
            "type": "string"
          }
        },
        "required": [
          "by",
          "at"
        ],
        "type": "object"
      },
      "name": {
        "type": "string"
      },
      "on": {
        "type": "boolean"
      },
      "paused": {
        "type": "boolean"
      },
      "picks": {
        "type": "boolean"
      },
      "steps": {
        "items": {
          "$ref": "#/components/schemas/AutomationSummaryStep"
        },
        "type": "array"
      },
      "trigger": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "on",
      "paused",
      "trigger",
      "picks",
      "conditions",
      "steps",
      "made"
    ],
    "type": "object"
  },
  "AutomationRun": {
    "additionalProperties": false,
    "properties": {
      "afterWait": {
        "type": "number"
      },
      "at": {
        "type": "number"
      },
      "card": {
        "anyOf": [
          {
            "additionalProperties": false,
            "properties": {
              "id": {
                "type": "string"
              },
              "key": {
                "type": "number"
              },
              "ref": {
                "type": "string"
              },
              "title": {
                "type": "string"
              }
            },
            "required": [
              "id",
              "key",
              "title"
            ],
            "type": "object"
          },
          {
            "type": "null"
          }
        ]
      },
      "gone": {
        "$ref": "#/components/schemas/AutomationGone"
      },
      "id": {
        "type": "string"
      },
      "reason": {
        "type": "string"
      },
      "result": {
        "$ref": "#/components/schemas/AutomationResult"
      },
      "ruleId": {
        "type": "string"
      },
      "ruleName": {
        "type": "string"
      },
      "steps": {
        "items": {
          "$ref": "#/components/schemas/AutomationStepLine"
        },
        "type": "array"
      },
      "tookMs": {
        "type": "number"
      },
      "waitsUntil": {
        "type": "number"
      }
    },
    "required": [
      "at",
      "card",
      "id",
      "result",
      "ruleId",
      "ruleName",
      "steps",
      "tookMs"
    ],
    "type": "object"
  },
  "AutomationRunNowRequest": {
    "additionalProperties": false,
    "properties": {
      "item": {
        "type": "string"
      }
    },
    "required": [
      "item"
    ],
    "type": "object"
  },
  "AutomationRunResponse": {
    "additionalProperties": false,
    "properties": {
      "run": {
        "$ref": "#/components/schemas/AutomationRun"
      }
    },
    "required": [
      "run"
    ],
    "type": "object"
  },
  "AutomationRunsResponse": {
    "additionalProperties": false,
    "properties": {
      "runs": {
        "items": {
          "$ref": "#/components/schemas/AutomationRun"
        },
        "type": "array"
      }
    },
    "required": [
      "runs"
    ],
    "type": "object"
  },
  "AutomationSecretResponse": {
    "additionalProperties": false,
    "properties": {
      "hook": {
        "$ref": "#/components/schemas/AutomationHookInfo"
      },
      "secret": {
        "type": "string"
      }
    },
    "required": [
      "secret",
      "hook"
    ],
    "type": "object"
  },
  "AutomationSetValue": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "text": {
            "type": "string"
          }
        },
        "required": [
          "text"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "number": {
            "type": "number"
          }
        },
        "required": [
          "number"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "list": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "list"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "date": {
            "$ref": "#/components/schemas/AutomationDay"
          }
        },
        "required": [
          "date"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "from": {
            "type": "string"
          }
        },
        "required": [
          "from"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationStamp": {
    "additionalProperties": false,
    "properties": {
      "account": {
        "type": "string"
      },
      "ai": {
        "const": true,
        "type": "boolean"
      },
      "at": {
        "type": "number"
      },
      "by": {
        "$ref": "#/components/schemas/ItemPerson"
      }
    },
    "required": [
      "by",
      "at"
    ],
    "type": "object"
  },
  "AutomationStep": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/AutomationAction"
      },
      {
        "$ref": "#/components/schemas/AutomationOutgoing"
      },
      {
        "$ref": "#/components/schemas/AutomationIf"
      },
      {
        "$ref": "#/components/schemas/AutomationBranch"
      },
      {
        "$ref": "#/components/schemas/AutomationAi"
      },
      {
        "$ref": "#/components/schemas/AutomationWait"
      },
      {
        "$ref": "#/components/schemas/CrossAppStep"
      },
      {
        "$ref": "#/components/schemas/ItemSnapshotStep"
      }
    ]
  },
  "AutomationStepLine": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "by": {
            "$ref": "#/components/schemas/ItemPerson"
          },
          "kind": {
            "const": "trigger",
            "type": "string"
          },
          "text": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "text"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "gone": {
            "$ref": "#/components/schemas/AutomationGone"
          },
          "kind": {
            "const": "condition",
            "type": "string"
          },
          "ok": {
            "type": "boolean"
          },
          "text": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "ok",
          "text"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "ai": {
            "const": true,
            "type": "boolean"
          },
          "already": {
            "const": true,
            "type": "boolean"
          },
          "gone": {
            "$ref": "#/components/schemas/AutomationGone"
          },
          "kind": {
            "const": "action",
            "type": "string"
          },
          "ok": {
            "type": "boolean"
          },
          "text": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "ok",
          "text"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "cards": {
            "type": "number"
          },
          "kind": {
            "const": "branch",
            "type": "string"
          },
          "ok": {
            "type": "boolean"
          },
          "text": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "ok",
          "text",
          "cards"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationSummaryLine": {
    "additionalProperties": false,
    "description": "One action as a reader sees it: its kind (for its icon; an outgoing action's `via` too) and its words.",
    "properties": {
      "kind": {
        "enum": [
          "move",
          "set_field",
          "clear_field",
          "assign",
          "add_label",
          "remove_label",
          "comment",
          "flag",
          "unflag",
          "archive",
          "create_card",
          "email",
          "set_type",
          "set_colour",
          "restore",
          "copy_card",
          "add_checklist",
          "link_card",
          "mention",
          "resolve_threads",
          "notify",
          "if",
          "for",
          "ai",
          "wait",
          "plan_card",
          "kb_page",
          "space_post",
          "doc_tab",
          "inbox_notice",
          "take_snapshot",
          "revert_snapshot"
        ],
        "type": "string"
      },
      "via": {
        "$ref": "#/components/schemas/AutomationVia"
      },
      "words": {
        "type": "string"
      }
    },
    "required": [
      "kind",
      "words"
    ],
    "type": "object"
  },
  "AutomationSummaryResponse": {
    "additionalProperties": false,
    "properties": {
      "rule": {
        "$ref": "#/components/schemas/AutomationRuleSummary"
      }
    },
    "required": [
      "rule"
    ],
    "type": "object"
  },
  "AutomationSummaryStep": {
    "additionalProperties": false,
    "description": "One step: its line, and an If / Else's or a For Related Cards' own conditions and steps.",
    "properties": {
      "conditions": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "else": {
        "items": {
          "$ref": "#/components/schemas/AutomationSummaryLine"
        },
        "type": "array"
      },
      "kind": {
        "enum": [
          "move",
          "set_field",
          "clear_field",
          "assign",
          "add_label",
          "remove_label",
          "comment",
          "flag",
          "unflag",
          "archive",
          "create_card",
          "email",
          "set_type",
          "set_colour",
          "restore",
          "copy_card",
          "add_checklist",
          "link_card",
          "mention",
          "resolve_threads",
          "notify",
          "if",
          "for",
          "ai",
          "wait",
          "plan_card",
          "kb_page",
          "space_post",
          "doc_tab",
          "inbox_notice",
          "take_snapshot",
          "revert_snapshot"
        ],
        "type": "string"
      },
      "then": {
        "items": {
          "$ref": "#/components/schemas/AutomationSummaryLine"
        },
        "type": "array"
      },
      "via": {
        "$ref": "#/components/schemas/AutomationVia"
      },
      "words": {
        "type": "string"
      }
    },
    "required": [
      "kind",
      "words"
    ],
    "type": "object"
  },
  "AutomationTestRequest": {
    "additionalProperties": false,
    "properties": {
      "item": {
        "type": "string"
      },
      "rule": {
        "$ref": "#/components/schemas/AutomationRuleBody"
      },
      "ruleId": {
        "type": "string"
      }
    },
    "required": [
      "rule",
      "item"
    ],
    "type": "object"
  },
  "AutomationToggleRequest": {
    "additionalProperties": false,
    "properties": {
      "enabled": {
        "type": "boolean"
      }
    },
    "required": [
      "enabled"
    ],
    "type": "object"
  },
  "AutomationTrigger": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "card_created",
            "type": "string"
          },
          "status": {
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "formTab": {
            "type": "string"
          },
          "kind": {
            "const": "form_response",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "board": {
            "type": "string"
          },
          "kind": {
            "const": "email_received",
            "type": "string"
          },
          "sender": {
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "from": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "kind": {
            "const": "card_moved",
            "type": "string"
          },
          "to": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "types": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "fields": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "kind": {
            "const": "field_changed",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "fields"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "comment_added",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "manual",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "at": {
            "$ref": "#/components/schemas/AutomationClock"
          },
          "dayOfMonth": {
            "type": "number"
          },
          "days": {
            "items": {
              "type": "number"
            },
            "type": "array"
          },
          "every": {
            "enum": [
              "day",
              "weekday",
              "week",
              "month"
            ],
            "type": "string"
          },
          "kind": {
            "const": "scheduled",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "every",
          "at"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "at": {
            "$ref": "#/components/schemas/AutomationClock"
          },
          "days": {
            "type": "number"
          },
          "kind": {
            "const": "due_in",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "days",
          "at"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "at": {
            "$ref": "#/components/schemas/AutomationClock"
          },
          "kind": {
            "const": "overdue",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "at"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "incoming_webhook",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "card_archived",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "card_restored",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "checklist_completed",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "threads_resolved",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "mentioned",
            "type": "string"
          },
          "people": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "card_unblocked",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "related_done",
            "type": "string"
          },
          "related": {
            "enum": [
              "children",
              "linked"
            ],
            "type": "string"
          }
        },
        "required": [
          "kind",
          "related"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "column_limit",
            "type": "string"
          },
          "limit": {
            "type": "number"
          },
          "status": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "status",
          "limit"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "at": {
            "$ref": "#/components/schemas/AutomationClock"
          },
          "days": {
            "type": "number"
          },
          "kind": {
            "const": "stuck",
            "type": "string"
          },
          "statuses": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "kind",
          "days",
          "at"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "pull_request_opened",
            "type": "string"
          },
          "repositories": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "pull_request_merged",
            "type": "string"
          },
          "repositories": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "pull_request_closed",
            "type": "string"
          },
          "repositories": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "pull_request_checks",
            "type": "string"
          },
          "repositories": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "result": {
            "enum": [
              "failing",
              "passing"
            ],
            "type": "string"
          }
        },
        "required": [
          "kind",
          "result"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationVia": {
    "enum": [
      "webhook",
      "slack",
      "teams"
    ],
    "type": "string"
  },
  "AutomationWait": {
    "additionalProperties": false,
    "properties": {
      "hours": {
        "type": "number"
      },
      "kind": {
        "const": "wait",
        "type": "string"
      }
    },
    "required": [
      "kind",
      "hours"
    ],
    "type": "object"
  },
  "AutomationWho": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "person": {
            "type": "string"
          }
        },
        "required": [
          "person"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "role": {
            "enum": [
              "editor",
              "participant",
              "agent"
            ],
            "type": "string"
          }
        },
        "required": [
          "role"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationsListResponse": {
    "additionalProperties": false,
    "properties": {
      "boards": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "id": {
              "type": "string"
            },
            "name": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "name"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "filters": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "id": {
              "type": "string"
            },
            "name": {
              "type": "string"
            },
            "tab": {
              "type": "string"
            }
          },
          "required": [
            "tab",
            "id",
            "name"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "guest": {
        "const": true,
        "type": "boolean"
      },
      "owner": {
        "$ref": "#/components/schemas/TierOwner"
      },
      "people": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "id": {
              "type": "string"
            },
            "name": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "name"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "rules": {
        "items": {
          "$ref": "#/components/schemas/AutomationListedRule"
        },
        "type": "array"
      },
      "rulesMax": {
        "type": "number"
      },
      "runsPerDay": {
        "type": "number"
      },
      "runsToday": {
        "type": "number"
      }
    },
    "required": [
      "rules",
      "runsToday",
      "runsPerDay"
    ],
    "type": "object"
  },
  "Axis": {
    "enum": [
      "r",
      "c"
    ],
    "type": "string"
  },
  "BackgroundPattern": {
    "enum": [
      "grid",
      "blank",
      "lines",
      "crosshatch",
      "graph",
      "confetti",
      "stripes",
      "diagonal",
      "waves",
      "bricks",
      "hexagonal",
      "engineering",
      "checkerboard",
      "sparkles",
      "eggs",
      "cobwebs",
      "snowflakes",
      "candy-stripes",
      "flow",
      "drift",
      "aurora",
      "ripple",
      "ribbons"
    ],
    "type": "string"
  },
  "BoardFilter": {
    "additionalProperties": false,
    "properties": {
      "due": {
        "$ref": "#/components/schemas/SavedDueWindow"
      },
      "filters": {
        "items": {
          "$ref": "#/components/schemas/CardSearchFilter"
        },
        "type": "array"
      },
      "mine": {
        "const": true,
        "type": "boolean"
      },
      "person": {
        "type": "string"
      },
      "priority": {
        "$ref": "#/components/schemas/Priority"
      },
      "text": {
        "type": "string"
      },
      "type": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "BoardSortDir": {
    "enum": [
      "asc",
      "desc"
    ],
    "type": "string"
  },
  "BoardSortLevel": {
    "additionalProperties": false,
    "properties": {
      "dir": {
        "$ref": "#/components/schemas/BoardSortDir"
      },
      "field": {
        "type": "string"
      }
    },
    "required": [
      "field",
      "dir"
    ],
    "type": "object"
  },
  "BoardWidgetId": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/BoardWidgetKind"
      },
      {
        "$ref": "#/components/schemas/FieldWidgetKey"
      }
    ]
  },
  "BoardWidgetKind": {
    "enum": [
      "count",
      "progress",
      "filter",
      "mine",
      "people",
      "unplaced",
      "types",
      "wip",
      "due",
      "points",
      "time",
      "priorities",
      "unassigned",
      "top-voted",
      "stale"
    ],
    "type": "string"
  },
  "Border": {
    "additionalProperties": false,
    "properties": {
      "c": {
        "type": "string"
      },
      "s": {
        "$ref": "#/components/schemas/BorderStyle"
      },
      "w": {
        "enum": [
          1,
          2,
          3
        ],
        "type": "number"
      }
    },
    "required": [
      "w",
      "s",
      "c"
    ],
    "type": "object"
  },
  "BorderRadius": {
    "enum": [
      "none",
      "sm",
      "md",
      "lg",
      "full"
    ],
    "type": "string"
  },
  "BorderStroke": {
    "enum": [
      "none",
      "thin",
      "medium",
      "thick",
      "extra-thick"
    ],
    "type": "string"
  },
  "BorderStyle": {
    "enum": [
      "solid",
      "dashed",
      "dotted"
    ],
    "type": "string"
  },
  "BoundaryStyle": {
    "enum": [
      "tab",
      "inset",
      "c4"
    ],
    "type": "string"
  },
  "BoxedElement": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/ShapeElement"
      },
      {
        "$ref": "#/components/schemas/TextElement"
      },
      {
        "$ref": "#/components/schemas/StickyElement"
      },
      {
        "$ref": "#/components/schemas/ImageElement"
      },
      {
        "$ref": "#/components/schemas/FreehandElement"
      },
      {
        "$ref": "#/components/schemas/TableElement"
      },
      {
        "$ref": "#/components/schemas/AnnotationElement"
      },
      {
        "$ref": "#/components/schemas/LinkCardElement"
      },
      {
        "$ref": "#/components/schemas/VideoElement"
      }
    ]
  },
  "Calculation": {
    "enum": [
      "childCount",
      "childrenDone",
      "rollup",
      "lookup",
      "formula"
    ],
    "type": "string"
  },
  "CalendarFeedIssueResponse": {
    "additionalProperties": false,
    "description": "POST /api/projects/:id/calendar-feed: the feed made (or its link reset), and its link's path (`/api/calendar/<plan id>/lpf_….ics`), answered this once.",
    "properties": {
      "feed": {
        "$ref": "#/components/schemas/CalendarFeedSettings"
      },
      "path": {
        "type": "string"
      }
    },
    "required": [
      "feed",
      "path"
    ],
    "type": "object"
  },
  "CalendarFeedOptions": {
    "additionalProperties": false,
    "description": "What a feed shows: the cards of some card types (null: every type), only the cards that name the person, and done cards or not. `boardId`, read-only, is a feed made before card types (one board's cards); saving options clears it.",
    "properties": {
      "boardId": {
        "type": [
          "string",
          "null"
        ]
      },
      "includeDone": {
        "type": "boolean"
      },
      "mine": {
        "type": "boolean"
      },
      "typeIds": {
        "anyOf": [
          {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          {
            "type": "null"
          }
        ]
      }
    },
    "required": [
      "typeIds",
      "mine",
      "includeDone"
    ],
    "type": "object"
  },
  "CalendarFeedOptionsResponse": {
    "additionalProperties": false,
    "description": "PUT /api/projects/:id/calendar-feed: the feed with its new options, its link kept.",
    "properties": {
      "feed": {
        "$ref": "#/components/schemas/CalendarFeedSettings"
      }
    },
    "required": [
      "feed"
    ],
    "type": "object"
  },
  "CalendarFeedResponse": {
    "additionalProperties": false,
    "description": "GET /api/projects/:id/calendar-feed: the person's feed, or null for none, and the plan's card types.",
    "properties": {
      "feed": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/CalendarFeedSettings"
          },
          {
            "type": "null"
          }
        ]
      },
      "types": {
        "items": {
          "$ref": "#/components/schemas/CalendarFeedType"
        },
        "type": "array"
      }
    },
    "required": [
      "feed",
      "types"
    ],
    "type": "object"
  },
  "CalendarFeedSettings": {
    "additionalProperties": false,
    "description": "The person's own feed: its options, and when its link was made (a reset renews it), epoch ms.",
    "properties": {
      "boardId": {
        "type": [
          "string",
          "null"
        ]
      },
      "createdAt": {
        "type": "number"
      },
      "includeDone": {
        "type": "boolean"
      },
      "mine": {
        "type": "boolean"
      },
      "typeIds": {
        "anyOf": [
          {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          {
            "type": "null"
          }
        ]
      }
    },
    "required": [
      "createdAt",
      "includeDone",
      "mine",
      "typeIds"
    ],
    "type": "object"
  },
  "CalendarFeedType": {
    "additionalProperties": false,
    "description": "A card type the Card Types option may name: its id, name, and the glyph and colour its cards wear.",
    "properties": {
      "color": {
        "type": "string"
      },
      "glyph": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "glyph",
      "color"
    ],
    "type": "object"
  },
  "CalloutTone": {
    "enum": [
      "info",
      "tip",
      "warning"
    ],
    "type": "string"
  },
  "CapabilitiesResponse": {
    "additionalProperties": false,
    "properties": {
      "apiBase": {
        "type": "string"
      },
      "authEnabled": {
        "type": "boolean"
      },
      "cli": {
        "additionalProperties": false,
        "properties": {
          "minVersion": {
            "type": "string"
          }
        },
        "required": [
          "minVersion"
        ],
        "type": "object"
      },
      "communityEnabled": {
        "type": "boolean"
      },
      "emailEnabled": {
        "type": "boolean"
      },
      "githubEnabled": {
        "type": "boolean"
      },
      "oauthIssuer": {
        "type": "string"
      },
      "projectFormat": {
        "type": "number"
      }
    },
    "type": "object"
  },
  "CardField": {
    "anyOf": [
      {
        "const": "key",
        "type": "string"
      },
      {
        "const": "type",
        "type": "string"
      },
      {
        "const": "assignee",
        "type": "string"
      },
      {
        "const": "priority",
        "type": "string"
      },
      {
        "const": "labels",
        "type": "string"
      },
      {
        "const": "estimate",
        "type": "string"
      },
      {
        "const": "start",
        "type": "string"
      },
      {
        "const": "due",
        "type": "string"
      },
      {
        "const": "votes",
        "type": "string"
      },
      {
        "const": "checklist",
        "type": "string"
      },
      {
        "const": "comments",
        "type": "string"
      },
      {
        "const": "description",
        "type": "string"
      },
      {
        "const": "attachments",
        "type": "string"
      },
      {
        "const": "cover",
        "type": "string"
      },
      {
        "const": "age",
        "type": "string"
      },
      {
        "const": "createdAt",
        "type": "string"
      },
      {
        "const": "createdBy",
        "type": "string"
      },
      {
        "const": "updatedAt",
        "type": "string"
      },
      {
        "const": "updatedBy",
        "type": "string"
      },
      {
        "$ref": "#/components/schemas/CustomCardField"
      }
    ]
  },
  "CardMedia": {
    "enum": [
      "badge",
      "tile",
      "initial"
    ],
    "type": "string"
  },
  "CardRef": {
    "additionalProperties": false,
    "description": "One card a thread is on: its plan and id, its number, and (a card in another plan) that plan's name when the thread was added there. `ref`, its prefixed number when it was added (\"WI-12\"), is what another plan, which has none of this plan's card types, shows (docs/specs/026-plan/item-types.md \"Card number prefixes\" \"Across plans\").",
    "properties": {
      "itemId": {
        "type": "string"
      },
      "key": {
        "type": [
          "number",
          "null"
        ]
      },
      "projectId": {
        "type": "string"
      },
      "projectName": {
        "type": "string"
      },
      "ref": {
        "type": "string"
      }
    },
    "required": [
      "projectId",
      "itemId",
      "key"
    ],
    "type": "object"
  },
  "CardSearchFilter": {
    "additionalProperties": false,
    "properties": {
      "by": {
        "$ref": "#/components/schemas/SwimlaneBy"
      },
      "field": {
        "type": "string"
      },
      "key": {
        "type": "string"
      }
    },
    "required": [
      "by",
      "key"
    ],
    "type": "object"
  },
  "CardSize": {
    "enum": [
      "minimal",
      "detailed"
    ],
    "type": "string"
  },
  "CardTable": {
    "additionalProperties": false,
    "properties": {
      "cols": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "c": {
              "type": "string"
            },
            "field": {
              "type": "string"
            }
          },
          "required": [
            "c",
            "field"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "controls": {
        "type": "string"
      },
      "drafts": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "head": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "rows": {
        "additionalProperties": {
          "type": "string"
        },
        "type": "object"
      },
      "type": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "head",
      "cols",
      "rows",
      "type"
    ],
    "type": "object"
  },
  "CardTemplate": {
    "additionalProperties": false,
    "properties": {
      "fields": {
        "$ref": "#/components/schemas/ItemFields"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "fields"
    ],
    "type": "object"
  },
  "CardThread": {
    "additionalProperties": false,
    "properties": {
      "cards": {
        "items": {
          "$ref": "#/components/schemas/CardRef"
        },
        "type": "array"
      },
      "comments": {
        "items": {
          "$ref": "#/components/schemas/Comment"
        },
        "type": "array"
      },
      "createdAt": {
        "type": "number"
      },
      "createdBy": {
        "$ref": "#/components/schemas/ThreadPerson"
      },
      "field": {
        "type": "string"
      },
      "home": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "resolved": {
        "type": "boolean"
      },
      "resolvedAt": {
        "type": "number"
      },
      "resolvedBy": {
        "type": "string"
      },
      "resolvedById": {
        "type": "string"
      },
      "rev": {
        "type": "number"
      },
      "title": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "title",
      "resolved",
      "comments",
      "createdAt",
      "createdBy",
      "updatedAt",
      "home",
      "cards",
      "rev"
    ],
    "type": "object"
  },
  "CardThreadAddCardRequest": {
    "additionalProperties": false,
    "properties": {
      "itemId": {
        "type": "string"
      },
      "projectId": {
        "type": "string"
      }
    },
    "required": [
      "itemId"
    ],
    "type": "object"
  },
  "CardThreadCommentRequest": {
    "additionalProperties": false,
    "properties": {
      "label": {
        "const": "review",
        "description": "What the comment is: `review` for Sprint Review feedback; only on a reply.",
        "type": "string"
      },
      "mentions": {
        "items": {
          "$ref": "#/components/schemas/CommentMention"
        },
        "type": "array"
      },
      "text": {
        "type": "string"
      }
    },
    "required": [
      "text"
    ],
    "type": "object"
  },
  "CardThreadReactionRequest": {
    "additionalProperties": false,
    "properties": {
      "emoji": {
        "$ref": "#/components/schemas/CommentReactionId"
      },
      "key": {
        "type": "string"
      },
      "on": {
        "type": "boolean"
      }
    },
    "required": [
      "emoji",
      "on"
    ],
    "type": "object"
  },
  "CardThreadRenameRequest": {
    "additionalProperties": false,
    "properties": {
      "title": {
        "type": "string"
      }
    },
    "required": [
      "title"
    ],
    "type": "object"
  },
  "CardThreadStartRequest": {
    "additionalProperties": false,
    "properties": {
      "field": {
        "type": "string"
      },
      "label": {
        "const": "review",
        "description": "What the comment is: `review` for Sprint Review feedback (shown as Review Feedback); else 400 label_invalid.",
        "type": "string"
      },
      "mentions": {
        "items": {
          "$ref": "#/components/schemas/CommentMention"
        },
        "type": "array"
      },
      "text": {
        "type": "string"
      },
      "title": {
        "type": "string"
      }
    },
    "required": [
      "text"
    ],
    "type": "object"
  },
  "CardThreadWriteResponse": {
    "additionalProperties": false,
    "properties": {
      "commentId": {
        "type": "string"
      },
      "thread": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/CardThread"
          },
          {
            "type": "null"
          }
        ]
      }
    },
    "required": [
      "thread"
    ],
    "type": "object"
  },
  "CardThreadsResponse": {
    "additionalProperties": false,
    "properties": {
      "threads": {
        "items": {
          "$ref": "#/components/schemas/CardThread"
        },
        "type": "array"
      }
    },
    "required": [
      "threads"
    ],
    "type": "object"
  },
  "CardTypeRule": {
    "additionalProperties": false,
    "properties": {
      "anyOf": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "fields": {
        "additionalProperties": {
          "type": "string"
        },
        "type": "object"
      },
      "id": {
        "type": "string"
      },
      "questionId": {
        "type": "string"
      },
      "status": {
        "type": "string"
      },
      "typeId": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "questionId",
      "anyOf",
      "typeId",
      "status"
    ],
    "type": "object"
  },
  "CellChange": {
    "additionalProperties": false,
    "properties": {
      "c": {
        "type": "string"
      },
      "f": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/FormatPatch"
          },
          {
            "type": "null"
          }
        ]
      },
      "i": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/CellInput"
          },
          {
            "type": "null"
          }
        ]
      },
      "r": {
        "type": "string"
      }
    },
    "required": [
      "r",
      "c"
    ],
    "type": "object"
  },
  "CellCommentThreads": {
    "additionalProperties": {
      "$ref": "#/components/schemas/CommentThread"
    },
    "type": "object"
  },
  "CellFormat": {
    "additionalProperties": false,
    "properties": {
      "b": {
        "const": true,
        "type": "boolean"
      },
      "bb": {
        "$ref": "#/components/schemas/Border"
      },
      "bg": {
        "type": "string"
      },
      "bl": {
        "$ref": "#/components/schemas/Border"
      },
      "br": {
        "$ref": "#/components/schemas/Border"
      },
      "bt": {
        "$ref": "#/components/schemas/Border"
      },
      "cur": {
        "type": "string"
      },
      "dp": {
        "type": "number"
      },
      "fc": {
        "type": "string"
      },
      "ff": {
        "type": "string"
      },
      "fs": {
        "$ref": "#/components/schemas/FontSize"
      },
      "ha": {
        "enum": [
          "l",
          "c",
          "r"
        ],
        "type": "string"
      },
      "i": {
        "const": true,
        "type": "boolean"
      },
      "nc": {
        "type": "string"
      },
      "nf": {
        "$ref": "#/components/schemas/NumberFormatKind"
      },
      "st": {
        "const": true,
        "type": "boolean"
      },
      "u": {
        "const": true,
        "type": "boolean"
      },
      "va": {
        "enum": [
          "t",
          "m",
          "b"
        ],
        "type": "string"
      },
      "wr": {
        "enum": [
          "o",
          "w",
          "c"
        ],
        "type": "string"
      }
    },
    "type": "object"
  },
  "CellInput": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "n": {
            "type": "number"
          }
        },
        "required": [
          "n"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "s": {
            "type": "string"
          }
        },
        "required": [
          "s"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "b": {
            "type": "boolean"
          }
        },
        "required": [
          "b"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "f": {
            "$ref": "#/components/schemas/StoredFormula"
          }
        },
        "required": [
          "f"
        ],
        "type": "object"
      }
    ]
  },
  "ChangesetAuthor": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "name",
      "color"
    ],
    "type": "object"
  },
  "ChangesetBase": {
    "additionalProperties": false,
    "properties": {
      "elements": {
        "additionalProperties": {
          "type": "string"
        },
        "type": "object"
      },
      "rev": {
        "type": "number"
      }
    },
    "required": [
      "rev"
    ],
    "type": "object"
  },
  "ChangesetCounts": {
    "additionalProperties": false,
    "properties": {
      "added": {
        "type": "number"
      },
      "changed": {
        "type": "number"
      },
      "removed": {
        "type": "number"
      }
    },
    "required": [
      "added",
      "changed",
      "removed"
    ],
    "type": "object"
  },
  "ChangesetDetail": {
    "additionalProperties": false,
    "properties": {
      "changeset": {
        "$ref": "#/components/schemas/ChangesetSummary"
      },
      "results": {
        "items": {
          "$ref": "#/components/schemas/ResultLine"
        },
        "type": "array"
      },
      "text": {
        "type": "string"
      }
    },
    "required": [
      "changeset",
      "results",
      "text"
    ],
    "type": "object"
  },
  "ChangesetReplaceBody": {
    "additionalProperties": false,
    "properties": {
      "dashboard": {
        "additionalProperties": {},
        "type": "object"
      },
      "elements": {
        "items": {},
        "type": "array"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "form": {
        "additionalProperties": {},
        "type": "object"
      },
      "kind": {
        "enum": [
          "board",
          "sheet"
        ],
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "template": {
        "type": "string"
      },
      "theme": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "ChangesetRequest": {
    "additionalProperties": false,
    "properties": {
      "base": {
        "$ref": "#/components/schemas/ChangesetBase"
      },
      "operations": {
        "anyOf": [
          {
            "items": {},
            "type": "array"
          },
          {
            "type": "string"
          }
        ]
      },
      "replace": {
        "$ref": "#/components/schemas/ChangesetReplaceBody"
      },
      "strict": {
        "type": "boolean"
      },
      "style": {
        "$ref": "#/components/schemas/ChangesetStyleBody"
      },
      "summary": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "ChangesetResponse": {
    "additionalProperties": false,
    "properties": {
      "changeset": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ChangesetWritten"
          },
          {
            "type": "null"
          }
        ]
      },
      "dryRun": {
        "type": "boolean"
      },
      "results": {
        "items": {
          "$ref": "#/components/schemas/ResultLine"
        },
        "type": "array"
      },
      "text": {
        "type": "string"
      },
      "warnings": {
        "items": {
          "type": "string"
        },
        "type": "array"
      }
    },
    "required": [
      "dryRun",
      "changeset",
      "results",
      "text",
      "warnings"
    ],
    "type": "object"
  },
  "ChangesetStyleBody": {
    "additionalProperties": false,
    "properties": {
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "font": {
        "type": "string"
      },
      "theme": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "ChangesetSummary": {
    "additionalProperties": false,
    "properties": {
      "agent": {
        "type": "boolean"
      },
      "author": {
        "$ref": "#/components/schemas/ChangesetAuthor"
      },
      "counts": {
        "$ref": "#/components/schemas/ChangesetCounts"
      },
      "createdAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "rev": {
        "type": "number"
      },
      "revertOf": {
        "type": [
          "string",
          "null"
        ]
      },
      "summary": {
        "type": [
          "string",
          "null"
        ]
      },
      "tabId": {
        "type": "string"
      },
      "tokenId": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "tabId",
      "rev",
      "author",
      "agent",
      "summary",
      "counts",
      "revertOf",
      "createdAt"
    ],
    "type": "object"
  },
  "ChangesetWritten": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "previousRev": {
        "type": "number"
      },
      "rebasedOver": {
        "type": "number"
      },
      "rev": {
        "type": "number"
      },
      "tabId": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "tabId",
      "rev",
      "previousRev",
      "rebasedOver"
    ],
    "type": "object"
  },
  "ChartLegendPosition": {
    "enum": [
      "top",
      "right",
      "bottom",
      "left"
    ],
    "type": "string"
  },
  "ChartPaletteId": {
    "enum": [
      "vivid",
      "ocean",
      "forest",
      "sunset",
      "berry",
      "earth",
      "grey",
      "contrast"
    ],
    "type": "string"
  },
  "ChartSource": {
    "additionalProperties": false,
    "properties": {
      "cols": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "range": {
        "additionalProperties": false,
        "properties": {
          "c1": {
            "type": "string"
          },
          "c2": {
            "type": "string"
          },
          "r1": {
            "type": "string"
          },
          "r2": {
            "type": "string"
          }
        },
        "required": [
          "r1",
          "c1",
          "r2",
          "c2"
        ],
        "type": "object"
      },
      "sheetId": {
        "type": "string"
      }
    },
    "required": [
      "sheetId",
      "range"
    ],
    "type": "object"
  },
  "ChartVariant": {
    "enum": [
      "horizontal",
      "area",
      "scatter",
      "doughnut"
    ],
    "type": "string"
  },
  "ChecklistItem": {
    "additionalProperties": false,
    "properties": {
      "done": {
        "type": "boolean"
      },
      "text": {
        "type": "string"
      }
    },
    "required": [
      "text",
      "done"
    ],
    "type": "object"
  },
  "ChipLook": {
    "enum": [
      "solid",
      "ink",
      "outline",
      "tinted",
      "quiet"
    ],
    "type": "string"
  },
  "CodeLanguage": {
    "enum": [
      "plain",
      "ts",
      "js",
      "python",
      "json",
      "bash",
      "sql",
      "html",
      "css",
      "yaml"
    ],
    "type": "string"
  },
  "CodeThemeId": {
    "enum": [
      "midnight",
      "graphite",
      "ocean",
      "forest",
      "plum",
      "contrast",
      "paper",
      "parchment"
    ],
    "type": "string"
  },
  "ColumnWidth": {
    "enum": [
      1,
      2,
      3
    ],
    "type": "number"
  },
  "Comment": {
    "additionalProperties": false,
    "properties": {
      "agent": {
        "type": "string"
      },
      "ai": {
        "const": true,
        "type": "boolean"
      },
      "authorColor": {
        "type": "string"
      },
      "authorId": {
        "type": "string"
      },
      "authorName": {
        "type": "string"
      },
      "automation": {
        "additionalProperties": false,
        "properties": {
          "rule": {
            "type": "string"
          },
          "ruleId": {
            "type": "string"
          }
        },
        "required": [
          "ruleId",
          "rule"
        ],
        "type": "object"
      },
      "createdAt": {
        "type": "number"
      },
      "editedAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "label": {
        "$ref": "#/components/schemas/CommentLabel"
      },
      "mentions": {
        "items": {
          "$ref": "#/components/schemas/CommentMention"
        },
        "type": "array"
      },
      "needsResponse": {
        "const": true,
        "type": "boolean"
      },
      "reactions": {
        "items": {
          "$ref": "#/components/schemas/CommentReaction"
        },
        "type": "array"
      },
      "text": {
        "type": "string"
      },
      "tokenId": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "text",
      "createdAt",
      "authorName",
      "authorColor"
    ],
    "type": "object"
  },
  "CommentLabel": {
    "const": "review",
    "type": "string"
  },
  "CommentMention": {
    "additionalProperties": false,
    "properties": {
      "handle": {
        "type": "string"
      },
      "memberId": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "userId": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "userId",
      "name",
      "handle"
    ],
    "type": "object"
  },
  "CommentReaction": {
    "additionalProperties": false,
    "properties": {
      "by": {
        "type": "string"
      },
      "emoji": {
        "$ref": "#/components/schemas/CommentReactionId"
      },
      "name": {
        "type": "string"
      },
      "person": {
        "type": "string"
      }
    },
    "required": [
      "emoji",
      "by",
      "name"
    ],
    "type": "object"
  },
  "CommentReactionId": {
    "enum": [
      "thumbs-up",
      "thumbs-down",
      "laugh",
      "hooray",
      "heart",
      "eyes"
    ],
    "type": "string"
  },
  "CommentThread": {
    "additionalProperties": false,
    "properties": {
      "comments": {
        "items": {
          "$ref": "#/components/schemas/Comment"
        },
        "type": "array"
      },
      "resolved": {
        "type": "boolean"
      }
    },
    "required": [
      "comments",
      "resolved"
    ],
    "type": "object"
  },
  "CommentsView": {
    "additionalProperties": false,
    "properties": {
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "threads": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "cell": {
              "type": "string"
            },
            "comments": {
              "items": {
                "additionalProperties": false,
                "properties": {
                  "authorName": {
                    "type": "string"
                  },
                  "createdAt": {
                    "type": "number"
                  },
                  "text": {
                    "type": "string"
                  }
                },
                "required": [
                  "authorName",
                  "createdAt",
                  "text"
                ],
                "type": "object"
              },
              "type": "array"
            },
            "kind": {
              "type": "string"
            },
            "label": {
              "type": [
                "string",
                "null"
              ]
            },
            "ref": {
              "type": "string"
            },
            "resolved": {
              "type": "boolean"
            }
          },
          "required": [
            "ref",
            "kind",
            "label",
            "resolved",
            "comments"
          ],
          "type": "object"
        },
        "type": "array"
      }
    },
    "required": [
      "header",
      "threads",
      "elision"
    ],
    "type": "object"
  },
  "CommunityApp": {
    "enum": [
      "livediagram.app",
      "liveplanner.app",
      "livedocuments.app",
      "livedesign.app",
      "livehuddle.app",
      "liveknowledge.app"
    ],
    "type": "string"
  },
  "CommunityAuthor": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "picture": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "name",
      "color",
      "picture"
    ],
    "type": "object"
  },
  "CommunityCategory": {
    "enum": [
      "branding",
      "campus",
      "careers",
      "decisions",
      "education",
      "engineering",
      "events",
      "finance",
      "games",
      "goals",
      "handbooks",
      "health",
      "hiring",
      "home",
      "homes",
      "ideas",
      "learning",
      "marketing",
      "media",
      "meetings",
      "office",
      "onboarding",
      "other",
      "outdoor",
      "people",
      "personal",
      "photos",
      "pitches",
      "planning",
      "plans",
      "printing",
      "processes",
      "product",
      "recreation",
      "reports",
      "retros",
      "sales",
      "shopping",
      "social",
      "software",
      "speeches",
      "strategy",
      "support",
      "team",
      "travel",
      "venues",
      "websites",
      "work"
    ],
    "type": "string"
  },
  "CommunityMinePost": {
    "additionalProperties": false,
    "properties": {
      "anonymous": {
        "type": "boolean"
      },
      "app": {
        "$ref": "#/components/schemas/CommunityApp"
      },
      "author": {
        "$ref": "#/components/schemas/CommunityAuthor"
      },
      "category": {
        "$ref": "#/components/schemas/CommunityCategory"
      },
      "copyCount": {
        "type": "number"
      },
      "description": {
        "type": "string"
      },
      "documentId": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "likeCount": {
        "type": "number"
      },
      "liked": {
        "type": "boolean"
      },
      "publishedAt": {
        "type": "number"
      },
      "shareCode": {
        "type": "string"
      },
      "state": {
        "$ref": "#/components/schemas/CommunityPostState"
      },
      "tags": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "title": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "anonymous",
      "app",
      "author",
      "category",
      "copyCount",
      "description",
      "documentId",
      "id",
      "likeCount",
      "liked",
      "publishedAt",
      "shareCode",
      "state",
      "tags",
      "title",
      "updatedAt"
    ],
    "type": "object"
  },
  "CommunityMineResponse": {
    "additionalProperties": false,
    "properties": {
      "nextOffset": {
        "type": [
          "number",
          "null"
        ]
      },
      "posts": {
        "items": {
          "$ref": "#/components/schemas/CommunityMinePost"
        },
        "type": "array"
      },
      "totals": {
        "$ref": "#/components/schemas/CommunityMineTotals"
      }
    },
    "required": [
      "posts",
      "nextOffset",
      "totals"
    ],
    "type": "object"
  },
  "CommunityMineTotals": {
    "additionalProperties": false,
    "properties": {
      "copies": {
        "type": "number"
      },
      "likes": {
        "type": "number"
      },
      "posts": {
        "type": "number"
      }
    },
    "required": [
      "posts",
      "likes",
      "copies"
    ],
    "type": "object"
  },
  "CommunityOwnPost": {
    "additionalProperties": false,
    "properties": {
      "anonymous": {
        "type": "boolean"
      },
      "app": {
        "$ref": "#/components/schemas/CommunityApp"
      },
      "author": {
        "$ref": "#/components/schemas/CommunityAuthor"
      },
      "category": {
        "$ref": "#/components/schemas/CommunityCategory"
      },
      "copyCount": {
        "type": "number"
      },
      "description": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "likeCount": {
        "type": "number"
      },
      "liked": {
        "type": "boolean"
      },
      "publishedAt": {
        "type": "number"
      },
      "shareCode": {
        "type": "string"
      },
      "state": {
        "$ref": "#/components/schemas/CommunityPostState"
      },
      "tags": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "title": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "anonymous",
      "app",
      "author",
      "category",
      "copyCount",
      "description",
      "id",
      "likeCount",
      "liked",
      "publishedAt",
      "shareCode",
      "state",
      "tags",
      "title",
      "updatedAt"
    ],
    "type": "object"
  },
  "CommunityPostInput": {
    "additionalProperties": false,
    "properties": {
      "anonymous": {
        "type": "boolean"
      },
      "category": {
        "$ref": "#/components/schemas/CommunityCategory"
      },
      "description": {
        "type": "string"
      },
      "tags": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "title": {
        "type": "string"
      }
    },
    "required": [
      "title",
      "description",
      "category",
      "tags",
      "anonymous"
    ],
    "type": "object"
  },
  "CommunityPostState": {
    "enum": [
      "listed",
      "hidden"
    ],
    "type": "string"
  },
  "CommunityShareInfo": {
    "additionalProperties": false,
    "properties": {
      "author": {
        "$ref": "#/components/schemas/CommunityAuthor"
      },
      "postId": {
        "type": "string"
      }
    },
    "required": [
      "postId",
      "author"
    ],
    "type": "object"
  },
  "ConceptAnim": {
    "enum": [
      "build",
      "pulse",
      "flow"
    ],
    "type": "string"
  },
  "ConceptRow": {
    "additionalProperties": false,
    "properties": {
      "label": {
        "type": "string"
      },
      "note": {
        "type": "string"
      }
    },
    "required": [
      "label"
    ],
    "type": "object"
  },
  "ConditionOp": {
    "enum": [
      "empty",
      "notEmpty",
      "contains",
      "notContains",
      "startsWith",
      "endsWith",
      "exactly",
      "dateBefore",
      "dateAfter",
      "dateOn",
      "gt",
      "gte",
      "lt",
      "lte",
      "between",
      "eq",
      "neq"
    ],
    "type": "string"
  },
  "ContentBlock": {
    "enum": [
      "text",
      "callout",
      "link",
      "image"
    ],
    "type": "string"
  },
  "CreationTabKind": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/PlanTabKind"
      },
      {
        "const": "empty",
        "type": "string"
      }
    ]
  },
  "CrossAppStep": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/PlanCardStep"
      },
      {
        "$ref": "#/components/schemas/KbPageStep"
      },
      {
        "$ref": "#/components/schemas/SpacePostStep"
      },
      {
        "$ref": "#/components/schemas/DocTabStep"
      },
      {
        "$ref": "#/components/schemas/InboxNoticeStep"
      }
    ]
  },
  "CrossAppTarget": {
    "additionalProperties": false,
    "properties": {
      "app": {
        "$ref": "#/components/schemas/App"
      },
      "item": {
        "type": "string"
      },
      "title": {
        "type": "string"
      }
    },
    "required": [
      "app",
      "item",
      "title"
    ],
    "type": "object"
  },
  "CurrentTokenResponse": {
    "additionalProperties": false,
    "properties": {
      "accountId": {
        "type": "string"
      },
      "accountName": {
        "type": [
          "string",
          "null"
        ]
      },
      "expiresAt": {
        "type": [
          "number",
          "null"
        ]
      },
      "role": {
        "enum": [
          "full",
          "read-only"
        ],
        "type": "string"
      },
      "tokenId": {
        "type": "string"
      },
      "tokenName": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "accountId",
      "accountName",
      "tokenId",
      "tokenName",
      "role",
      "expiresAt"
    ],
    "type": "object"
  },
  "CustomCardField": {
    "type": "string"
  },
  "CustomFieldDef": {
    "additionalProperties": false,
    "properties": {
      "aggregate": {
        "$ref": "#/components/schemas/Aggregate"
      },
      "blocks": {
        "type": "boolean"
      },
      "calculation": {
        "$ref": "#/components/schemas/Calculation"
      },
      "currency": {
        "type": "string"
      },
      "formula": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "kind": {
        "$ref": "#/components/schemas/CustomFieldKind"
      },
      "label": {
        "type": "string"
      },
      "linkType": {
        "type": "string"
      },
      "linkTypes": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "multiple": {
        "type": "boolean"
      },
      "notifies": {
        "type": "boolean"
      },
      "onCard": {
        "type": "boolean"
      },
      "options": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "required": {
        "type": "boolean"
      },
      "result": {
        "$ref": "#/components/schemas/FormulaResult"
      },
      "scale": {
        "type": "number"
      },
      "showAs": {
        "const": "percent",
        "type": "string"
      },
      "source": {
        "type": "string"
      },
      "through": {
        "type": "string"
      },
      "timeSpent": {
        "type": "boolean"
      },
      "withTime": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "label",
      "kind"
    ],
    "type": "object"
  },
  "CustomFieldKind": {
    "enum": [
      "text",
      "longtext",
      "number",
      "currency",
      "percent",
      "duration",
      "date",
      "datetime",
      "daterange",
      "checkbox",
      "link",
      "pullrequest",
      "email",
      "phone",
      "choice",
      "multichoice",
      "risk",
      "rating",
      "card",
      "calculated",
      "person",
      "labels",
      "colour",
      "checklist",
      "image",
      "comments",
      "votes"
    ],
    "type": "string"
  },
  "DashboardCardContent": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "at": {
            "type": "number"
          },
          "state": {
            "$ref": "#/components/schemas/DashboardStatus"
          },
          "style": {
            "$ref": "#/components/schemas/DashboardCardStyle"
          },
          "text": {
            "type": "string"
          },
          "type": {
            "const": "status",
            "type": "string"
          }
        },
        "required": [
          "type",
          "state",
          "text",
          "at"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "items": {
            "items": {
              "$ref": "#/components/schemas/DashboardChecklistItem"
            },
            "type": "array"
          },
          "style": {
            "$ref": "#/components/schemas/DashboardCardStyle"
          },
          "title": {
            "type": "string"
          },
          "type": {
            "const": "checklist",
            "type": "string"
          }
        },
        "required": [
          "type",
          "title",
          "items"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "date": {
            "type": "string"
          },
          "style": {
            "$ref": "#/components/schemas/DashboardCardStyle"
          },
          "title": {
            "type": "string"
          },
          "type": {
            "const": "key-date",
            "type": "string"
          }
        },
        "required": [
          "type",
          "title",
          "date"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "links": {
            "items": {
              "$ref": "#/components/schemas/DashboardLink"
            },
            "type": "array"
          },
          "style": {
            "$ref": "#/components/schemas/DashboardCardStyle"
          },
          "title": {
            "type": "string"
          },
          "type": {
            "const": "links",
            "type": "string"
          }
        },
        "required": [
          "type",
          "title",
          "links"
        ],
        "type": "object"
      },
      {
        "$ref": "#/components/schemas/SheetMetricContent"
      },
      {
        "$ref": "#/components/schemas/FormMetricContent"
      }
    ]
  },
  "DashboardCardStyle": {
    "additionalProperties": false,
    "properties": {
      "borderStyle": {
        "$ref": "#/components/schemas/BorderStyle"
      },
      "borderWidth": {
        "$ref": "#/components/schemas/BorderStroke"
      },
      "fill": {
        "type": "string"
      },
      "preset": {
        "type": "string"
      },
      "shadow": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ElementShadow"
          },
          {
            "const": "none",
            "type": "string"
          }
        ]
      },
      "stroke": {
        "type": "string"
      },
      "text": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "DashboardChecklistItem": {
    "additionalProperties": false,
    "properties": {
      "done": {
        "type": "boolean"
      },
      "id": {
        "type": "string"
      },
      "text": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "text",
      "done"
    ],
    "type": "object"
  },
  "DashboardContent": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "of": {
            "$ref": "#/components/schemas/DashboardTabOf"
          },
          "tabId": {
            "type": "string"
          },
          "type": {
            "const": "tab",
            "type": "string"
          }
        },
        "required": [
          "type",
          "tabId"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "elementId": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "type": {
            "const": "element",
            "type": "string"
          }
        },
        "required": [
          "type",
          "elementId"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "style": {
            "$ref": "#/components/schemas/DashboardCardStyle"
          },
          "text": {
            "type": "string"
          },
          "title": {
            "type": "string"
          },
          "type": {
            "const": "note",
            "type": "string"
          }
        },
        "required": [
          "type",
          "title",
          "text"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "style": {
            "$ref": "#/components/schemas/DashboardCardStyle"
          },
          "text": {
            "type": "string"
          },
          "title": {
            "type": "string"
          },
          "type": {
            "const": "title",
            "type": "string"
          }
        },
        "required": [
          "type",
          "title",
          "text"
        ],
        "type": "object"
      },
      {
        "$ref": "#/components/schemas/DashboardCardContent"
      },
      {
        "$ref": "#/components/schemas/DashboardEmbedContent"
      }
    ]
  },
  "DashboardEmbedContent": {
    "additionalProperties": false,
    "properties": {
      "liveItem": {
        "$ref": "#/components/schemas/LiveItem"
      },
      "liveName": {
        "type": "string"
      },
      "livePoster": {
        "type": "string"
      },
      "liveTab": {
        "$ref": "#/components/schemas/LiveTab"
      },
      "liveTabFixed": {
        "const": true,
        "type": "boolean"
      },
      "type": {
        "const": "embed",
        "type": "string"
      }
    },
    "required": [
      "type"
    ],
    "type": "object"
  },
  "DashboardLayout": {
    "additionalProperties": false,
    "properties": {
      "background": {
        "const": "tint",
        "type": "string"
      },
      "rows": {
        "items": {
          "$ref": "#/components/schemas/DashboardRow"
        },
        "type": "array"
      }
    },
    "required": [
      "rows"
    ],
    "type": "object"
  },
  "DashboardLink": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string"
          },
          "label": {
            "type": "string"
          },
          "tabId": {
            "not": {}
          },
          "url": {
            "type": "string"
          }
        },
        "required": [
          "id",
          "label",
          "url"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string"
          },
          "label": {
            "type": "string"
          },
          "tabId": {
            "type": "string"
          },
          "url": {
            "not": {}
          }
        },
        "required": [
          "id",
          "label",
          "tabId"
        ],
        "type": "object"
      }
    ]
  },
  "DashboardRow": {
    "additionalProperties": false,
    "properties": {
      "fill": {
        "const": true,
        "type": "boolean"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "slots": {
        "items": {
          "$ref": "#/components/schemas/DashboardSlot"
        },
        "type": "array"
      }
    },
    "required": [
      "id",
      "height",
      "slots"
    ],
    "type": "object"
  },
  "DashboardSlot": {
    "additionalProperties": false,
    "properties": {
      "content": {
        "$ref": "#/components/schemas/DashboardContent"
      },
      "id": {
        "type": "string"
      },
      "span": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "span"
    ],
    "type": "object"
  },
  "DashboardStatus": {
    "enum": [
      "on-track",
      "at-risk",
      "off-track"
    ],
    "type": "string"
  },
  "DashboardTabOf": {
    "enum": [
      "board",
      "sheet"
    ],
    "type": "string"
  },
  "DateOp": {
    "enum": [
      "valid",
      "before",
      "onOrBefore",
      "after",
      "onOrAfter",
      "on",
      "between",
      "notBetween"
    ],
    "type": "string"
  },
  "DecisionStatus": {
    "enum": [
      "proposed",
      "accepted",
      "rejected",
      "superseded"
    ],
    "type": "string"
  },
  "DiffView": {
    "additionalProperties": false,
    "properties": {
      "changes": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "changes": {
              "items": {
                "additionalProperties": false,
                "properties": {
                  "after": {},
                  "before": {},
                  "field": {
                    "type": "string"
                  }
                },
                "required": [
                  "field",
                  "before",
                  "after"
                ],
                "type": "object"
              },
              "type": "array"
            },
            "kind": {
              "type": "string"
            },
            "label": {
              "type": [
                "string",
                "null"
              ]
            },
            "op": {
              "enum": [
                "+",
                "-",
                "~"
              ],
              "type": "string"
            },
            "ref": {
              "type": "string"
            }
          },
          "required": [
            "op",
            "ref",
            "kind",
            "label",
            "changes"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "since": {
        "type": "number"
      }
    },
    "required": [
      "header",
      "since",
      "changes",
      "elision"
    ],
    "type": "object"
  },
  "DocTabStep": {
    "additionalProperties": false,
    "properties": {
      "docTemplate": {
        "type": "string"
      },
      "kind": {
        "const": "doc_tab",
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "target": {
        "$ref": "#/components/schemas/CrossAppTarget"
      }
    },
    "required": [
      "kind",
      "target",
      "docTemplate",
      "name"
    ],
    "type": "object"
  },
  "DropdownOption": {
    "additionalProperties": false,
    "properties": {
      "c": {
        "type": "string"
      },
      "v": {
        "type": "string"
      }
    },
    "required": [
      "v"
    ],
    "type": "object"
  },
  "EditWarning": {
    "additionalProperties": false,
    "properties": {
      "code": {
        "$ref": "#/components/schemas/EditWarningCode"
      },
      "message": {
        "type": "string"
      },
      "ref": {
        "type": "string"
      }
    },
    "required": [
      "code",
      "message"
    ],
    "type": "object"
  },
  "EditWarningCode": {
    "const": "no_base",
    "type": "string"
  },
  "EditorMode": {
    "const": "plan",
    "type": "string"
  },
  "Element": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/BoxedElement"
      },
      {
        "$ref": "#/components/schemas/ArrowElement"
      }
    ]
  },
  "ElementAction": {
    "additionalProperties": false,
    "properties": {
      "assignee": {
        "$ref": "#/components/schemas/ElementActionAssignee"
      },
      "assignerId": {
        "type": "string"
      },
      "assignerName": {
        "type": [
          "string",
          "null"
        ]
      },
      "createdAt": {
        "type": "number"
      },
      "description": {
        "type": "string"
      },
      "due": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "status": {
        "$ref": "#/components/schemas/ElementActionStatus"
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "name",
      "description",
      "assignee",
      "teamId",
      "assignerId",
      "assignerName",
      "status",
      "createdAt",
      "updatedAt"
    ],
    "type": "object"
  },
  "ElementActionAssignee": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "memberId": {
        "type": "string"
      },
      "name": {
        "type": [
          "string",
          "null"
        ]
      },
      "userId": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "userId",
      "name"
    ],
    "type": "object"
  },
  "ElementActionStatus": {
    "enum": [
      "open",
      "done",
      "wont-do"
    ],
    "type": "string"
  },
  "ElementId": {
    "type": "string"
  },
  "ElementLink": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "tab",
            "type": "string"
          },
          "tabId": {
            "$ref": "#/components/schemas/TabId"
          }
        },
        "required": [
          "kind",
          "tabId"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "elementId": {
            "$ref": "#/components/schemas/ElementId"
          },
          "kind": {
            "const": "element",
            "type": "string"
          },
          "tabId": {
            "$ref": "#/components/schemas/TabId"
          }
        },
        "required": [
          "kind",
          "tabId",
          "elementId"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "project",
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "projectId": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "projectId",
          "name"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "url",
            "type": "string"
          },
          "url": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "url"
        ],
        "type": "object"
      }
    ]
  },
  "ElementShadow": {
    "additionalProperties": false,
    "properties": {
      "blur": {
        "type": "number"
      },
      "offsetX": {
        "type": "number"
      },
      "offsetY": {
        "type": "number"
      },
      "opacity": {
        "type": "number"
      }
    },
    "required": [
      "offsetX",
      "offsetY",
      "blur",
      "opacity"
    ],
    "type": "object"
  },
  "Elision": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "arguments": {
            "additionalProperties": {
              "type": [
                "string",
                "number",
                "boolean"
              ]
            },
            "type": "object"
          },
          "collapsed": {
            "items": {
              "additionalProperties": false,
              "properties": {
                "elements": {
                  "type": "number"
                },
                "kind": {
                  "type": "string"
                },
                "ref": {
                  "type": "string"
                }
              },
              "required": [
                "ref",
                "kind",
                "elements"
              ],
              "type": "object"
            },
            "type": "array"
          },
          "command": {
            "type": "string"
          },
          "dropped": {
            "items": {
              "enum": [
                "notes",
                "attributes"
              ],
              "type": "string"
            },
            "type": "array"
          },
          "omitted": {
            "items": {
              "additionalProperties": false,
              "properties": {
                "count": {
                  "type": "number"
                },
                "noun": {
                  "type": "string"
                }
              },
              "required": [
                "noun",
                "count"
              ],
              "type": "object"
            },
            "type": "array"
          }
        },
        "required": [
          "dropped",
          "collapsed",
          "omitted",
          "arguments",
          "command"
        ],
        "type": "object"
      },
      {
        "type": "null"
      }
    ]
  },
  "EmbedProvider": {
    "enum": [
      "youtube",
      "vimeo",
      "loom",
      "figma",
      "gdocs",
      "website",
      "live"
    ],
    "type": "string"
  },
  "Endpoint": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "free",
            "type": "string"
          },
          "x": {
            "type": "number"
          },
          "y": {
            "type": "number"
          }
        },
        "required": [
          "kind",
          "x",
          "y"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "anchor": {
            "$ref": "#/components/schemas/Anchor"
          },
          "elementId": {
            "$ref": "#/components/schemas/ElementId"
          },
          "field": {
            "type": "number"
          },
          "kind": {
            "const": "pinned",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "elementId",
          "anchor"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "arrowId": {
            "$ref": "#/components/schemas/ElementId"
          },
          "kind": {
            "const": "on-arrow",
            "type": "string"
          },
          "t": {
            "type": "number"
          }
        },
        "required": [
          "kind",
          "arrowId",
          "t"
        ],
        "type": "object"
      }
    ],
    "description": "An arrow's end: free on the canvas, pinned to a box's anchor (an entity's field row, where one is named), or on another arrow's line."
  },
  "EntityField": {
    "additionalProperties": false,
    "properties": {
      "key": {
        "$ref": "#/components/schemas/EntityKey"
      },
      "name": {
        "type": "string"
      },
      "type": {
        "type": "string"
      }
    },
    "required": [
      "name"
    ],
    "type": "object"
  },
  "EntityKey": {
    "enum": [
      "pk",
      "fk",
      "pk-fk",
      "uk"
    ],
    "type": "string"
  },
  "FieldChange": {
    "additionalProperties": false,
    "properties": {
      "from": {
        "$ref": "#/components/schemas/JsonValue"
      },
      "key": {
        "type": "string"
      },
      "to": {
        "$ref": "#/components/schemas/JsonValue"
      }
    },
    "required": [
      "key"
    ],
    "type": "object"
  },
  "FieldWidgetKey": {
    "type": "string"
  },
  "FilterCondition": {
    "additionalProperties": false,
    "properties": {
      "a": {
        "type": "string"
      },
      "b": {
        "type": "string"
      },
      "op": {
        "$ref": "#/components/schemas/ConditionOp"
      },
      "values": {
        "items": {
          "type": "string"
        },
        "type": "array"
      }
    },
    "type": "object"
  },
  "FindField": {
    "enum": [
      "label",
      "note",
      "edge",
      "cell",
      "field",
      "item",
      "node",
      "code",
      "comment"
    ],
    "type": "string"
  },
  "FindView": {
    "additionalProperties": false,
    "properties": {
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "matches": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "field": {
              "$ref": "#/components/schemas/FindField"
            },
            "kind": {
              "type": "string"
            },
            "label": {
              "type": [
                "string",
                "null"
              ]
            },
            "path": {
              "items": {
                "type": "string"
              },
              "type": "array"
            },
            "ref": {
              "type": "string"
            }
          },
          "required": [
            "ref",
            "kind",
            "label",
            "field",
            "path"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "q": {
        "type": "string"
      }
    },
    "required": [
      "header",
      "q",
      "matches",
      "elision"
    ],
    "type": "object"
  },
  "Finish": {
    "enum": [
      "flexible",
      "professional",
      "sketch",
      "marker"
    ],
    "type": "string"
  },
  "FixedValue": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "value": {
            "anyOf": [
              {
                "type": "string"
              },
              {
                "type": "number"
              },
              {
                "items": {
                  "type": "string"
                },
                "type": "array"
              }
            ]
          }
        },
        "required": [
          "value"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "submitted": {
            "$ref": "#/components/schemas/SubmittedDay"
          }
        },
        "required": [
          "submitted"
        ],
        "type": "object"
      }
    ]
  },
  "FlowCard": {
    "additionalProperties": false,
    "properties": {
      "createdAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "moves": {
        "items": {
          "$ref": "#/components/schemas/FlowStep"
        },
        "type": "array"
      },
      "since": {
        "type": "number"
      },
      "type": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "type",
      "createdAt",
      "since",
      "moves"
    ],
    "type": "object"
  },
  "FlowCountRow": {
    "additionalProperties": false,
    "properties": {
      "cards": {
        "type": "number"
      },
      "day": {
        "type": "number"
      },
      "status": {
        "type": "string"
      },
      "type": {
        "type": "string"
      }
    },
    "required": [
      "day",
      "type",
      "status",
      "cards"
    ],
    "type": "object"
  },
  "FlowResponse": {
    "additionalProperties": false,
    "properties": {
      "cards": {
        "description": "Each card of the types asked for that moved in the range: its type, when it was made, its oldest kept history entry, and its moves over the history the plan keeps (up to 180 days), oldest first, each `[at, from, to]`: statuses only, never who moved it.",
        "items": {
          "$ref": "#/components/schemas/FlowCard"
        },
        "type": "array"
      },
      "counts": {
        "description": "The stored daily counts of the range, and of the last stored day before it, which its first days carry. Only the card types asked for.",
        "items": {
          "$ref": "#/components/schemas/FlowCountRow"
        },
        "type": "array"
      },
      "fromDay": {
        "description": "The range's first day, as a flow day (whole UTC days since 1 January 1970).",
        "type": "number"
      },
      "toDay": {
        "description": "Its last day: today, as a flow day.",
        "type": "number"
      }
    },
    "required": [
      "fromDay",
      "toDay",
      "counts",
      "cards"
    ],
    "type": "object"
  },
  "FlowStep": {
    "items": [
      {
        "title": "at",
        "type": "number"
      },
      {
        "title": "from",
        "type": [
          "string",
          "null"
        ]
      },
      {
        "title": "to",
        "type": [
          "string",
          "null"
        ]
      }
    ],
    "maxItems": 3,
    "minItems": 3,
    "type": "array"
  },
  "FlowchartDirection": {
    "enum": [
      "down",
      "right"
    ],
    "type": "string"
  },
  "Folder": {
    "additionalProperties": false,
    "properties": {
      "createdAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "ownerId": {
        "type": "string"
      },
      "parentId": {
        "type": [
          "string",
          "null"
        ]
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "ownerId",
      "parentId",
      "teamId",
      "name",
      "createdAt",
      "updatedAt"
    ],
    "type": "object"
  },
  "FontSize": {
    "type": "number"
  },
  "FormCanvas": {
    "additionalProperties": false,
    "description": "A canvas style as a form draws it: the pattern in each half's colour, at the tab's size, speed and strength.",
    "properties": {
      "color": {
        "$ref": "#/components/schemas/FormHalves"
      },
      "opacity": {
        "type": "number"
      },
      "pattern": {
        "$ref": "#/components/schemas/BackgroundPattern"
      },
      "scale": {
        "type": "number"
      },
      "speed": {
        "type": "number"
      }
    },
    "required": [
      "pattern",
      "color"
    ],
    "type": "object"
  },
  "FormCover": {
    "$ref": "#/components/schemas/PageCover"
  },
  "FormDefinition": {
    "additionalProperties": false,
    "properties": {
      "closedMessage": {
        "type": "string"
      },
      "closesAt": {
        "type": "number"
      },
      "confirmation": {
        "type": "string"
      },
      "cover": {
        "$ref": "#/components/schemas/FormCover"
      },
      "description": {
        "type": "string"
      },
      "destination": {
        "$ref": "#/components/schemas/FormDestination"
      },
      "heading": {
        "type": "string"
      },
      "limit": {
        "type": "number"
      },
      "sections": {
        "items": {
          "$ref": "#/components/schemas/FormSection"
        },
        "type": "array"
      },
      "sheet": {
        "$ref": "#/components/schemas/FormSheetDestination"
      },
      "starter": {
        "$ref": "#/components/schemas/StarterId"
      },
      "v": {
        "const": 1,
        "type": "number"
      },
      "width": {
        "const": "wide",
        "type": "string"
      }
    },
    "required": [
      "v",
      "heading",
      "sections"
    ],
    "type": "object"
  },
  "FormDestination": {
    "additionalProperties": false,
    "properties": {
      "fixed": {
        "additionalProperties": {
          "$ref": "#/components/schemas/FixedValue"
        },
        "type": "object"
      },
      "status": {
        "type": "string"
      },
      "tabId": {
        "type": "string"
      },
      "typeId": {
        "type": "string"
      },
      "typeRules": {
        "items": {
          "$ref": "#/components/schemas/CardTypeRule"
        },
        "type": "array"
      }
    },
    "required": [
      "typeId",
      "status"
    ],
    "type": "object"
  },
  "FormDraft": {
    "additionalProperties": false,
    "properties": {
      "form": {
        "$ref": "#/components/schemas/FormDefinition"
      },
      "respondsTo": {
        "$ref": "#/components/schemas/FormDraftRespondsTo"
      }
    },
    "required": [
      "form",
      "respondsTo"
    ],
    "type": "object"
  },
  "FormDraftRequest": {
    "additionalProperties": false,
    "properties": {
      "projectId": {
        "type": "string"
      },
      "prompt": {
        "type": "string"
      }
    },
    "required": [
      "prompt"
    ],
    "type": "object"
  },
  "FormDraftRespondsTo": {
    "enum": [
      "board",
      "sheet"
    ],
    "type": "string"
  },
  "FormDraftResponse": {
    "additionalProperties": false,
    "properties": {
      "draft": {
        "$ref": "#/components/schemas/FormDraft"
      }
    },
    "required": [
      "draft"
    ],
    "type": "object"
  },
  "FormHalves": {
    "additionalProperties": false,
    "description": "A colour for each half of the page.",
    "properties": {
      "dark": {
        "type": "string"
      },
      "light": {
        "type": "string"
      }
    },
    "required": [
      "light",
      "dark"
    ],
    "type": "object"
  },
  "FormLink": {
    "additionalProperties": false,
    "properties": {
      "code": {
        "type": "string"
      },
      "createdAt": {
        "type": "number"
      },
      "open": {
        "type": "boolean"
      }
    },
    "required": [
      "code",
      "open",
      "createdAt"
    ],
    "type": "object"
  },
  "FormLinkResponse": {
    "additionalProperties": false,
    "properties": {
      "canPublish": {
        "type": "boolean"
      },
      "link": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/FormLink"
          },
          {
            "type": "null"
          }
        ]
      },
      "month": {
        "additionalProperties": false,
        "properties": {
          "full": {
            "type": "boolean"
          },
          "limit": {
            "type": "number"
          }
        },
        "required": [
          "limit",
          "full"
        ],
        "type": "object"
      },
      "owner": {
        "$ref": "#/components/schemas/TierOwner"
      },
      "responses": {
        "type": "number"
      },
      "suspendedAt": {
        "type": [
          "number",
          "null"
        ]
      },
      "unseen": {
        "type": "number"
      }
    },
    "required": [
      "link",
      "responses",
      "unseen",
      "suspendedAt",
      "canPublish"
    ],
    "type": "object"
  },
  "FormLook": {
    "additionalProperties": false,
    "properties": {
      "accent": {
        "$ref": "#/components/schemas/FormHalves"
      },
      "backdrop": {
        "$ref": "#/components/schemas/FormHalves"
      },
      "canvas": {
        "$ref": "#/components/schemas/FormCanvas"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "font": {
        "type": "string"
      },
      "onAccent": {
        "$ref": "#/components/schemas/FormHalves"
      }
    },
    "required": [
      "backdrop",
      "accent",
      "onAccent",
      "finish"
    ],
    "type": "object"
  },
  "FormMetricContent": {
    "additionalProperties": false,
    "properties": {
      "formTabId": {
        "type": "string"
      },
      "metric": {
        "$ref": "#/components/schemas/FormMetricKind"
      },
      "name": {
        "type": "string"
      },
      "type": {
        "const": "form-metric",
        "type": "string"
      }
    },
    "required": [
      "type",
      "metric",
      "formTabId"
    ],
    "type": "object"
  },
  "FormMetricKind": {
    "enum": [
      "responses",
      "new",
      "status",
      "limit",
      "closes",
      "link"
    ],
    "type": "string"
  },
  "FormQuestion": {
    "additionalProperties": false,
    "properties": {
      "block": {
        "$ref": "#/components/schemas/ContentBlock"
      },
      "checkLabel": {
        "type": "string"
      },
      "dropdown": {
        "const": true,
        "type": "boolean"
      },
      "fallback": {
        "anyOf": [
          {
            "type": "string"
          },
          {
            "type": "number"
          },
          {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        ]
      },
      "goesTo": {
        "$ref": "#/components/schemas/AnswerTarget"
      },
      "help": {
        "type": "string"
      },
      "highLabel": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "imageId": {
        "type": "string"
      },
      "linkLabel": {
        "type": "string"
      },
      "lowLabel": {
        "type": "string"
      },
      "max": {
        "type": "number"
      },
      "min": {
        "type": "number"
      },
      "options": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "other": {
        "const": true,
        "type": "boolean"
      },
      "placeholder": {
        "type": "string"
      },
      "prompt": {
        "type": "string"
      },
      "required": {
        "const": true,
        "type": "boolean"
      },
      "scale": {
        "type": "number"
      },
      "style": {
        "enum": [
          "stars",
          "numbers"
        ],
        "type": "string"
      },
      "tone": {
        "$ref": "#/components/schemas/CalloutTone"
      },
      "type": {
        "$ref": "#/components/schemas/QuestionType"
      },
      "url": {
        "type": "string"
      },
      "whole": {
        "const": true,
        "type": "boolean"
      },
      "withTime": {
        "const": true,
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "type",
      "prompt"
    ],
    "type": "object"
  },
  "FormReportBody": {
    "additionalProperties": false,
    "properties": {
      "note": {
        "type": "string"
      },
      "reason": {
        "$ref": "#/components/schemas/FormReportReason"
      }
    },
    "required": [
      "reason"
    ],
    "type": "object"
  },
  "FormReportReason": {
    "enum": [
      "spam",
      "phishing",
      "offensive",
      "other"
    ],
    "type": "string"
  },
  "FormResponseAccepted": {
    "additionalProperties": false,
    "properties": {
      "number": {
        "type": "number"
      }
    },
    "required": [
      "number"
    ],
    "type": "object"
  },
  "FormResponseBody": {
    "additionalProperties": false,
    "properties": {
      "answers": {
        "additionalProperties": {},
        "type": "object"
      },
      "other": {
        "additionalProperties": {},
        "type": "object"
      },
      "website": {
        "type": "string"
      }
    },
    "required": [
      "answers"
    ],
    "type": "object"
  },
  "FormSection": {
    "additionalProperties": false,
    "properties": {
      "description": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "questions": {
        "items": {
          "$ref": "#/components/schemas/FormQuestion"
        },
        "type": "array"
      },
      "showIf": {
        "$ref": "#/components/schemas/SectionRule"
      },
      "title": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "title",
      "questions"
    ],
    "type": "object"
  },
  "FormSheetDestination": {
    "additionalProperties": false,
    "properties": {
      "columns": {
        "additionalProperties": {
          "type": "string"
        },
        "type": "object"
      },
      "fixed": {
        "items": {
          "$ref": "#/components/schemas/SheetFixedColumn"
        },
        "type": "array"
      },
      "sheetId": {
        "type": "string"
      },
      "tabId": {
        "type": "string"
      }
    },
    "required": [
      "tabId",
      "sheetId"
    ],
    "type": "object"
  },
  "FormatPatch": {
    "additionalProperties": false,
    "properties": {
      "b": {},
      "bb": {},
      "bg": {},
      "bl": {},
      "br": {},
      "bt": {},
      "cur": {},
      "dp": {},
      "fc": {},
      "ff": {},
      "fs": {},
      "ha": {},
      "i": {},
      "nc": {},
      "nf": {},
      "st": {},
      "u": {},
      "va": {},
      "wr": {}
    },
    "type": "object"
  },
  "FormatRule": {
    "additionalProperties": false,
    "properties": {
      "a": {
        "type": "string"
      },
      "b": {
        "type": "string"
      },
      "c1": {
        "type": "string"
      },
      "c2": {
        "type": "string"
      },
      "fx": {
        "$ref": "#/components/schemas/StoredFormula"
      },
      "id": {
        "type": "string"
      },
      "is": {
        "enum": [
          "when",
          "scale"
        ],
        "type": "string"
      },
      "max": {
        "$ref": "#/components/schemas/ScalePoint"
      },
      "mid": {
        "$ref": "#/components/schemas/ScalePoint"
      },
      "min": {
        "$ref": "#/components/schemas/ScalePoint"
      },
      "op": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ConditionOp"
          },
          {
            "const": "formula",
            "type": "string"
          }
        ]
      },
      "r1": {
        "type": "string"
      },
      "r2": {
        "type": "string"
      },
      "style": {
        "$ref": "#/components/schemas/FormatStyle"
      }
    },
    "required": [
      "c1",
      "c2",
      "id",
      "is",
      "r1",
      "r2"
    ],
    "type": "object"
  },
  "FormatStyle": {
    "additionalProperties": false,
    "properties": {
      "b": {
        "const": true,
        "type": "boolean"
      },
      "bg": {
        "type": "string"
      },
      "fc": {
        "type": "string"
      },
      "i": {
        "const": true,
        "type": "boolean"
      },
      "st": {
        "const": true,
        "type": "boolean"
      },
      "u": {
        "const": true,
        "type": "boolean"
      }
    },
    "type": "object"
  },
  "FormulaResult": {
    "enum": [
      "number",
      "currency",
      "percent",
      "duration",
      "text",
      "date",
      "checkbox"
    ],
    "type": "string"
  },
  "FreehandElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "borderRadius": {
        "$ref": "#/components/schemas/BorderRadius"
      },
      "closed": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "fillColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "packedPoints": {
        "description": "The stroke's points, normalised into its box, and a pen's pressure at each when it reported one, packed into one block: base64 of a version byte, a flags byte and a little-endian record per point (x u16, y u16, optional pressure u8). See docs/specs/006-project/stroke-points.md.",
        "format": "byte",
        "type": "string"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "pen": {
        "const": "highlighter",
        "type": "string"
      },
      "penColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "penWidth": {
        "type": "number"
      },
      "rotation": {
        "type": "number"
      },
      "straightEdges": {
        "type": "boolean"
      },
      "streamline": {
        "type": "number"
      },
      "strokeColor": {
        "type": "string"
      },
      "strokeStyle": {
        "$ref": "#/components/schemas/BorderStyle"
      },
      "strokeWidth": {
        "$ref": "#/components/schemas/BorderStroke"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "themeLockFill": {
        "type": "boolean"
      },
      "type": {
        "const": "freehand",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height",
      "packedPoints",
      "closed"
    ],
    "type": "object"
  },
  "FreehandRunJson": {
    "additionalProperties": false,
    "properties": {
      "closed": {
        "type": "number"
      },
      "refs": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "run": {
        "const": "freehand",
        "type": "string"
      }
    },
    "required": [
      "run",
      "refs",
      "closed"
    ],
    "type": "object"
  },
  "GithubConnectStartResponse": {
    "additionalProperties": false,
    "description": "POST /api/projects/:id/github/connect: the App's install page on GitHub, carrying a one-time state.",
    "properties": {
      "url": {
        "type": "string"
      }
    },
    "required": [
      "url"
    ],
    "type": "object"
  },
  "GithubConnectedBy": {
    "additionalProperties": false,
    "description": "Who connected the plan, as a card's history names a person.",
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name"
    ],
    "type": "object"
  },
  "GithubConnectionResponse": {
    "additionalProperties": false,
    "description": "GET /api/projects/:id/github: the plan's connection, or null for none.",
    "properties": {
      "connection": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/GithubConnectionView"
          },
          {
            "type": "null"
          }
        ]
      }
    },
    "required": [
      "connection"
    ],
    "type": "object"
  },
  "GithubConnectionView": {
    "additionalProperties": false,
    "properties": {
      "account": {
        "type": "string"
      },
      "connectedAt": {
        "type": "number"
      },
      "connectedBy": {
        "$ref": "#/components/schemas/GithubConnectedBy"
      },
      "installationId": {
        "type": "number"
      },
      "repositories": {
        "items": {
          "$ref": "#/components/schemas/GithubRepositoryView"
        },
        "type": "array"
      }
    },
    "required": [
      "installationId",
      "account",
      "connectedBy",
      "connectedAt",
      "repositories"
    ],
    "type": "object"
  },
  "GithubRepositoriesRequest": {
    "additionalProperties": false,
    "description": "PUT /api/projects/:id/github/repositories: the repositories to connect, by id, from the ones listed.",
    "properties": {
      "ids": {
        "items": {
          "type": "number"
        },
        "type": "array"
      }
    },
    "required": [
      "ids"
    ],
    "type": "object"
  },
  "GithubRepositoryView": {
    "additionalProperties": false,
    "description": "One repository the connection lists. `chosen`: connected to the plan, so its pull requests reach it.",
    "properties": {
      "chosen": {
        "type": "boolean"
      },
      "fullName": {
        "type": "string"
      },
      "id": {
        "type": "number"
      },
      "private": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "fullName",
      "private",
      "chosen"
    ],
    "type": "object"
  },
  "HeroCaption": {
    "additionalProperties": false,
    "properties": {
      "subtitle": {
        "type": "string"
      },
      "title": {
        "type": "string"
      }
    },
    "required": [
      "title",
      "subtitle"
    ],
    "type": "object"
  },
  "HomeAction": {
    "additionalProperties": false,
    "description": "One thing somebody did.",
    "properties": {
      "detail": {
        "description": "The comment's words, the action's name, or the team's name; null for an edit.",
        "type": [
          "string",
          "null"
        ]
      },
      "id": {
        "description": "The event's id.",
        "type": "string"
      },
      "occurredAt": {
        "type": "number"
      },
      "personId": {
        "type": "string"
      },
      "verb": {
        "$ref": "#/components/schemas/HomeVerb"
      }
    },
    "required": [
      "id",
      "verb",
      "personId",
      "occurredAt",
      "detail"
    ],
    "type": "object"
  },
  "HomeGroup": {
    "additionalProperties": false,
    "description": "One plan's actions on one of the reader's days.",
    "properties": {
      "actions": {
        "description": "Every action, newest first.",
        "items": {
          "$ref": "#/components/schemas/HomeAction"
        },
        "type": "array"
      },
      "day": {
        "description": "YYYY-MM-DD in the reader's time zone.",
        "type": "string"
      },
      "empty": {
        "description": "Nothing drawn: ask for no thumbnail.",
        "type": "boolean"
      },
      "folderId": {
        "description": "Null for `shared`, and for a plan at its space's root.",
        "type": [
          "string",
          "null"
        ]
      },
      "folderName": {
        "type": [
          "string",
          "null"
        ]
      },
      "id": {
        "description": "`<projectId>:<day>`.",
        "type": "string"
      },
      "latestAt": {
        "type": "number"
      },
      "name": {
        "description": "The plan's current name.",
        "type": "string"
      },
      "ownerName": {
        "type": [
          "string",
          "null"
        ]
      },
      "people": {
        "description": "Distinct people, newest action first.",
        "items": {
          "$ref": "#/components/schemas/HomePerson"
        },
        "type": "array"
      },
      "projectId": {
        "type": "string"
      },
      "savedAt": {
        "description": "The thumbnail's version.",
        "type": "number"
      },
      "shareCode": {
        "description": "The live share code that opens it; set for `shared` only.",
        "type": [
          "string",
          "null"
        ]
      },
      "summary": {
        "description": "More than one person acted: one entry with a summary sentence.",
        "type": "boolean"
      },
      "tabId": {
        "description": "The one tab a tab-scoped share opens; null = every tab.",
        "type": [
          "string",
          "null"
        ]
      },
      "teamId": {
        "description": "Null for `shared`: the owner's filing is theirs.",
        "type": [
          "string",
          "null"
        ]
      },
      "teamName": {
        "type": [
          "string",
          "null"
        ]
      },
      "total": {
        "type": "number"
      },
      "verbs": {
        "description": "Distinct verbs with their counts, in `HOME_VERBS` order.",
        "items": {
          "$ref": "#/components/schemas/HomeVerbCount"
        },
        "type": "array"
      },
      "via": {
        "description": "How the person reaches it: their own, a joined team's, or shared with them by a link.",
        "enum": [
          "own",
          "team",
          "shared"
        ],
        "type": "string"
      }
    },
    "required": [
      "actions",
      "day",
      "empty",
      "folderId",
      "folderName",
      "id",
      "latestAt",
      "name",
      "ownerName",
      "people",
      "projectId",
      "savedAt",
      "shareCode",
      "summary",
      "tabId",
      "teamId",
      "teamName",
      "total",
      "verbs",
      "via"
    ],
    "type": "object"
  },
  "HomeJumpBackInItem": {
    "additionalProperties": false,
    "description": "One plan of Jump back in, with the two measures Within reach places it by.",
    "properties": {
      "empty": {
        "description": "Nothing drawn: ask for no thumbnail.",
        "type": "boolean"
      },
      "folderId": {
        "description": "Null for `shared`, and for a plan at its space's root.",
        "type": [
          "string",
          "null"
        ]
      },
      "folderName": {
        "type": [
          "string",
          "null"
        ]
      },
      "lastUsedAt": {
        "description": "The later of the person's last open and last real edit: recent.",
        "type": "number"
      },
      "name": {
        "description": "The plan's current name.",
        "type": "string"
      },
      "ownerName": {
        "type": [
          "string",
          "null"
        ]
      },
      "projectId": {
        "type": "string"
      },
      "savedAt": {
        "description": "The thumbnail's version.",
        "type": "number"
      },
      "shareCode": {
        "description": "The live share code that opens it; set for `shared` only.",
        "type": [
          "string",
          "null"
        ]
      },
      "tabId": {
        "description": "The one tab a tab-scoped share opens; null = every tab.",
        "type": [
          "string",
          "null"
        ]
      },
      "teamId": {
        "description": "Null for `shared`: the owner's filing is theirs.",
        "type": [
          "string",
          "null"
        ]
      },
      "teamName": {
        "type": [
          "string",
          "null"
        ]
      },
      "useDays": {
        "description": "UTC days in the use window on which the person opened or edited it: most used.",
        "type": "number"
      },
      "via": {
        "description": "How the person reaches it: their own, a joined team's, or shared with them by a link.",
        "enum": [
          "own",
          "team",
          "shared"
        ],
        "type": "string"
      }
    },
    "required": [
      "empty",
      "folderId",
      "folderName",
      "lastUsedAt",
      "name",
      "ownerName",
      "projectId",
      "savedAt",
      "shareCode",
      "tabId",
      "teamId",
      "teamName",
      "useDays",
      "via"
    ],
    "type": "object"
  },
  "HomePerson": {
    "additionalProperties": false,
    "description": "Somebody who acted.",
    "properties": {
      "color": {
        "type": [
          "string",
          "null"
        ]
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "id",
      "name",
      "color"
    ],
    "type": "object"
  },
  "HomeResponse": {
    "additionalProperties": false,
    "description": "`GET /api/home`.",
    "properties": {
      "jumpBackIn": {
        "description": "The server's Within reach set: the most used, then the recent; at most twice the per-row N.",
        "items": {
          "$ref": "#/components/schemas/HomeJumpBackInItem"
        },
        "type": "array"
      },
      "lastSeenAt": {
        "description": "Home's unread mark as it stood before this read (the read moves it, once per visit); null when the person had never looked. What happened after it is new to them.",
        "type": [
          "number",
          "null"
        ]
      },
      "whatHappened": {
        "items": {
          "$ref": "#/components/schemas/HomeGroup"
        },
        "type": "array"
      }
    },
    "required": [
      "jumpBackIn",
      "whatHappened",
      "lastSeenAt"
    ],
    "type": "object"
  },
  "HomeVerb": {
    "enum": [
      "commented",
      "replied",
      "resolved",
      "edited",
      "assigned_you",
      "assigned",
      "completed",
      "shared"
    ],
    "type": "string"
  },
  "HomeVerbCount": {
    "additionalProperties": false,
    "properties": {
      "count": {
        "type": "number"
      },
      "verb": {
        "$ref": "#/components/schemas/HomeVerb"
      }
    },
    "required": [
      "verb",
      "count"
    ],
    "type": "object"
  },
  "HuedPenColourName": {
    "description": "The eight hued stock colours, each tuned per board.",
    "enum": [
      "blue",
      "red",
      "orange",
      "yellow",
      "green",
      "teal",
      "violet",
      "pink"
    ],
    "type": "string"
  },
  "IconAnimation": {
    "enum": [
      "spin",
      "beat",
      "pulse",
      "glow",
      "ping",
      "breathe",
      "shimmer",
      "bounce",
      "wiggle",
      "flash",
      "tada",
      "flip",
      "jump",
      "swing",
      "float"
    ],
    "type": "string"
  },
  "IconPosition": {
    "enum": [
      "left",
      "right",
      "above",
      "below"
    ],
    "type": "string"
  },
  "IconSize": {
    "enum": [
      "sm",
      "md",
      "lg",
      "xl"
    ],
    "type": "string"
  },
  "IconWeight": {
    "enum": [
      "thin",
      "regular",
      "bold"
    ],
    "type": "string"
  },
  "IdRange": {
    "additionalProperties": false,
    "properties": {
      "c1": {
        "type": "string"
      },
      "c2": {
        "type": "string"
      },
      "r1": {
        "type": "string"
      },
      "r2": {
        "type": "string"
      }
    },
    "required": [
      "r1",
      "c1",
      "r2",
      "c2"
    ],
    "type": "object"
  },
  "ImageElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "alt": {
        "type": "string"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "borderRadius": {
        "$ref": "#/components/schemas/BorderRadius"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "fillColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "heroCaption": {
        "$ref": "#/components/schemas/HeroCaption"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "imageId": {
        "type": [
          "string",
          "null"
        ]
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "naturalHeight": {
        "type": "number"
      },
      "naturalWidth": {
        "type": "number"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "objectFit": {
        "enum": [
          "cover",
          "contain"
        ],
        "type": "string"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "rotation": {
        "type": "number"
      },
      "shadow": {
        "$ref": "#/components/schemas/ElementShadow"
      },
      "strokeColor": {
        "type": "string"
      },
      "strokeStyle": {
        "$ref": "#/components/schemas/BorderStyle"
      },
      "strokeWidth": {
        "$ref": "#/components/schemas/BorderStroke"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "image",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height",
      "imageId"
    ],
    "type": "object"
  },
  "InboxNoticeStep": {
    "additionalProperties": false,
    "properties": {
      "kind": {
        "const": "inbox_notice",
        "type": "string"
      },
      "text": {
        "type": "string"
      },
      "to": {
        "items": {
          "$ref": "#/components/schemas/NoticeRecipient"
        },
        "type": "array"
      }
    },
    "required": [
      "kind",
      "to",
      "text"
    ],
    "type": "object"
  },
  "Item": {
    "additionalProperties": false,
    "properties": {
      "createdAt": {
        "type": "number"
      },
      "createdBy": {
        "$ref": "#/components/schemas/ItemPerson"
      },
      "fields": {
        "$ref": "#/components/schemas/ItemFields"
      },
      "id": {
        "type": "string"
      },
      "key": {
        "type": "number"
      },
      "openComments": {
        "type": "number"
      },
      "rank": {
        "type": "string"
      },
      "rev": {
        "type": "number"
      },
      "type": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      },
      "updatedBy": {
        "$ref": "#/components/schemas/ItemPerson"
      }
    },
    "required": [
      "id",
      "type",
      "key",
      "rank",
      "fields",
      "rev",
      "createdAt",
      "updatedAt",
      "createdBy",
      "updatedBy"
    ],
    "type": "object"
  },
  "ItemAssistant": {
    "additionalProperties": false,
    "properties": {
      "assistant": {
        "additionalProperties": false,
        "properties": {
          "client": {
            "type": "string"
          },
          "person": {
            "$ref": "#/components/schemas/ItemPerson"
          }
        },
        "required": [
          "client",
          "person"
        ],
        "type": "object"
      },
      "color": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "via": {
        "const": "github",
        "type": "string"
      }
    },
    "required": [
      "assistant",
      "color",
      "id",
      "name"
    ],
    "type": "object"
  },
  "ItemAssistantsResponse": {
    "additionalProperties": false,
    "properties": {
      "assistants": {
        "items": {
          "$ref": "#/components/schemas/ItemAssistant"
        },
        "type": "array"
      }
    },
    "required": [
      "assistants"
    ],
    "type": "object"
  },
  "ItemCreate": {
    "additionalProperties": false,
    "properties": {
      "comments": {
        "$ref": "#/components/schemas/ItemFieldValue"
      },
      "fields": {
        "$ref": "#/components/schemas/ItemFields"
      },
      "id": {
        "type": "string"
      },
      "key": {
        "type": "number"
      },
      "place": {
        "$ref": "#/components/schemas/ItemPlace"
      },
      "threads": {
        "items": {},
        "type": "array"
      },
      "type": {
        "type": "string"
      },
      "votes": {
        "additionalProperties": {
          "type": "number"
        },
        "type": "object"
      }
    },
    "required": [
      "type",
      "fields"
    ],
    "type": "object"
  },
  "ItemFieldId": {
    "enum": [
      "title",
      "description",
      "status",
      "assignee",
      "priority",
      "color",
      "labels",
      "estimate",
      "start",
      "due",
      "checklist",
      "attachments",
      "votes",
      "comments",
      "archived",
      "flagged",
      "example"
    ],
    "type": "string"
  },
  "ItemFieldValue": {
    "anyOf": [
      {
        "type": "string"
      },
      {
        "type": "number"
      },
      {
        "type": "boolean"
      },
      {
        "type": "null"
      },
      {
        "items": {
          "$ref": "#/components/schemas/ItemFieldValue"
        },
        "type": "array"
      },
      {
        "additionalProperties": {
          "$ref": "#/components/schemas/ItemFieldValue"
        },
        "type": "object"
      }
    ]
  },
  "ItemFields": {
    "additionalProperties": {
      "$ref": "#/components/schemas/ItemFieldValue"
    },
    "type": "object"
  },
  "ItemHistoryChange": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "created",
            "type": "string"
          },
          "status": {
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "from": {
            "type": [
              "string",
              "null"
            ]
          },
          "kind": {
            "const": "moved",
            "type": "string"
          },
          "to": {
            "type": [
              "string",
              "null"
            ]
          }
        },
        "required": [
          "kind",
          "from",
          "to"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "trashed",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "untrashed",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "archived",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "unarchived",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "flagged",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "unflagged",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "from": {
            "type": "string"
          },
          "kind": {
            "const": "type",
            "type": "string"
          },
          "to": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "from",
          "to"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "field": {
            "type": "string"
          },
          "kind": {
            "const": "set",
            "type": "string"
          },
          "value": {
            "$ref": "#/components/schemas/ItemHistoryValue"
          }
        },
        "required": [
          "kind",
          "field"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "field": {
            "type": "string"
          },
          "kind": {
            "const": "cleared",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "field"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "duplicateOf": {
            "type": "string"
          },
          "kind": {
            "const": "session",
            "type": "string"
          },
          "outcome": {
            "$ref": "#/components/schemas/SessionOutcome"
          },
          "reason": {
            "type": "string"
          },
          "session": {
            "$ref": "#/components/schemas/SessionKindId"
          },
          "undone": {
            "const": true,
            "type": "boolean"
          }
        },
        "required": [
          "kind",
          "session",
          "outcome"
        ],
        "type": "object"
      }
    ]
  },
  "ItemHistoryEntry": {
    "additionalProperties": false,
    "properties": {
      "at": {
        "type": "number"
      },
      "by": {
        "additionalProperties": false,
        "properties": {
          "color": {
            "type": "string"
          },
          "name": {
            "type": "string"
          }
        },
        "required": [
          "name",
          "color"
        ],
        "type": "object"
      },
      "changes": {
        "items": {
          "$ref": "#/components/schemas/ItemHistoryChange"
        },
        "type": "array"
      },
      "mine": {
        "const": true,
        "type": "boolean"
      },
      "tag": {
        "$ref": "#/components/schemas/ItemHistoryTag"
      }
    },
    "required": [
      "at",
      "by",
      "changes"
    ],
    "type": "object"
  },
  "ItemHistoryResponse": {
    "additionalProperties": false,
    "properties": {
      "entries": {
        "items": {
          "$ref": "#/components/schemas/ItemHistoryEntry"
        },
        "type": "array"
      }
    },
    "required": [
      "entries"
    ],
    "type": "object"
  },
  "ItemHistoryTag": {
    "enum": [
      "ai",
      "undo",
      "form",
      "repeat",
      "automation",
      "automation_ai",
      "github",
      "automation_github",
      "email",
      "session"
    ],
    "type": "string"
  },
  "ItemHistoryValue": {
    "anyOf": [
      {
        "type": "string"
      },
      {
        "type": "number"
      },
      {
        "type": "boolean"
      },
      {
        "items": {
          "type": [
            "string",
            "number",
            "boolean"
          ]
        },
        "type": "array"
      }
    ]
  },
  "ItemMoveRequest": {
    "additionalProperties": false,
    "properties": {
      "after": {
        "type": [
          "string",
          "null"
        ]
      },
      "before": {
        "type": [
          "string",
          "null"
        ]
      },
      "clear": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "set": {
        "$ref": "#/components/schemas/ItemFields"
      },
      "status": {
        "type": "string"
      },
      "type": {
        "type": "string"
      },
      "undo": {
        "const": true,
        "description": "Marks an undo or redo of an earlier change: lets it restore a status the card's type leaves out.",
        "type": "boolean"
      }
    },
    "type": "object"
  },
  "ItemPatchRequest": {
    "additionalProperties": false,
    "properties": {
      "clear": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "set": {
        "$ref": "#/components/schemas/ItemFields"
      },
      "type": {
        "type": "string"
      },
      "undo": {
        "const": true,
        "description": "Marks an undo or redo of an earlier change: lets it restore a status the card's type leaves out.",
        "type": "boolean"
      }
    },
    "type": "object"
  },
  "ItemPerson": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "via": {
        "const": "github",
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "color"
    ],
    "type": "object"
  },
  "ItemPlace": {
    "additionalProperties": false,
    "properties": {
      "after": {
        "type": [
          "string",
          "null"
        ]
      },
      "before": {
        "type": [
          "string",
          "null"
        ]
      },
      "status": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "ItemResponse": {
    "additionalProperties": false,
    "properties": {
      "item": {
        "$ref": "#/components/schemas/Item"
      },
      "rev": {
        "type": "number"
      }
    },
    "required": [
      "item",
      "rev"
    ],
    "type": "object"
  },
  "ItemRevertSnapshot": {
    "additionalProperties": false,
    "properties": {
      "kind": {
        "const": "revert_snapshot",
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "snapshot": {
        "type": "string"
      }
    },
    "required": [
      "kind",
      "snapshot"
    ],
    "type": "object"
  },
  "ItemSessionRequest": {
    "additionalProperties": false,
    "properties": {
      "duplicateOf": {
        "description": "The id of the card a closed card duplicates, a card of this plan other than itself; only with `closed`.",
        "type": "string"
      },
      "outcome": {
        "description": "What the session decided, one its kind offers: `refined`, `skipped` or `flagged` (Refinement); `committed` or `skipped` (Sprint Planning); `accepted`, `closed`, `skipped` or `flagged` (Bug Triage); `reviewed` or `skipped` (Sprint Review); `discussed` or `flagged` (Stand-up).",
        "enum": [
          "refined",
          "skipped",
          "flagged",
          "committed",
          "accepted",
          "closed",
          "reviewed",
          "discussed"
        ],
        "type": "string"
      },
      "reason": {
        "description": "A reason, at most 200 characters: a Close's (with `closed`), or a Stand-up's Blocked reason (with its `flagged`).",
        "type": "string"
      },
      "session": {
        "description": "The session kind: `refinement`, `planning` (Sprint Planning), `triage` (Bug Triage), `review` (Sprint Review) or `standup` (Stand-up).",
        "enum": [
          "refinement",
          "planning",
          "triage",
          "review",
          "standup"
        ],
        "type": "string"
      },
      "undone": {
        "const": true,
        "description": "The outcome was taken back (Undo Outcome, Undo Last).",
        "type": "boolean"
      }
    },
    "required": [
      "session",
      "outcome"
    ],
    "type": "object"
  },
  "ItemSnapshotStep": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/ItemTakeSnapshot"
      },
      {
        "$ref": "#/components/schemas/ItemRevertSnapshot"
      }
    ]
  },
  "ItemTakeSnapshot": {
    "additionalProperties": false,
    "properties": {
      "kind": {
        "const": "take_snapshot",
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "kind",
      "name"
    ],
    "type": "object"
  },
  "ItemTimeRequest": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "field": {
            "type": "string"
          },
          "op": {
            "const": "start",
            "type": "string"
          },
          "timer": {
            "type": "string"
          }
        },
        "required": [
          "field",
          "op",
          "timer"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "entry": {
            "type": "string"
          },
          "field": {
            "type": "string"
          },
          "op": {
            "const": "stop",
            "type": "string"
          },
          "timer": {
            "type": "string"
          }
        },
        "required": [
          "entry",
          "field",
          "op",
          "timer"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "entry": {
            "type": "string"
          },
          "field": {
            "type": "string"
          },
          "minutes": {
            "type": "number"
          },
          "op": {
            "const": "add",
            "type": "string"
          }
        },
        "required": [
          "entry",
          "field",
          "minutes",
          "op"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "entry": {
            "type": "string"
          },
          "field": {
            "type": "string"
          },
          "op": {
            "const": "remove",
            "type": "string"
          }
        },
        "required": [
          "entry",
          "field",
          "op"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "entry": {
            "additionalProperties": false,
            "properties": {
              "at": {
                "type": "number"
              },
              "by": {
                "type": "string"
              },
              "id": {
                "type": "string"
              },
              "minutes": {
                "type": "number"
              }
            },
            "required": [
              "id",
              "by",
              "minutes",
              "at"
            ],
            "type": "object"
          },
          "field": {
            "type": "string"
          },
          "op": {
            "const": "put",
            "type": "string"
          },
          "person": {
            "additionalProperties": false,
            "properties": {
              "color": {
                "type": "string"
              },
              "id": {
                "type": "string"
              },
              "name": {
                "type": "string"
              }
            },
            "required": [
              "id",
              "name",
              "color"
            ],
            "type": "object"
          }
        },
        "required": [
          "entry",
          "field",
          "op",
          "person"
        ],
        "type": "object"
      }
    ]
  },
  "ItemTypeCatalogue": {
    "additionalProperties": false,
    "properties": {
      "types": {
        "items": {
          "$ref": "#/components/schemas/ItemTypeDef"
        },
        "type": "array"
      },
      "version": {
        "type": "number"
      }
    },
    "required": [
      "version",
      "types"
    ],
    "type": "object"
  },
  "ItemTypeDef": {
    "additionalProperties": false,
    "properties": {
      "assigneeNotifies": {
        "type": "boolean"
      },
      "color": {
        "type": "string"
      },
      "colourField": {
        "type": "string"
      },
      "custom": {
        "items": {
          "$ref": "#/components/schemas/CustomFieldDef"
        },
        "type": "array"
      },
      "defaultStatus": {
        "type": "string"
      },
      "detailsGlyph": {
        "$ref": "#/components/schemas/PlanGlyphId"
      },
      "detailsLabel": {
        "type": "string"
      },
      "display": {
        "additionalProperties": false,
        "properties": {
          "detailed": {
            "additionalProperties": false,
            "properties": {
              "body": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              },
              "foot": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              },
              "footEnd": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              },
              "head": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              },
              "headEnd": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              },
              "lead": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              },
              "trail": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              }
            },
            "type": "object"
          },
          "minimal": {
            "additionalProperties": false,
            "properties": {
              "body": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              },
              "foot": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              },
              "footEnd": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              },
              "head": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              },
              "headEnd": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              },
              "lead": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              },
              "trail": {
                "items": {
                  "$ref": "#/components/schemas/CardField"
                },
                "type": "array"
              }
            },
            "type": "object"
          }
        },
        "type": "object"
      },
      "excludedStatuses": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "fieldLabels": {
        "additionalProperties": false,
        "properties": {
          "archived": {
            "type": "string"
          },
          "assignee": {
            "type": "string"
          },
          "attachments": {
            "type": "string"
          },
          "checklist": {
            "type": "string"
          },
          "color": {
            "type": "string"
          },
          "comments": {
            "type": "string"
          },
          "description": {
            "type": "string"
          },
          "due": {
            "type": "string"
          },
          "estimate": {
            "type": "string"
          },
          "example": {
            "type": "string"
          },
          "flagged": {
            "type": "string"
          },
          "labels": {
            "type": "string"
          },
          "priority": {
            "type": "string"
          },
          "start": {
            "type": "string"
          },
          "status": {
            "type": "string"
          },
          "title": {
            "type": "string"
          },
          "votes": {
            "type": "string"
          }
        },
        "type": "object"
      },
      "fields": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "glyph": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/PlanGlyphId"
          },
          {
            "const": "item",
            "type": "string"
          }
        ]
      },
      "id": {
        "type": "string"
      },
      "inherits": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "newTitle": {
        "type": "string"
      },
      "ownFields": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "prefix": {
        "type": "string"
      },
      "statuses": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "tabs": {
        "items": {
          "$ref": "#/components/schemas/ItemTypeTab"
        },
        "type": "array"
      },
      "templates": {
        "items": {
          "$ref": "#/components/schemas/CardTemplate"
        },
        "type": "array"
      }
    },
    "required": [
      "id",
      "label",
      "newTitle",
      "glyph",
      "color",
      "fields"
    ],
    "type": "object"
  },
  "ItemTypeTab": {
    "additionalProperties": false,
    "properties": {
      "fields": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "glyph": {
        "$ref": "#/components/schemas/PlanGlyphId"
      },
      "id": {
        "type": "string"
      },
      "label": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "label",
      "fields"
    ],
    "type": "object"
  },
  "ItemTypesRequest": {
    "additionalProperties": false,
    "properties": {
      "expectedRev": {
        "type": "number"
      },
      "itemTypes": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ItemTypeCatalogue"
          },
          {
            "type": "null"
          }
        ]
      }
    },
    "required": [
      "itemTypes"
    ],
    "type": "object"
  },
  "ItemTypesResponse": {
    "additionalProperties": false,
    "properties": {
      "itemTypes": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ItemTypeCatalogue"
          },
          {
            "type": "null"
          }
        ]
      },
      "itemTypesRev": {
        "type": "number"
      }
    },
    "required": [
      "itemTypes",
      "itemTypesRev"
    ],
    "type": "object"
  },
  "ItemsBulkRequest": {
    "additionalProperties": false,
    "properties": {
      "items": {
        "items": {
          "$ref": "#/components/schemas/ItemCreate"
        },
        "type": "array"
      }
    },
    "required": [
      "items"
    ],
    "type": "object"
  },
  "ItemsImportPeople": {
    "additionalProperties": false,
    "properties": {
      "people": {
        "items": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/ItemPerson"
            },
            {
              "type": "null"
            }
          ]
        },
        "type": "array"
      }
    },
    "required": [
      "people"
    ],
    "type": "object"
  },
  "ItemsImportPeopleRequest": {
    "additionalProperties": false,
    "properties": {
      "emails": {
        "description": "1 to 1,000 emails, each at most 320 characters.",
        "items": {
          "type": "string"
        },
        "type": "array"
      }
    },
    "required": [
      "emails"
    ],
    "type": "object"
  },
  "ItemsImportRequest": {
    "additionalProperties": false,
    "properties": {
      "importId": {
        "description": "Names the import's held parts: 8 to 64 letters, digits, `-` or `_` (a UUID).",
        "type": "string"
      },
      "items": {
        "description": "Up to 200 cards.",
        "items": {
          "$ref": "#/components/schemas/ItemCreate"
        },
        "type": "array"
      },
      "part": {
        "description": "This part's place, from 0.",
        "type": "number"
      },
      "parts": {
        "description": "How many parts the import has; the part numbered `parts - 1` lands it.",
        "type": "number"
      }
    },
    "required": [
      "importId",
      "part",
      "parts",
      "items"
    ],
    "type": "object"
  },
  "ItemsImportStaged": {
    "additionalProperties": false,
    "properties": {
      "staged": {
        "type": "number"
      }
    },
    "required": [
      "staged"
    ],
    "type": "object"
  },
  "ItemsMoveRequest": {
    "additionalProperties": false,
    "properties": {
      "items": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "after": {
              "type": [
                "string",
                "null"
              ]
            },
            "before": {
              "type": [
                "string",
                "null"
              ]
            },
            "clear": {
              "items": {
                "type": "string"
              },
              "type": "array"
            },
            "id": {
              "type": "string"
            },
            "set": {
              "$ref": "#/components/schemas/ItemFields"
            },
            "status": {
              "type": "string"
            },
            "type": {
              "type": "string"
            }
          },
          "required": [
            "id"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "undo": {
        "const": true,
        "description": "Marks an undo or redo of an earlier change: lets it restore a status the card's type leaves out.",
        "type": "boolean"
      }
    },
    "required": [
      "items"
    ],
    "type": "object"
  },
  "ItemsPatchRequest": {
    "additionalProperties": false,
    "properties": {
      "items": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "clear": {
              "items": {
                "type": "string"
              },
              "type": "array"
            },
            "id": {
              "type": "string"
            },
            "set": {
              "$ref": "#/components/schemas/ItemFields"
            },
            "type": {
              "type": "string"
            }
          },
          "required": [
            "id"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "undo": {
        "const": true,
        "description": "Marks an undo or redo of an earlier change: lets it restore a status the card's type leaves out.",
        "type": "boolean"
      }
    },
    "required": [
      "items"
    ],
    "type": "object"
  },
  "ItemsResponse": {
    "additionalProperties": false,
    "properties": {
      "calculated": {
        "additionalProperties": {
          "additionalProperties": {
            "type": [
              "number",
              "string",
              "boolean",
              "null"
            ]
          },
          "type": "object"
        },
        "description": "Asked for with include=calculated: each card's Calculated field values (a count, a whole percentage, a Formula's number, text, true or false or ISO day, or null), by card id then field id; only cards whose type has a Calculated field. Worked out as read, never stored.",
        "type": "object"
      },
      "items": {
        "items": {
          "$ref": "#/components/schemas/Item"
        },
        "type": "array"
      },
      "pullRequests": {
        "description": "For a plan connected to GitHub (docs/specs/026-plan/github-pull-requests.md \"Pull request state on cards\"): the state of each pull request the answered cards link, by a field or by naming them. Absent for a plan with no connection, and for a Community visitor.",
        "items": {
          "$ref": "#/components/schemas/PullRequestStatus"
        },
        "type": "array"
      },
      "rev": {
        "type": "number"
      }
    },
    "required": [
      "items",
      "rev"
    ],
    "type": "object"
  },
  "ItemsTallyRequest": {
    "additionalProperties": false,
    "properties": {
      "field": {
        "type": "string"
      },
      "items": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "id": {
              "type": "string"
            },
            "votes": {
              "additionalProperties": {
                "type": "number"
              },
              "type": "object"
            }
          },
          "required": [
            "id",
            "votes"
          ],
          "type": "object"
        },
        "type": "array"
      }
    },
    "required": [
      "items"
    ],
    "type": "object"
  },
  "JsonValue": {
    "anyOf": [
      {
        "type": "string"
      },
      {
        "type": "number"
      },
      {
        "type": "boolean"
      },
      {
        "type": "null"
      },
      {
        "items": {
          "$ref": "#/components/schemas/JsonValue"
        },
        "type": "array"
      },
      {
        "additionalProperties": {
          "$ref": "#/components/schemas/JsonValue"
        },
        "type": "object"
      }
    ]
  },
  "KbPageStep": {
    "additionalProperties": false,
    "properties": {
      "body": {
        "type": "string"
      },
      "kind": {
        "const": "kb_page",
        "type": "string"
      },
      "parent": {
        "type": "string"
      },
      "target": {
        "$ref": "#/components/schemas/CrossAppTarget"
      },
      "title": {
        "type": "string"
      }
    },
    "required": [
      "kind",
      "target",
      "title",
      "body"
    ],
    "type": "object"
  },
  "KeyRow": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "kind": {
        "enum": [
          "line",
          "tag"
        ],
        "type": "string"
      },
      "style": {
        "type": "string"
      },
      "tag": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "kind"
    ],
    "type": "object"
  },
  "Layer": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "locked": {
        "type": "boolean"
      },
      "name": {
        "type": "string"
      },
      "opacity": {
        "type": "number"
      },
      "visible": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "name"
    ],
    "type": "object"
  },
  "LayoutChange": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "after": {
            "type": [
              "string",
              "null"
            ]
          },
          "ids": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "k": {
            "enum": [
              "insertRows",
              "insertCols"
            ],
            "type": "string"
          }
        },
        "required": [
          "k",
          "after",
          "ids"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "ids": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "k": {
            "enum": [
              "deleteRows",
              "deleteCols"
            ],
            "type": "string"
          }
        },
        "required": [
          "k",
          "ids"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "after": {
            "type": [
              "string",
              "null"
            ]
          },
          "ids": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "k": {
            "enum": [
              "moveRows",
              "moveCols"
            ],
            "type": "string"
          }
        },
        "required": [
          "k",
          "ids",
          "after"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "ids": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "k": {
            "enum": [
              "orderRows",
              "orderCols"
            ],
            "type": "string"
          }
        },
        "required": [
          "k",
          "ids"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "axis": {
            "$ref": "#/components/schemas/Axis"
          },
          "ids": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "k": {
            "const": "size",
            "type": "string"
          },
          "px": {
            "type": [
              "number",
              "null"
            ]
          }
        },
        "required": [
          "k",
          "axis",
          "ids",
          "px"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "axis": {
            "$ref": "#/components/schemas/Axis"
          },
          "hidden": {
            "type": "boolean"
          },
          "ids": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "k": {
            "const": "hide",
            "type": "string"
          }
        },
        "required": [
          "k",
          "axis",
          "ids",
          "hidden"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "cols": {
            "type": "number"
          },
          "k": {
            "const": "freeze",
            "type": "string"
          },
          "rows": {
            "type": "number"
          }
        },
        "required": [
          "k"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "k": {
            "const": "merge",
            "type": "string"
          },
          "range": {
            "$ref": "#/components/schemas/IdRange"
          }
        },
        "required": [
          "k",
          "range"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "k": {
            "const": "unmerge",
            "type": "string"
          },
          "range": {
            "$ref": "#/components/schemas/IdRange"
          }
        },
        "required": [
          "k",
          "range"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "k": {
            "const": "merges",
            "type": "string"
          },
          "merges": {
            "items": {
              "$ref": "#/components/schemas/IdRange"
            },
            "type": "array"
          }
        },
        "required": [
          "k",
          "merges"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "filter": {
            "anyOf": [
              {
                "$ref": "#/components/schemas/SheetFilter"
              },
              {
                "type": "null"
              }
            ]
          },
          "k": {
            "const": "filter",
            "type": "string"
          }
        },
        "required": [
          "k",
          "filter"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "col": {
            "type": "string"
          },
          "cond": {
            "anyOf": [
              {
                "$ref": "#/components/schemas/FilterCondition"
              },
              {
                "type": "null"
              }
            ]
          },
          "k": {
            "const": "filterCond",
            "type": "string"
          }
        },
        "required": [
          "k",
          "col",
          "cond"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "colWidth": {
            "type": [
              "number",
              "null"
            ]
          },
          "k": {
            "const": "options",
            "type": "string"
          },
          "rowHeight": {
            "type": [
              "number",
              "null"
            ]
          },
          "setupPending": {
            "type": "boolean"
          },
          "showGrid": {
            "type": "boolean"
          },
          "showHeaders": {
            "type": "boolean"
          }
        },
        "required": [
          "k"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string"
          },
          "k": {
            "const": "cardTable",
            "type": "string"
          },
          "table": {
            "anyOf": [
              {
                "$ref": "#/components/schemas/CardTable"
              },
              {
                "type": "null"
              }
            ]
          }
        },
        "required": [
          "k",
          "id",
          "table"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "k": {
            "const": "name",
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "range": {
            "anyOf": [
              {
                "$ref": "#/components/schemas/IdRange"
              },
              {
                "type": "null"
              }
            ]
          }
        },
        "required": [
          "k",
          "name",
          "range"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string"
          },
          "k": {
            "const": "vrule",
            "type": "string"
          },
          "rule": {
            "anyOf": [
              {
                "$ref": "#/components/schemas/ValidationRule"
              },
              {
                "type": "null"
              }
            ]
          }
        },
        "required": [
          "k",
          "id",
          "rule"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "at": {
            "type": "number"
          },
          "id": {
            "type": "string"
          },
          "k": {
            "const": "frule",
            "type": "string"
          },
          "rule": {
            "anyOf": [
              {
                "$ref": "#/components/schemas/FormatRule"
              },
              {
                "type": "null"
              }
            ]
          }
        },
        "required": [
          "k",
          "id",
          "rule"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "ids": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "k": {
            "const": "fruleOrder",
            "type": "string"
          }
        },
        "required": [
          "k",
          "ids"
        ],
        "type": "object"
      }
    ]
  },
  "LegendItem": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "label": {
        "type": "string"
      }
    },
    "required": [
      "label"
    ],
    "type": "object"
  },
  "LineSeries": {
    "additionalProperties": false,
    "properties": {
      "axis": {
        "const": "right",
        "type": "string"
      },
      "color": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "values": {
        "items": {
          "type": "number"
        },
        "type": "array"
      }
    },
    "required": [
      "name",
      "values"
    ],
    "type": "object"
  },
  "LinkCardElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "fillColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "headerFill": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "meta": {
        "$ref": "#/components/schemas/LinkCardMeta"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "rotation": {
        "type": "number"
      },
      "shadow": {
        "$ref": "#/components/schemas/ElementShadow"
      },
      "strokeColor": {
        "type": "string"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "link-card",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "LinkCardMeta": {
    "additionalProperties": false,
    "properties": {
      "favicon": {
        "type": "string"
      },
      "image": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "url": {
        "type": "string"
      }
    },
    "required": [
      "url"
    ],
    "type": "object"
  },
  "LinkedRecordKind": {
    "const": "actions",
    "type": "string"
  },
  "LiveEmbedApp": {
    "enum": [
      "livediagram",
      "liveplanner",
      "livedocuments",
      "livedesign",
      "liveknowledge"
    ],
    "type": "string"
  },
  "LiveItem": {
    "additionalProperties": false,
    "properties": {
      "app": {
        "$ref": "#/components/schemas/LiveEmbedApp"
      },
      "itemId": {
        "type": "string"
      }
    },
    "required": [
      "app",
      "itemId"
    ],
    "type": "object"
  },
  "LiveTab": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name"
    ],
    "type": "object"
  },
  "MindFlow": {
    "enum": [
      "tree",
      "leftward",
      "balanced",
      "downward",
      "upward",
      "bubble"
    ],
    "type": "string"
  },
  "MindLook": {
    "const": "person",
    "type": "string"
  },
  "MindSpacing": {
    "description": "How far apart a map's nodes sit (docs/specs/009-elements/mind-node.md \"Spacing\").",
    "enum": [
      "tight",
      "compact",
      "comfortable",
      "wide"
    ],
    "type": "string"
  },
  "MyWorkCalendarFeed": {
    "additionalProperties": false,
    "description": "The person's My Work feed (docs/specs/026-plan/calendar-feed.md \"The My Work feed\"): when its link was made, epoch ms. It has no options.",
    "properties": {
      "createdAt": {
        "type": "number"
      }
    },
    "required": [
      "createdAt"
    ],
    "type": "object"
  },
  "MyWorkCalendarFeedIssueResponse": {
    "additionalProperties": false,
    "description": "POST /api/my-work/calendar-feed: the feed made (or its link reset), and its link's path (`/api/calendar/my-work/lpf_….ics`), answered this once.",
    "properties": {
      "feed": {
        "$ref": "#/components/schemas/MyWorkCalendarFeed"
      },
      "path": {
        "type": "string"
      }
    },
    "required": [
      "feed",
      "path"
    ],
    "type": "object"
  },
  "MyWorkCalendarFeedResponse": {
    "additionalProperties": false,
    "description": "GET /api/my-work/calendar-feed: the person's My Work feed, or null for none.",
    "properties": {
      "feed": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/MyWorkCalendarFeed"
          },
          {
            "type": "null"
          }
        ]
      }
    },
    "required": [
      "feed"
    ],
    "type": "object"
  },
  "NoticeRecipient": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "person": {
            "type": "string"
          }
        },
        "required": [
          "person"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "value": {
            "type": "string"
          }
        },
        "required": [
          "value"
        ],
        "type": "object"
      }
    ]
  },
  "NumOp": {
    "enum": [
      "between",
      "notBetween",
      "gt",
      "gte",
      "lt",
      "lte",
      "eq",
      "neq"
    ],
    "type": "string"
  },
  "NumberFormatKind": {
    "enum": [
      "auto",
      "number",
      "percent",
      "currency",
      "accounting",
      "scientific",
      "date",
      "time",
      "datetime",
      "duration",
      "text",
      "custom"
    ],
    "type": "string"
  },
  "OutlineNode": {
    "additionalProperties": false,
    "properties": {
      "attributes": {
        "items": {
          "$ref": "#/components/schemas/ViewAttributeJson"
        },
        "type": "array"
      },
      "children": {
        "items": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/OutlineNode"
            },
            {
              "$ref": "#/components/schemas/FreehandRunJson"
            }
          ]
        },
        "type": "array"
      },
      "collapsed": {
        "type": "number"
      },
      "edges": {
        "items": {
          "$ref": "#/components/schemas/ViewEdgeJson"
        },
        "type": "array"
      },
      "id": {
        "type": "string"
      },
      "kind": {
        "type": "string"
      },
      "label": {
        "type": [
          "string",
          "null"
        ]
      },
      "ref": {
        "type": "string"
      },
      "summary": {
        "type": [
          "string",
          "null"
        ]
      },
      "unknown": {
        "type": "boolean"
      }
    },
    "required": [
      "ref",
      "id",
      "kind",
      "unknown",
      "label",
      "summary",
      "attributes",
      "edges",
      "children",
      "collapsed"
    ],
    "type": "object"
  },
  "OutlineView": {
    "additionalProperties": false,
    "properties": {
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "nodes": {
        "items": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/OutlineNode"
            },
            {
              "$ref": "#/components/schemas/FreehandRunJson"
            }
          ]
        },
        "type": "array"
      },
      "ownLineArrows": {
        "items": {
          "$ref": "#/components/schemas/ViewEdgeJson"
        },
        "type": "array"
      }
    },
    "required": [
      "header",
      "nodes",
      "ownLineArrows",
      "elision"
    ],
    "type": "object"
  },
  "OverviewTab": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "outOfScope": {
            "const": true,
            "type": "boolean"
          },
          "ref": {
            "type": "string"
          }
        },
        "required": [
          "outOfScope",
          "ref"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "counts": {
            "additionalProperties": false,
            "properties": {
              "arrows": {
                "type": "number"
              },
              "boxes": {
                "type": "number"
              },
              "frames": {
                "type": "number"
              },
              "lanes": {
                "type": "number"
              }
            },
            "required": [
              "boxes",
              "frames",
              "lanes",
              "arrows"
            ],
            "type": "object"
          },
          "elements": {
            "type": "number"
          },
          "finish": {
            "$ref": "#/components/schemas/Finish"
          },
          "hidden": {
            "type": "number"
          },
          "outOfScope": {
            "const": false,
            "type": "boolean"
          },
          "rev": {
            "type": [
              "number",
              "null"
            ]
          },
          "tab": {
            "additionalProperties": false,
            "properties": {
              "id": {
                "type": "string"
              },
              "kind": {
                "$ref": "#/components/schemas/TabKind"
              },
              "name": {
                "type": "string"
              },
              "ref": {
                "type": "string"
              }
            },
            "required": [
              "id",
              "ref",
              "name",
              "kind"
            ],
            "type": "object"
          },
          "threads": {
            "additionalProperties": false,
            "properties": {
              "open": {
                "type": "number"
              },
              "total": {
                "type": "number"
              }
            },
            "required": [
              "open",
              "total"
            ],
            "type": "object"
          },
          "unknown": {
            "type": "number"
          },
          "view": {
            "$ref": "#/components/schemas/ViewName"
          }
        },
        "required": [
          "counts",
          "elements",
          "hidden",
          "outOfScope",
          "rev",
          "tab",
          "threads",
          "unknown",
          "view"
        ],
        "type": "object"
      }
    ]
  },
  "OverviewView": {
    "additionalProperties": false,
    "properties": {
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "project": {
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "savedAt": {
            "type": "number"
          },
          "tabs": {
            "type": "number"
          }
        },
        "required": [
          "id",
          "name",
          "savedAt",
          "tabs"
        ],
        "type": "object"
      },
      "tabs": {
        "items": {
          "$ref": "#/components/schemas/OverviewTab"
        },
        "type": "array"
      }
    },
    "required": [
      "project",
      "tabs",
      "elision"
    ],
    "type": "object"
  },
  "Padding": {
    "enum": [
      "none",
      "sm",
      "md",
      "lg"
    ],
    "type": "string"
  },
  "PageColourFill": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "color": {
            "type": "string"
          },
          "kind": {
            "const": "solid",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "color"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "angle": {
            "type": "number"
          },
          "from": {
            "type": "string"
          },
          "kind": {
            "const": "gradient",
            "type": "string"
          },
          "motion": {
            "$ref": "#/components/schemas/PageMotion"
          },
          "speed": {
            "type": "number"
          },
          "to": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "from",
          "to",
          "angle"
        ],
        "type": "object"
      }
    ]
  },
  "PageCover": {
    "additionalProperties": false,
    "description": "`imageId` a picture of the item's, `focus` where it sits vertically (0 top to 100 bottom, 50 when absent), `credit` an Image Search pick's credit line.",
    "properties": {
      "credit": {
        "type": "string"
      },
      "fill": {
        "$ref": "#/components/schemas/PageColourFill"
      },
      "focus": {
        "type": "number"
      },
      "imageId": {
        "type": "string"
      },
      "pattern": {
        "$ref": "#/components/schemas/PagePattern"
      }
    },
    "type": "object"
  },
  "PageMotion": {
    "enum": [
      "flow",
      "drift",
      "aurora",
      "ripple",
      "ribbons",
      "mesh",
      "starfield",
      "retro-grid",
      "bokeh",
      "waves",
      "spotlight",
      "beams",
      "sunburst",
      "fireflies",
      "snowfall",
      "lava",
      "dot-wave",
      "clouds",
      "warp",
      "orbits",
      "radar",
      "equaliser",
      "confetti",
      "threads"
    ],
    "type": "string"
  },
  "PagePattern": {
    "enum": [
      "dots",
      "grid",
      "lines"
    ],
    "type": "string"
  },
  "PairingRequestStatus": {
    "enum": [
      "pending",
      "approved",
      "declined",
      "expired"
    ],
    "type": "string"
  },
  "ParticipantRecord": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "createdAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "picture": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "color",
      "createdAt"
    ],
    "type": "object"
  },
  "ParticipantResponse": {
    "additionalProperties": false,
    "properties": {
      "at": {
        "type": "number"
      },
      "participantId": {
        "type": "string"
      },
      "value": {
        "type": "string"
      }
    },
    "required": [
      "participantId",
      "value",
      "at"
    ],
    "type": "object"
  },
  "PenColourName": {
    "anyOf": [
      {
        "const": "ink",
        "type": "string"
      },
      {
        "const": "grey",
        "type": "string"
      },
      {
        "$ref": "#/components/schemas/HuedPenColourName"
      }
    ]
  },
  "PickerSource": {
    "enum": [
      "participants",
      "options"
    ],
    "type": "string"
  },
  "PieAnim": {
    "enum": [
      "grow",
      "pop",
      "spin",
      "pulse"
    ],
    "type": "string"
  },
  "PieSlice": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "value": {
        "type": "number"
      }
    },
    "required": [
      "label",
      "value"
    ],
    "type": "object"
  },
  "PlanBoardKind": {
    "enum": [
      "board",
      "all-cards",
      "archive"
    ],
    "type": "string"
  },
  "PlanBoardOutline": {
    "additionalProperties": false,
    "properties": {
      "columns": {
        "items": {
          "$ref": "#/components/schemas/PlanColumnOutline"
        },
        "type": "array"
      },
      "elementId": {
        "type": "string"
      },
      "kind": {
        "$ref": "#/components/schemas/PlanBoardKind"
      },
      "sortBy": {
        "items": {
          "$ref": "#/components/schemas/BoardSortLevel"
        },
        "type": "array"
      },
      "tabId": {
        "type": "string"
      },
      "tabName": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "types": {
        "anyOf": [
          {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          {
            "type": "null"
          }
        ]
      },
      "widgets": {
        "items": {
          "$ref": "#/components/schemas/BoardWidgetId"
        },
        "type": "array"
      }
    },
    "required": [
      "tabId",
      "tabName",
      "elementId",
      "title",
      "kind",
      "types",
      "columns"
    ],
    "type": "object"
  },
  "PlanBoardSetup": {
    "additionalProperties": false,
    "properties": {
      "addTypes": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "allCards": {
        "type": "boolean"
      },
      "archive": {
        "type": "boolean"
      },
      "cardFields": {
        "items": {
          "$ref": "#/components/schemas/CardField"
        },
        "type": "array"
      },
      "cardSize": {
        "$ref": "#/components/schemas/CardSize"
      },
      "collects": {
        "$ref": "#/components/schemas/LinkedRecordKind"
      },
      "columns": {
        "items": {
          "$ref": "#/components/schemas/PlanColumn"
        },
        "type": "array"
      },
      "doneColumnId": {
        "type": "string"
      },
      "fillTab": {
        "type": "boolean"
      },
      "filter": {
        "$ref": "#/components/schemas/BoardFilter"
      },
      "hideWriting": {
        "type": "boolean"
      },
      "savedFilters": {
        "items": {
          "$ref": "#/components/schemas/SavedBoardFilter"
        },
        "type": "array"
      },
      "sortBy": {
        "items": {
          "$ref": "#/components/schemas/BoardSortLevel"
        },
        "type": "array"
      },
      "swimlaneBy": {
        "$ref": "#/components/schemas/SwimlaneBy"
      },
      "swimlaneField": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "widgets": {
        "items": {
          "$ref": "#/components/schemas/BoardWidgetId"
        },
        "type": "array"
      }
    },
    "required": [
      "title",
      "columns",
      "swimlaneBy",
      "cardFields",
      "hideWriting"
    ],
    "type": "object"
  },
  "PlanCardRef": {
    "additionalProperties": false,
    "properties": {
      "itemId": {
        "type": "string"
      },
      "size": {
        "enum": [
          "minimal",
          "detailed"
        ],
        "type": "string"
      }
    },
    "required": [
      "itemId"
    ],
    "type": "object"
  },
  "PlanCardStep": {
    "additionalProperties": false,
    "properties": {
      "assignee": {
        "type": "string"
      },
      "board": {
        "type": "string"
      },
      "column": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "dueDays": {
        "type": "number"
      },
      "kind": {
        "const": "plan_card",
        "type": "string"
      },
      "linkBack": {
        "type": "boolean"
      },
      "skipIfOpen": {
        "type": "boolean"
      },
      "target": {
        "$ref": "#/components/schemas/CrossAppTarget"
      },
      "title": {
        "type": "string"
      }
    },
    "required": [
      "kind",
      "target",
      "board",
      "column",
      "title",
      "description",
      "linkBack",
      "skipIfOpen"
    ],
    "type": "object"
  },
  "PlanColumn": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "done": {
        "type": "boolean"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "status": {
        "type": "string"
      },
      "width": {
        "$ref": "#/components/schemas/ColumnWidth"
      },
      "wipLimit": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "status",
      "name"
    ],
    "type": "object"
  },
  "PlanColumnOutline": {
    "additionalProperties": false,
    "properties": {
      "done": {
        "const": true,
        "type": "boolean"
      },
      "name": {
        "type": "string"
      },
      "status": {
        "type": "string"
      },
      "wipLimit": {
        "type": "number"
      }
    },
    "required": [
      "status",
      "name"
    ],
    "type": "object"
  },
  "PlanDraft": {
    "additionalProperties": false,
    "properties": {
      "cardTypes": {
        "items": {
          "$ref": "#/components/schemas/PlanDraftType"
        },
        "type": "array"
      },
      "columns": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "rules": {
        "items": {
          "$ref": "#/components/schemas/PlanDraftRule"
        },
        "type": "array"
      },
      "title": {
        "type": "string"
      }
    },
    "required": [
      "title",
      "columns",
      "cardTypes"
    ],
    "type": "object"
  },
  "PlanDraftField": {
    "additionalProperties": false,
    "properties": {
      "kind": {
        "$ref": "#/components/schemas/PlanDraftFieldKind"
      },
      "name": {
        "type": "string"
      },
      "options": {
        "items": {
          "type": "string"
        },
        "type": "array"
      }
    },
    "required": [
      "name",
      "kind"
    ],
    "type": "object"
  },
  "PlanDraftFieldKind": {
    "enum": [
      "text",
      "longtext",
      "number",
      "currency",
      "percent",
      "duration",
      "date",
      "datetime",
      "daterange",
      "checkbox",
      "link",
      "email",
      "phone",
      "choice",
      "multichoice",
      "rating",
      "person",
      "labels",
      "checklist"
    ],
    "type": "string"
  },
  "PlanDraftRequest": {
    "additionalProperties": false,
    "properties": {
      "prompt": {
        "type": "string"
      }
    },
    "required": [
      "prompt"
    ],
    "type": "object"
  },
  "PlanDraftResponse": {
    "additionalProperties": false,
    "properties": {
      "draft": {
        "$ref": "#/components/schemas/PlanDraft"
      }
    },
    "required": [
      "draft"
    ],
    "type": "object"
  },
  "PlanDraftRule": {
    "additionalProperties": false,
    "description": "A starter rule as the draft holds it: named as the draft names its columns, card types and custom fields (a built-in field by its id), and whether Make Plan makes it on.",
    "properties": {
      "conditions": {
        "items": {
          "$ref": "#/components/schemas/AutomationCondition"
        },
        "type": "array"
      },
      "name": {
        "type": "string"
      },
      "on": {
        "type": "boolean"
      },
      "steps": {
        "items": {
          "$ref": "#/components/schemas/AutomationStep"
        },
        "type": "array"
      },
      "trigger": {
        "$ref": "#/components/schemas/AutomationTrigger"
      }
    },
    "required": [
      "name",
      "on",
      "trigger",
      "conditions",
      "steps"
    ],
    "type": "object"
  },
  "PlanDraftType": {
    "additionalProperties": false,
    "properties": {
      "builtInFields": {
        "items": {
          "$ref": "#/components/schemas/ItemFieldId"
        },
        "type": "array"
      },
      "color": {
        "type": "string"
      },
      "fields": {
        "items": {
          "$ref": "#/components/schemas/PlanDraftField"
        },
        "type": "array"
      },
      "glyph": {
        "$ref": "#/components/schemas/PlanGlyphId"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "name",
      "color",
      "glyph",
      "builtInFields",
      "fields"
    ],
    "type": "object"
  },
  "PlanGlyphId": {
    "enum": [
      "task",
      "story",
      "bug",
      "project",
      "action",
      "epic",
      "milestone",
      "release",
      "ticket",
      "kanban",
      "checklist",
      "inbox",
      "person",
      "team",
      "user-plus",
      "user-check",
      "contact",
      "crown",
      "chat",
      "mail",
      "phone",
      "megaphone",
      "bell",
      "send",
      "video",
      "at",
      "calendar",
      "flag",
      "clock",
      "target",
      "pin",
      "hourglass",
      "repeat",
      "note",
      "idea",
      "bookmark",
      "book",
      "page",
      "pencil",
      "lightbulb",
      "puzzle",
      "quote",
      "star",
      "heart",
      "risk",
      "shield",
      "lock",
      "eye",
      "eye-off",
      "fire",
      "sparkle",
      "info",
      "question",
      "ban",
      "trophy",
      "coin",
      "chart",
      "trend",
      "briefcase",
      "cart",
      "building",
      "percent",
      "wallet",
      "cube",
      "gift",
      "wrench",
      "code",
      "laptop",
      "database",
      "cloud",
      "globe",
      "home",
      "key",
      "leaf",
      "link"
    ],
    "type": "string"
  },
  "PlanResponse": {
    "additionalProperties": false,
    "properties": {
      "boards": {
        "items": {
          "$ref": "#/components/schemas/PlanBoardOutline"
        },
        "type": "array"
      },
      "itemTypesRev": {
        "type": "number"
      },
      "statuses": {
        "items": {
          "$ref": "#/components/schemas/PlanStatusName"
        },
        "type": "array"
      },
      "tabs": {
        "items": {
          "$ref": "#/components/schemas/PlanTabOutline"
        },
        "type": "array"
      },
      "types": {
        "items": {
          "$ref": "#/components/schemas/ItemTypeDef"
        },
        "type": "array"
      }
    },
    "required": [
      "boards",
      "statuses",
      "types",
      "itemTypesRev"
    ],
    "type": "object"
  },
  "PlanSheetRef": {
    "additionalProperties": false,
    "properties": {
      "copyOf": {
        "type": "string"
      },
      "fillTab": {
        "const": true,
        "type": "boolean"
      },
      "sheetId": {
        "type": "string"
      },
      "start": {
        "type": "string"
      }
    },
    "required": [
      "sheetId"
    ],
    "type": "object"
  },
  "PlanStatusName": {
    "additionalProperties": false,
    "properties": {
      "name": {
        "type": "string"
      },
      "status": {
        "type": "string"
      }
    },
    "required": [
      "status",
      "name"
    ],
    "type": "object"
  },
  "PlanTabKind": {
    "enum": [
      "board",
      "sheet",
      "dashboard",
      "form",
      "session"
    ],
    "type": "string"
  },
  "PlanTabOutline": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "kind": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "sheetIds": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "theme": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "kind"
    ],
    "type": "object"
  },
  "PlanViewId": {
    "anyOf": [
      {
        "const": "metric:count",
        "type": "string"
      },
      {
        "const": "metric:progress",
        "type": "string"
      },
      {
        "const": "metric:people",
        "type": "string"
      },
      {
        "const": "metric:types",
        "type": "string"
      },
      {
        "const": "metric:priorities",
        "type": "string"
      },
      {
        "const": "metric:due",
        "type": "string"
      },
      {
        "const": "metric:unassigned",
        "type": "string"
      },
      {
        "const": "metric:points",
        "type": "string"
      },
      {
        "const": "metric:top-voted",
        "type": "string"
      },
      {
        "const": "metric:stale",
        "type": "string"
      },
      {
        "$ref": "#/components/schemas/PlanVisualisation"
      }
    ]
  },
  "PlanViewRef": {
    "additionalProperties": false,
    "properties": {
      "dueField": {
        "type": "string"
      },
      "filters": {
        "items": {
          "$ref": "#/components/schemas/CardSearchFilter"
        },
        "type": "array"
      },
      "measure": {
        "type": "string"
      },
      "namesWidth": {
        "type": "number"
      },
      "rangeDays": {
        "enum": [
          14,
          30,
          90,
          180
        ],
        "type": "number"
      },
      "rowOrder": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "startField": {
        "type": "string"
      },
      "statuses": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "swimlaneBy": {
        "$ref": "#/components/schemas/SwimlaneBy"
      },
      "swimlaneField": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "types": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "view": {
        "$ref": "#/components/schemas/PlanViewId"
      }
    },
    "required": [
      "view"
    ],
    "type": "object"
  },
  "PlanVisualisation": {
    "enum": [
      "gantt",
      "calendar",
      "start-calendar",
      "workload",
      "status-mix",
      "priority-matrix",
      "search",
      "cycle-time",
      "throughput",
      "cumulative-flow"
    ],
    "type": "string"
  },
  "Priority": {
    "enum": [
      "urgent",
      "high",
      "medium",
      "low"
    ],
    "type": "string"
  },
  "ProgressAnim": {
    "enum": [
      "fill",
      "pulse",
      "stripes"
    ],
    "type": "string"
  },
  "Project": {
    "additionalProperties": false,
    "properties": {
      "communityState": {
        "enum": [
          "listed",
          "hidden",
          null
        ],
        "type": [
          "string",
          "null"
        ]
      },
      "createdAt": {
        "type": "number"
      },
      "folderId": {
        "type": [
          "string",
          "null"
        ]
      },
      "id": {
        "type": "string"
      },
      "itemTypes": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ItemTypeCatalogue"
          },
          {
            "type": "null"
          }
        ]
      },
      "itemTypesRev": {
        "type": "number"
      },
      "name": {
        "type": "string"
      },
      "opensIn": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/EditorMode"
          },
          {
            "type": "null"
          }
        ]
      },
      "ownerColor": {
        "type": [
          "string",
          "null"
        ]
      },
      "ownerId": {
        "type": "string"
      },
      "ownerName": {
        "type": [
          "string",
          "null"
        ]
      },
      "savedAt": {
        "type": "number"
      },
      "shareCode": {
        "type": [
          "string",
          "null"
        ]
      },
      "shareable": {
        "type": "boolean"
      },
      "source": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ProjectSource"
          },
          {
            "type": "null"
          }
        ]
      },
      "tabKind": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/CreationTabKind"
          },
          {
            "type": "null"
          }
        ]
      },
      "tabs": {
        "items": {
          "$ref": "#/components/schemas/TabSummary"
        },
        "type": "array"
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      },
      "templateFamily": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/TemplateFamily"
          },
          {
            "type": "null"
          }
        ]
      }
    },
    "required": [
      "createdAt",
      "folderId",
      "id",
      "name",
      "opensIn",
      "ownerColor",
      "ownerId",
      "ownerName",
      "savedAt",
      "shareCode",
      "shareable",
      "source",
      "tabKind",
      "tabs",
      "teamId",
      "templateFamily"
    ],
    "type": "object"
  },
  "ProjectCommentThread": {
    "additionalProperties": false,
    "properties": {
      "cell": {
        "type": "string"
      },
      "cellRef": {
        "type": "string"
      },
      "comments": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "agent": {
              "type": "string"
            },
            "ai": {
              "const": true,
              "type": "boolean"
            },
            "authorColor": {
              "type": "string"
            },
            "authorId": {
              "type": "string"
            },
            "authorName": {
              "type": "string"
            },
            "createdAt": {
              "type": "number"
            },
            "editedAt": {
              "type": "number"
            },
            "id": {
              "type": "string"
            },
            "mentions": {
              "items": {
                "$ref": "#/components/schemas/CommentMention"
              },
              "type": "array"
            },
            "needsResponse": {
              "const": true,
              "type": "boolean"
            },
            "reactions": {
              "items": {
                "$ref": "#/components/schemas/ReactionSummary"
              },
              "type": "array"
            },
            "text": {
              "type": "string"
            },
            "tokenId": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "text",
            "createdAt",
            "authorName",
            "authorColor"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "elementId": {
        "type": "string"
      },
      "label": {
        "type": [
          "string",
          "null"
        ]
      },
      "ref": {
        "type": "string"
      },
      "resolved": {
        "type": "boolean"
      },
      "tabId": {
        "type": "string"
      },
      "tabName": {
        "type": "string"
      }
    },
    "required": [
      "tabId",
      "tabName",
      "elementId",
      "ref",
      "label",
      "resolved",
      "comments"
    ],
    "type": "object"
  },
  "ProjectSource": {
    "enum": [
      "mcp",
      "cli"
    ],
    "type": "string"
  },
  "ProjectStats": {
    "additionalProperties": false,
    "properties": {
      "bytes": {
        "type": "number"
      },
      "comments": {
        "type": "number"
      },
      "elements": {
        "type": "number"
      },
      "mode": {
        "$ref": "#/components/schemas/EditorMode"
      }
    },
    "required": [
      "mode",
      "elements",
      "comments",
      "bytes"
    ],
    "type": "object"
  },
  "ProjectSummary": {
    "additionalProperties": false,
    "properties": {
      "createdAt": {
        "type": "number"
      },
      "empty": {
        "type": "boolean"
      },
      "folderId": {
        "type": [
          "string",
          "null"
        ]
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "opensIn": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/EditorMode"
          },
          {
            "type": "null"
          }
        ]
      },
      "ownerId": {
        "type": "string"
      },
      "savedAt": {
        "type": "number"
      },
      "shareCode": {
        "type": [
          "string",
          "null"
        ]
      },
      "shareable": {
        "type": "boolean"
      },
      "source": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ProjectSource"
          },
          {
            "type": "null"
          }
        ]
      },
      "stats": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ProjectStats"
          },
          {
            "type": "null"
          }
        ]
      },
      "tabKind": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/CreationTabKind"
          },
          {
            "type": "null"
          }
        ]
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      },
      "templateFamily": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/TemplateFamily"
          },
          {
            "type": "null"
          }
        ]
      }
    },
    "required": [
      "createdAt",
      "empty",
      "folderId",
      "id",
      "name",
      "opensIn",
      "ownerId",
      "savedAt",
      "shareCode",
      "shareable",
      "source",
      "stats",
      "tabKind",
      "teamId",
      "templateFamily"
    ],
    "type": "object"
  },
  "PublicForm": {
    "additionalProperties": false,
    "properties": {
      "confirmation": {
        "type": "string"
      },
      "cover": {
        "$ref": "#/components/schemas/FormCover"
      },
      "description": {
        "type": "string"
      },
      "heading": {
        "type": "string"
      },
      "sections": {
        "items": {
          "$ref": "#/components/schemas/PublicSection"
        },
        "type": "array"
      },
      "width": {
        "const": "wide",
        "type": "string"
      }
    },
    "required": [
      "heading",
      "sections",
      "confirmation"
    ],
    "type": "object"
  },
  "PublicFormResponse": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "form": {
            "$ref": "#/components/schemas/PublicForm"
          },
          "look": {
            "$ref": "#/components/schemas/FormLook"
          },
          "state": {
            "const": "open",
            "type": "string"
          }
        },
        "required": [
          "state",
          "form",
          "look"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "heading": {
            "type": "string"
          },
          "look": {
            "$ref": "#/components/schemas/FormLook"
          },
          "message": {
            "type": "string"
          },
          "state": {
            "const": "closed",
            "type": "string"
          }
        },
        "required": [
          "state",
          "heading",
          "message",
          "look"
        ],
        "type": "object"
      }
    ]
  },
  "PublicQuestion": {
    "additionalProperties": false,
    "properties": {
      "block": {
        "$ref": "#/components/schemas/ContentBlock"
      },
      "checkLabel": {
        "type": "string"
      },
      "dropdown": {
        "const": true,
        "type": "boolean"
      },
      "fallback": {
        "anyOf": [
          {
            "type": "string"
          },
          {
            "type": "number"
          },
          {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        ]
      },
      "help": {
        "type": "string"
      },
      "highLabel": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "imageId": {
        "type": "string"
      },
      "linkLabel": {
        "type": "string"
      },
      "lowLabel": {
        "type": "string"
      },
      "max": {
        "type": "number"
      },
      "min": {
        "type": "number"
      },
      "options": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "other": {
        "const": true,
        "type": "boolean"
      },
      "placeholder": {
        "type": "string"
      },
      "prompt": {
        "type": "string"
      },
      "required": {
        "const": true,
        "type": "boolean"
      },
      "scale": {
        "type": "number"
      },
      "style": {
        "enum": [
          "stars",
          "numbers"
        ],
        "type": "string"
      },
      "tone": {
        "$ref": "#/components/schemas/CalloutTone"
      },
      "type": {
        "$ref": "#/components/schemas/QuestionType"
      },
      "url": {
        "type": "string"
      },
      "whole": {
        "const": true,
        "type": "boolean"
      },
      "withTime": {
        "const": true,
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "type",
      "prompt"
    ],
    "type": "object"
  },
  "PublicSection": {
    "additionalProperties": false,
    "properties": {
      "description": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "questions": {
        "items": {
          "$ref": "#/components/schemas/PublicQuestion"
        },
        "type": "array"
      },
      "showIf": {
        "$ref": "#/components/schemas/SectionRule"
      },
      "title": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "questions",
      "title"
    ],
    "type": "object"
  },
  "PullRequestChecks": {
    "description": "Its newest commit's check suites together.",
    "enum": [
      "running",
      "passing",
      "failing"
    ],
    "type": "string"
  },
  "PullRequestState": {
    "description": "Where a pull request stands: a draft, open (ready for review), merged, or closed without merging.",
    "enum": [
      "draft",
      "open",
      "merged",
      "closed"
    ],
    "type": "string"
  },
  "PullRequestStatus": {
    "additionalProperties": false,
    "description": "One pull request's state as a plan holds it.",
    "properties": {
      "cards": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "checks": {
        "$ref": "#/components/schemas/PullRequestChecks"
      },
      "key": {
        "type": "string"
      },
      "state": {
        "$ref": "#/components/schemas/PullRequestState"
      },
      "title": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      },
      "url": {
        "type": "string"
      }
    },
    "required": [
      "key",
      "url",
      "title",
      "state",
      "updatedAt"
    ],
    "type": "object"
  },
  "PyramidVariant": {
    "enum": [
      "pyramid",
      "inverted",
      "funnel"
    ],
    "type": "string"
  },
  "QuestionType": {
    "enum": [
      "short",
      "paragraph",
      "number",
      "email",
      "phone",
      "link",
      "date",
      "datetime",
      "daterange",
      "single",
      "multi",
      "rating",
      "checkbox",
      "duration",
      "colour",
      "content"
    ],
    "type": "string"
  },
  "QuickSwatchSlot": {
    "enum": [
      1,
      2,
      3,
      4,
      5,
      6
    ],
    "type": "number"
  },
  "RangeName": {
    "additionalProperties": false,
    "properties": {
      "c1": {
        "type": "string"
      },
      "c2": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "r1": {
        "type": "string"
      },
      "r2": {
        "type": "string"
      }
    },
    "required": [
      "c1",
      "c2",
      "name",
      "r1",
      "r2"
    ],
    "type": "object"
  },
  "RatingAnim": {
    "enum": [
      "pop",
      "twinkle",
      "pulse",
      "rock"
    ],
    "type": "string"
  },
  "ReactionSummary": {
    "additionalProperties": false,
    "properties": {
      "by": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "count": {
        "type": "number"
      },
      "emoji": {
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "emoji",
      "name",
      "count",
      "by"
    ],
    "type": "object"
  },
  "RefCandidate": {
    "additionalProperties": false,
    "properties": {
      "kind": {
        "type": "string"
      },
      "label": {
        "type": [
          "string",
          "null"
        ]
      },
      "ref": {
        "type": "string"
      }
    },
    "required": [
      "ref",
      "kind",
      "label"
    ],
    "type": "object"
  },
  "RefErrorBody": {
    "additionalProperties": false,
    "properties": {
      "candidates": {
        "items": {
          "$ref": "#/components/schemas/RefCandidate"
        },
        "type": "array"
      },
      "error": {
        "enum": [
          "target_not_found",
          "target_ambiguous"
        ],
        "type": "string"
      },
      "input": {
        "type": "string"
      },
      "message": {
        "type": "string"
      },
      "stale": {
        "type": "boolean"
      }
    },
    "required": [
      "error",
      "message",
      "input",
      "candidates",
      "stale"
    ],
    "type": "object"
  },
  "ResultLine": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "at": {
            "items": {
              "type": "number"
            },
            "maxItems": 2,
            "minItems": 2,
            "type": "array"
          },
          "kind": {
            "type": "string"
          },
          "label": {
            "type": "string"
          },
          "mark": {
            "const": "+",
            "type": "string"
          },
          "ref": {
            "type": "string"
          },
          "size": {
            "items": {
              "type": "number"
            },
            "maxItems": 2,
            "minItems": 2,
            "type": "array"
          }
        },
        "required": [
          "mark",
          "ref",
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "changes": {
            "items": {
              "$ref": "#/components/schemas/FieldChange"
            },
            "type": "array"
          },
          "mark": {
            "const": "~",
            "type": "string"
          },
          "ref": {
            "type": "string"
          }
        },
        "required": [
          "mark",
          "ref",
          "changes"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "type": "string"
          },
          "label": {
            "type": "string"
          },
          "mark": {
            "const": "-",
            "type": "string"
          },
          "ref": {
            "type": "string"
          }
        },
        "required": [
          "mark",
          "ref",
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "mark": {
            "const": "!",
            "type": "string"
          },
          "warning": {
            "$ref": "#/components/schemas/EditWarning"
          }
        },
        "required": [
          "mark",
          "warning"
        ],
        "type": "object"
      }
    ]
  },
  "RevertKept": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "reason": {
        "enum": [
          "changed",
          "gone",
          "present",
          "order"
        ],
        "type": "string"
      }
    },
    "required": [
      "id",
      "reason"
    ],
    "type": "object"
  },
  "RevertResponse": {
    "additionalProperties": false,
    "properties": {
      "changeset": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ChangesetWritten"
          },
          {
            "type": "null"
          }
        ]
      },
      "kept": {
        "items": {
          "$ref": "#/components/schemas/RevertKept"
        },
        "type": "array"
      },
      "reverted": {
        "type": "number"
      }
    },
    "required": [
      "changeset",
      "reverted",
      "kept"
    ],
    "type": "object"
  },
  "RunHeading": {
    "enum": [
      1,
      2,
      3
    ],
    "type": "number"
  },
  "RunSize": {
    "enum": [
      "xs",
      "sm",
      "md",
      "lg"
    ],
    "type": "string"
  },
  "SankeyAlign": {
    "description": "Where the end nodes sit: every end node in the last column, or each node at its own step from the start.",
    "enum": [
      "justify",
      "left"
    ],
    "type": "string"
  },
  "SankeyAnim": {
    "description": "Grow sweeps the diagram in from the left; Flow runs a current along every band; Cascade brings the columns in one after another; Pulse sends a slow wave of light across the bands; Rise grows each column's nodes, then fades their bands in. Flow and Pulse loop; the rest play once.",
    "enum": [
      "grow",
      "flow",
      "cascade",
      "pulse",
      "rise"
    ],
    "type": "string"
  },
  "SankeyFlow": {
    "additionalProperties": false,
    "description": "One flow: `value` of something moving from the node named `from` to the node named `to`.",
    "properties": {
      "from": {
        "type": "string"
      },
      "to": {
        "type": "string"
      },
      "value": {
        "type": "number"
      }
    },
    "required": [
      "from",
      "to",
      "value"
    ],
    "type": "object"
  },
  "SankeyLeftover": {
    "description": "Whether a node that sends on less than it receives draws the difference as a band to a Leftover node.",
    "enum": [
      "show",
      "hide"
    ],
    "type": "string"
  },
  "SankeyLinkColor": {
    "description": "How a flow's band is coloured: its source node, its target node, a blend of both, or one quiet grey.",
    "enum": [
      "source",
      "target",
      "gradient",
      "neutral"
    ],
    "type": "string"
  },
  "SankeyNodeStyle": {
    "additionalProperties": false,
    "description": "A node's own settings, by name: its colour, and `leftover: false` when its leftover is switched off (only `false` is ever stored; absent means it draws one while the diagram shows leftovers).",
    "properties": {
      "color": {
        "type": "string"
      },
      "leftover": {
        "type": "boolean"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "name"
    ],
    "type": "object"
  },
  "SankeyValueLabel": {
    "description": "What a node's label says under its name.",
    "enum": [
      "value",
      "percent",
      "none"
    ],
    "type": "string"
  },
  "SavedBoardFilter": {
    "additionalProperties": false,
    "properties": {
      "due": {
        "$ref": "#/components/schemas/SavedDueWindow"
      },
      "filters": {
        "items": {
          "$ref": "#/components/schemas/CardSearchFilter"
        },
        "type": "array"
      },
      "id": {
        "type": "string"
      },
      "mine": {
        "const": true,
        "type": "boolean"
      },
      "name": {
        "type": "string"
      },
      "person": {
        "type": "string"
      },
      "priority": {
        "$ref": "#/components/schemas/Priority"
      },
      "text": {
        "type": "string"
      },
      "type": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name"
    ],
    "type": "object"
  },
  "SavedDueWindow": {
    "enum": [
      "overdue",
      "soon"
    ],
    "type": "string"
  },
  "ScalePoint": {
    "additionalProperties": false,
    "properties": {
      "at": {
        "enum": [
          "min",
          "max",
          "num",
          "pct",
          "pctile"
        ],
        "type": "string"
      },
      "c": {
        "type": "string"
      },
      "v": {
        "type": "number"
      }
    },
    "required": [
      "c",
      "at"
    ],
    "type": "object"
  },
  "SectionRule": {
    "additionalProperties": false,
    "properties": {
      "anyOf": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "questionId": {
        "type": "string"
      }
    },
    "required": [
      "questionId",
      "anyOf"
    ],
    "type": "object"
  },
  "SequenceElementMessage": {
    "additionalProperties": false,
    "properties": {
      "from": {
        "type": "string"
      },
      "kind": {
        "$ref": "#/components/schemas/SequenceMessageKindName"
      },
      "label": {
        "type": "string"
      },
      "to": {
        "type": "string"
      }
    },
    "required": [
      "from",
      "to",
      "label",
      "kind"
    ],
    "type": "object"
  },
  "SequenceElementParticipant": {
    "additionalProperties": false,
    "properties": {
      "actor": {
        "type": "boolean"
      },
      "id": {
        "type": "string"
      },
      "label": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "label"
    ],
    "type": "object"
  },
  "SequenceMessageKindName": {
    "enum": [
      "call",
      "async",
      "reply"
    ],
    "type": "string"
  },
  "SessionButtonConfig": {
    "additionalProperties": false,
    "properties": {
      "dots": {
        "type": "number"
      },
      "minutes": {
        "type": "number"
      },
      "tool": {
        "$ref": "#/components/schemas/SessionTool"
      }
    },
    "required": [
      "tool"
    ],
    "type": "object"
  },
  "SessionDecision": {
    "additionalProperties": false,
    "properties": {
      "at": {
        "type": "number"
      },
      "by": {
        "type": "string"
      },
      "duplicateOf": {
        "type": "string"
      },
      "flagSet": {
        "const": true,
        "type": "boolean"
      },
      "from": {
        "type": "string"
      },
      "fromRank": {
        "type": "string"
      },
      "linked": {
        "type": "string"
      },
      "outcome": {
        "$ref": "#/components/schemas/SessionOutcome"
      },
      "prior": {
        "$ref": "#/components/schemas/SessionDecision"
      },
      "reason": {
        "type": "string"
      },
      "to": {
        "type": "string"
      }
    },
    "required": [
      "outcome",
      "at",
      "by"
    ],
    "type": "object"
  },
  "SessionFacilitator": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "color"
    ],
    "type": "object"
  },
  "SessionKindId": {
    "enum": [
      "refinement",
      "planning",
      "triage",
      "review",
      "standup"
    ],
    "type": "string"
  },
  "SessionOutcome": {
    "enum": [
      "refined",
      "skipped",
      "flagged",
      "committed",
      "accepted",
      "closed",
      "reviewed",
      "discussed"
    ],
    "type": "string"
  },
  "SessionPersonDone": {
    "additionalProperties": false,
    "properties": {
      "at": {
        "type": "number"
      },
      "by": {
        "type": "string"
      }
    },
    "required": [
      "at",
      "by"
    ],
    "type": "object"
  },
  "SessionSetup": {
    "additionalProperties": false,
    "properties": {
      "capacity": {
        "type": "number"
      },
      "closeTargets": {
        "additionalProperties": {
          "type": "string"
        },
        "type": "object"
      },
      "personOrder": {
        "$ref": "#/components/schemas/StandupPersonOrder"
      },
      "presenter": {
        "const": "none",
        "type": "string"
      },
      "since": {
        "type": "number"
      },
      "sortBy": {
        "items": {
          "$ref": "#/components/schemas/BoardSortLevel"
        },
        "type": "array"
      },
      "statuses": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "targets": {
        "additionalProperties": {
          "type": "string"
        },
        "type": "object"
      },
      "timeboxMs": {
        "type": "number"
      },
      "typeIds": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "until": {
        "type": "number"
      }
    },
    "required": [
      "typeIds",
      "statuses"
    ],
    "type": "object"
  },
  "SessionTabState": {
    "additionalProperties": false,
    "properties": {
      "cardStartedAt": {
        "type": "number"
      },
      "currentId": {
        "type": "string"
      },
      "decided": {
        "additionalProperties": {
          "$ref": "#/components/schemas/SessionDecision"
        },
        "type": "object"
      },
      "facilitator": {
        "$ref": "#/components/schemas/SessionFacilitator"
      },
      "followUps": {
        "additionalProperties": {
          "items": {
            "type": "string"
          },
          "type": "array"
        },
        "type": "object"
      },
      "peopleDone": {
        "additionalProperties": {
          "$ref": "#/components/schemas/SessionPersonDone"
        },
        "type": "object"
      },
      "presenters": {
        "additionalProperties": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/ItemPerson"
            },
            {
              "type": "null"
            }
          ]
        },
        "type": "object"
      },
      "sessionKind": {
        "$ref": "#/components/schemas/SessionKindId"
      },
      "setup": {
        "$ref": "#/components/schemas/SessionSetup"
      },
      "v": {
        "const": 1,
        "type": "number"
      }
    },
    "required": [
      "v",
      "sessionKind",
      "setup"
    ],
    "type": "object"
  },
  "SessionTool": {
    "enum": [
      "timer",
      "stopwatch",
      "vote"
    ],
    "type": "string"
  },
  "ShapeElement": {
    "additionalProperties": false,
    "properties": {
      "accentEdge": {
        "$ref": "#/components/schemas/AccentEdge"
      },
      "accentEdgeColor": {
        "type": "string"
      },
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "actions": {
        "items": {
          "$ref": "#/components/schemas/ElementAction"
        },
        "type": "array"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "attachAt": {
        "$ref": "#/components/schemas/AttachPoint"
      },
      "attachedTo": {
        "$ref": "#/components/schemas/ElementId"
      },
      "borderRadius": {
        "$ref": "#/components/schemas/BorderRadius"
      },
      "boundaryStyle": {
        "$ref": "#/components/schemas/BoundaryStyle"
      },
      "cardHeader": {
        "type": "boolean"
      },
      "cardMedia": {
        "$ref": "#/components/schemas/CardMedia"
      },
      "cellComments": {
        "$ref": "#/components/schemas/CellCommentThreads"
      },
      "chartAxis": {
        "type": "boolean"
      },
      "chartLegend": {
        "type": "boolean"
      },
      "chartLegendPosition": {
        "$ref": "#/components/schemas/ChartLegendPosition"
      },
      "chartPalette": {
        "$ref": "#/components/schemas/ChartPaletteId"
      },
      "chartSource": {
        "$ref": "#/components/schemas/ChartSource"
      },
      "chartValues": {
        "type": "boolean"
      },
      "chartVariant": {
        "$ref": "#/components/schemas/ChartVariant"
      },
      "checklistItems": {
        "items": {
          "$ref": "#/components/schemas/ChecklistItem"
        },
        "type": "array"
      },
      "chipLook": {
        "$ref": "#/components/schemas/ChipLook"
      },
      "code": {
        "type": "string"
      },
      "codeLanguage": {
        "$ref": "#/components/schemas/CodeLanguage"
      },
      "codeTheme": {
        "$ref": "#/components/schemas/CodeThemeId"
      },
      "codeWrap": {
        "type": "boolean"
      },
      "collabRound": {
        "type": "string"
      },
      "colorPreset": {
        "type": "string"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "conceptAnim": {
        "$ref": "#/components/schemas/ConceptAnim"
      },
      "conceptAnimRepeat": {
        "type": "boolean"
      },
      "conceptAnimSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "conceptRows": {
        "items": {
          "$ref": "#/components/schemas/ConceptRow"
        },
        "type": "array"
      },
      "decisionDate": {
        "type": "string"
      },
      "decisionDrivers": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "decisionStatus": {
        "$ref": "#/components/schemas/DecisionStatus"
      },
      "entityFields": {
        "items": {
          "$ref": "#/components/schemas/EntityField"
        },
        "type": "array"
      },
      "fillColor": {
        "type": "string"
      },
      "fillSwatch": {
        "$ref": "#/components/schemas/QuickSwatchSlot"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "fixedSize": {
        "type": "boolean"
      },
      "flowDirection": {
        "$ref": "#/components/schemas/FlowchartDirection"
      },
      "flowLaneId": {
        "$ref": "#/components/schemas/ElementId"
      },
      "flowchartId": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "headerFill": {
        "type": "string"
      },
      "headerSize": {
        "type": "number"
      },
      "height": {
        "type": "number"
      },
      "hubSpokes": {
        "type": "boolean"
      },
      "iconAnimation": {
        "$ref": "#/components/schemas/IconAnimation"
      },
      "iconAnimationRepeat": {
        "type": "boolean"
      },
      "iconAnimationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "iconId": {
        "type": "string"
      },
      "iconPosition": {
        "$ref": "#/components/schemas/IconPosition"
      },
      "iconSize": {
        "$ref": "#/components/schemas/IconSize"
      },
      "iconWeight": {
        "$ref": "#/components/schemas/IconWeight"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "keyMeanings": {
        "additionalProperties": {
          "type": "string"
        },
        "type": "object"
      },
      "keyRows": {
        "items": {
          "$ref": "#/components/schemas/KeyRow"
        },
        "type": "array"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "legendItems": {
        "items": {
          "$ref": "#/components/schemas/LegendItem"
        },
        "type": "array"
      },
      "lineCategories": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "lineSeries": {
        "items": {
          "$ref": "#/components/schemas/LineSeries"
        },
        "type": "array"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "marker": {
        "$ref": "#/components/schemas/ShapeMarker"
      },
      "markerSize": {
        "$ref": "#/components/schemas/TextSizePreset"
      },
      "mindFlow": {
        "$ref": "#/components/schemas/MindFlow"
      },
      "mindLook": {
        "$ref": "#/components/schemas/MindLook"
      },
      "mindParentId": {
        "$ref": "#/components/schemas/ElementId"
      },
      "mindSpacing": {
        "$ref": "#/components/schemas/MindSpacing"
      },
      "navLinks": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "pageSubtitle": {
        "type": "string"
      },
      "pageTitle": {
        "type": "string"
      },
      "penColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "penTextColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "pickerDrawn": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "pickerOptions": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "pickerRemoveDrawn": {
        "type": "boolean"
      },
      "pickerResult": {
        "type": "string"
      },
      "pickerRolledAt": {
        "type": "number"
      },
      "pickerSource": {
        "$ref": "#/components/schemas/PickerSource"
      },
      "pieAnim": {
        "$ref": "#/components/schemas/PieAnim"
      },
      "pieAnimRepeat": {
        "type": "boolean"
      },
      "pieAnimSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "pieSlices": {
        "items": {
          "$ref": "#/components/schemas/PieSlice"
        },
        "type": "array"
      },
      "planBoard": {
        "$ref": "#/components/schemas/PlanBoardSetup"
      },
      "planCard": {
        "$ref": "#/components/schemas/PlanCardRef"
      },
      "planSheet": {
        "$ref": "#/components/schemas/PlanSheetRef"
      },
      "planView": {
        "$ref": "#/components/schemas/PlanViewRef"
      },
      "pointerAnchor": {
        "$ref": "#/components/schemas/Anchor"
      },
      "pointerTip": {
        "additionalProperties": false,
        "properties": {
          "x": {
            "type": "number"
          },
          "y": {
            "type": "number"
          }
        },
        "required": [
          "x",
          "y"
        ],
        "type": "object"
      },
      "portalTarget": {
        "$ref": "#/components/schemas/ElementId"
      },
      "processSteps": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "progress": {
        "type": "number"
      },
      "progressAnim": {
        "$ref": "#/components/schemas/ProgressAnim"
      },
      "progressAnimRepeat": {
        "type": "boolean"
      },
      "progressAnimSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "pyramidVariant": {
        "$ref": "#/components/schemas/PyramidVariant"
      },
      "railCount": {
        "type": "number"
      },
      "railLabels": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "rating": {
        "type": "number"
      },
      "ratingAnim": {
        "$ref": "#/components/schemas/RatingAnim"
      },
      "ratingAnimRepeat": {
        "type": "boolean"
      },
      "ratingAnimSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "responses": {
        "items": {
          "$ref": "#/components/schemas/ParticipantResponse"
        },
        "type": "array"
      },
      "richText": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "rotation": {
        "type": "number"
      },
      "sankeyAlign": {
        "$ref": "#/components/schemas/SankeyAlign"
      },
      "sankeyAnim": {
        "$ref": "#/components/schemas/SankeyAnim"
      },
      "sankeyAnimRepeat": {
        "type": "boolean"
      },
      "sankeyAnimSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "sankeyFlows": {
        "items": {
          "$ref": "#/components/schemas/SankeyFlow"
        },
        "type": "array"
      },
      "sankeyLeftover": {
        "$ref": "#/components/schemas/SankeyLeftover"
      },
      "sankeyLeftoverName": {
        "type": "string"
      },
      "sankeyLinkColor": {
        "$ref": "#/components/schemas/SankeyLinkColor"
      },
      "sankeyNodes": {
        "items": {
          "$ref": "#/components/schemas/SankeyNodeStyle"
        },
        "type": "array"
      },
      "sankeyUnit": {
        "type": "string"
      },
      "sankeyValueLabel": {
        "$ref": "#/components/schemas/SankeyValueLabel"
      },
      "sequenceAnim": {
        "const": "play",
        "type": "string"
      },
      "sequenceAnimRepeat": {
        "type": "boolean"
      },
      "sequenceAnimSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "sequenceMessages": {
        "items": {
          "$ref": "#/components/schemas/SequenceElementMessage"
        },
        "type": "array"
      },
      "sequenceNumbered": {
        "type": "boolean"
      },
      "sequenceParticipants": {
        "items": {
          "$ref": "#/components/schemas/SequenceElementParticipant"
        },
        "type": "array"
      },
      "session": {
        "$ref": "#/components/schemas/SessionButtonConfig"
      },
      "shadow": {
        "$ref": "#/components/schemas/ElementShadow"
      },
      "shape": {
        "$ref": "#/components/schemas/ShapeKind"
      },
      "sheetAnchor": {
        "$ref": "#/components/schemas/SheetAnchor"
      },
      "stackAlign": {
        "$ref": "#/components/schemas/StackAlign"
      },
      "stackColumns": {
        "type": "number"
      },
      "stackDirection": {
        "$ref": "#/components/schemas/StackDirection"
      },
      "stackGap": {
        "type": "number"
      },
      "stackPadding": {
        "type": "number"
      },
      "stats": {
        "items": {
          "$ref": "#/components/schemas/StatItem"
        },
        "type": "array"
      },
      "stickerId": {
        "type": "string"
      },
      "strokeColor": {
        "type": "string"
      },
      "strokeStyle": {
        "$ref": "#/components/schemas/BorderStyle"
      },
      "strokeSwatch": {
        "$ref": "#/components/schemas/QuickSwatchSlot"
      },
      "strokeWidth": {
        "$ref": "#/components/schemas/BorderStroke"
      },
      "tags": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "themeLockFill": {
        "type": "boolean"
      },
      "titleOrientation": {
        "const": "upright",
        "type": "string"
      },
      "type": {
        "const": "shape",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "windowTabId": {
        "type": "string"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "shape",
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "ShapeKind": {
    "enum": [
      "square",
      "circle",
      "diamond",
      "cylinder",
      "parallelogram",
      "hexagon",
      "document",
      "page",
      "mind-node",
      "lane",
      "entity",
      "banner",
      "callout",
      "card",
      "badge",
      "step",
      "pointer-note",
      "diagram-key",
      "stack",
      "sequence",
      "boundary",
      "layer-stack",
      "pyramid",
      "cycle",
      "hub",
      "onion",
      "chevrons",
      "stat-row",
      "process",
      "site-header",
      "portal",
      "tab-window",
      "session-button",
      "picker",
      "comment-pin",
      "action-card",
      "temperature",
      "decision",
      "stadium",
      "actor",
      "final-state",
      "cloud",
      "triangle",
      "trapezoid",
      "star",
      "speech-bubble",
      "frame",
      "browser",
      "monitor",
      "laptop",
      "phone",
      "tablet",
      "foldable",
      "smartwatch",
      "progress-bar",
      "progress-ring",
      "timeline-rail",
      "rating",
      "pie-chart",
      "bar-chart",
      "line-chart",
      "code-block",
      "checklist",
      "legend",
      "sankey",
      "icon",
      "sticker",
      "plan-board",
      "plan-card",
      "plan-view",
      "plan-sheet"
    ],
    "type": "string"
  },
  "ShapeMarker": {
    "enum": [
      "green-circle",
      "orange-circle",
      "red-circle",
      "checkbox-unchecked",
      "checkbox-checked"
    ],
    "type": "string"
  },
  "ShareLink": {
    "additionalProperties": false,
    "properties": {
      "code": {
        "type": "string"
      },
      "createdAt": {
        "type": "number"
      },
      "expiresAt": {
        "type": [
          "number",
          "null"
        ]
      },
      "expiry": {
        "$ref": "#/components/schemas/ShareLinkExpiry"
      },
      "projectId": {
        "type": "string"
      },
      "role": {
        "$ref": "#/components/schemas/ShareRole"
      },
      "tabId": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "code",
      "projectId",
      "role",
      "createdAt",
      "expiry",
      "expiresAt",
      "tabId"
    ],
    "type": "object"
  },
  "ShareLinkExpiry": {
    "enum": [
      "never",
      "week",
      "month",
      "sixMonths"
    ],
    "type": "string"
  },
  "ShareRole": {
    "$ref": "#/components/schemas/AccessLevel"
  },
  "SharedTabsSummary": {
    "additionalProperties": false,
    "properties": {
      "projects": {
        "type": "number"
      },
      "tabs": {
        "type": "number"
      }
    },
    "required": [
      "tabs",
      "projects"
    ],
    "type": "object"
  },
  "SharedWithItem": {
    "additionalProperties": false,
    "properties": {
      "empty": {
        "type": "boolean"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "ownerColor": {
        "type": [
          "string",
          "null"
        ]
      },
      "ownerName": {
        "type": [
          "string",
          "null"
        ]
      },
      "role": {
        "$ref": "#/components/schemas/ShareRole"
      },
      "savedAt": {
        "type": "number"
      },
      "shareCode": {
        "type": "string"
      },
      "tabId": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "id",
      "name",
      "savedAt",
      "role",
      "shareCode",
      "tabId",
      "ownerName",
      "ownerColor",
      "empty"
    ],
    "type": "object"
  },
  "SheetAnchor": {
    "additionalProperties": false,
    "properties": {
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "x",
      "y"
    ],
    "type": "object"
  },
  "SheetCellDto": {
    "$ref": "#/components/schemas/SheetCellJson"
  },
  "SheetCellJson": {
    "additionalProperties": false,
    "properties": {
      "c": {
        "type": "string"
      },
      "f": {
        "$ref": "#/components/schemas/CellFormat"
      },
      "i": {
        "$ref": "#/components/schemas/CellInput"
      },
      "r": {
        "type": "string"
      }
    },
    "required": [
      "r",
      "c"
    ],
    "type": "object"
  },
  "SheetCreateRequest": {
    "additionalProperties": false,
    "properties": {
      "cells": {
        "items": {
          "$ref": "#/components/schemas/SheetCellDto"
        },
        "type": "array"
      },
      "copyOf": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "layout": {
        "$ref": "#/components/schemas/SheetLayout"
      },
      "restore": {
        "const": true,
        "type": "boolean"
      },
      "tabId": {
        "type": "string"
      },
      "title": {
        "type": "string"
      }
    },
    "required": [
      "tabId",
      "title"
    ],
    "type": "object"
  },
  "SheetDto": {
    "$ref": "#/components/schemas/SheetJson"
  },
  "SheetFilter": {
    "additionalProperties": false,
    "properties": {
      "c1": {
        "type": "string"
      },
      "c2": {
        "type": "string"
      },
      "conds": {
        "additionalProperties": {
          "$ref": "#/components/schemas/FilterCondition"
        },
        "type": "object"
      },
      "r1": {
        "type": "string"
      },
      "r2": {
        "type": "string"
      }
    },
    "required": [
      "c1",
      "c2",
      "conds",
      "r1",
      "r2"
    ],
    "type": "object"
  },
  "SheetFixedColumn": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "header": {
            "type": "string"
          },
          "id": {
            "type": "string"
          },
          "value": {
            "type": [
              "string",
              "number"
            ]
          }
        },
        "required": [
          "header",
          "id",
          "value"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "header": {
            "type": "string"
          },
          "id": {
            "type": "string"
          },
          "submitted": {
            "$ref": "#/components/schemas/SubmittedDay"
          }
        },
        "required": [
          "header",
          "id",
          "submitted"
        ],
        "type": "object"
      }
    ]
  },
  "SheetJson": {
    "additionalProperties": false,
    "properties": {
      "cells": {
        "items": {
          "$ref": "#/components/schemas/SheetCellJson"
        },
        "type": "array"
      },
      "createdAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "layout": {
        "$ref": "#/components/schemas/SheetLayout"
      },
      "rev": {
        "type": "number"
      },
      "tabId": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      },
      "updatedBy": {
        "$ref": "#/components/schemas/SheetPerson"
      }
    },
    "required": [
      "id",
      "tabId",
      "title",
      "layout",
      "cells",
      "rev",
      "createdAt",
      "updatedAt",
      "updatedBy"
    ],
    "type": "object"
  },
  "SheetLayout": {
    "additionalProperties": false,
    "properties": {
      "cardTables": {
        "items": {
          "$ref": "#/components/schemas/CardTable"
        },
        "type": "array"
      },
      "colSize": {
        "additionalProperties": {
          "type": "number"
        },
        "type": "object"
      },
      "colWidth": {
        "type": "number"
      },
      "cols": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "filter": {
        "$ref": "#/components/schemas/SheetFilter"
      },
      "formatRules": {
        "items": {
          "$ref": "#/components/schemas/FormatRule"
        },
        "type": "array"
      },
      "frozenCols": {
        "type": "number"
      },
      "frozenRows": {
        "type": "number"
      },
      "hiddenCols": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "hiddenRows": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "merges": {
        "items": {
          "$ref": "#/components/schemas/IdRange"
        },
        "type": "array"
      },
      "names": {
        "items": {
          "$ref": "#/components/schemas/RangeName"
        },
        "type": "array"
      },
      "rowHeight": {
        "type": "number"
      },
      "rowSize": {
        "additionalProperties": {
          "type": "number"
        },
        "type": "object"
      },
      "rows": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "rules": {
        "items": {
          "$ref": "#/components/schemas/ValidationRule"
        },
        "type": "array"
      },
      "setupPending": {
        "const": true,
        "type": "boolean"
      },
      "showGrid": {
        "const": false,
        "type": "boolean"
      },
      "showHeaders": {
        "const": false,
        "type": "boolean"
      }
    },
    "required": [
      "rows",
      "cols"
    ],
    "type": "object"
  },
  "SheetMetricCell": {
    "additionalProperties": false,
    "properties": {
      "c": {
        "type": "string"
      },
      "r": {
        "type": "string"
      }
    },
    "required": [
      "r",
      "c"
    ],
    "type": "object"
  },
  "SheetMetricContent": {
    "additionalProperties": false,
    "properties": {
      "cell": {
        "$ref": "#/components/schemas/SheetMetricCell"
      },
      "col": {
        "type": "string"
      },
      "metric": {
        "$ref": "#/components/schemas/SheetMetricKind"
      },
      "name": {
        "type": "string"
      },
      "sheetId": {
        "type": "string"
      },
      "stat": {
        "$ref": "#/components/schemas/SheetMetricStat"
      },
      "target": {
        "$ref": "#/components/schemas/SheetMetricCell"
      },
      "type": {
        "const": "sheet-metric",
        "type": "string"
      }
    },
    "required": [
      "type",
      "metric",
      "sheetId"
    ],
    "type": "object"
  },
  "SheetMetricKind": {
    "enum": [
      "figure",
      "summary",
      "trend"
    ],
    "type": "string"
  },
  "SheetMetricStat": {
    "enum": [
      "sum",
      "average",
      "min",
      "max",
      "count"
    ],
    "type": "string"
  },
  "SheetPerson": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "color"
    ],
    "type": "object"
  },
  "SheetResponse": {
    "additionalProperties": false,
    "properties": {
      "sheet": {
        "$ref": "#/components/schemas/SheetDto"
      }
    },
    "required": [
      "sheet"
    ],
    "type": "object"
  },
  "SheetWrite": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "cells": {
            "items": {
              "$ref": "#/components/schemas/CellChange"
            },
            "type": "array"
          },
          "kind": {
            "const": "cells",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "cells"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "cells": {
            "items": {
              "$ref": "#/components/schemas/CellChange"
            },
            "type": "array"
          },
          "changes": {
            "items": {
              "$ref": "#/components/schemas/LayoutChange"
            },
            "type": "array"
          },
          "kind": {
            "const": "layout",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "changes"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "title",
            "type": "string"
          },
          "title": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "title"
        ],
        "type": "object"
      }
    ]
  },
  "SheetWriteRequest": {
    "additionalProperties": false,
    "properties": {
      "unchecked": {
        "type": "boolean"
      },
      "undo": {
        "type": "boolean"
      },
      "wid": {
        "type": "string"
      },
      "write": {
        "$ref": "#/components/schemas/SheetWrite"
      }
    },
    "required": [
      "write"
    ],
    "type": "object"
  },
  "SheetWriteResponse": {
    "additionalProperties": false,
    "properties": {
      "applied": {
        "$ref": "#/components/schemas/SheetWrite"
      },
      "cells": {
        "items": {
          "$ref": "#/components/schemas/SheetCellDto"
        },
        "type": "array"
      },
      "rev": {
        "type": "number"
      }
    },
    "required": [
      "applied",
      "rev",
      "cells"
    ],
    "type": "object"
  },
  "SheetsResponse": {
    "additionalProperties": false,
    "properties": {
      "sheets": {
        "items": {
          "$ref": "#/components/schemas/SheetDto"
        },
        "type": "array"
      }
    },
    "required": [
      "sheets"
    ],
    "type": "object"
  },
  "ShowSelectedView": {
    "additionalProperties": false,
    "properties": {
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "selected": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "container": {
              "anyOf": [
                {
                  "additionalProperties": false,
                  "properties": {
                    "kind": {
                      "type": "string"
                    },
                    "label": {
                      "type": [
                        "string",
                        "null"
                      ]
                    },
                    "ref": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "ref",
                    "kind",
                    "label"
                  ],
                  "type": "object"
                },
                {
                  "type": "null"
                }
              ]
            },
            "fields": {
              "additionalProperties": {},
              "type": "object"
            },
            "incoming": {
              "items": {
                "$ref": "#/components/schemas/ViewEdgeJson"
              },
              "type": "array"
            },
            "kind": {
              "type": "string"
            },
            "omitted": {
              "items": {
                "type": "string"
              },
              "type": "array"
            },
            "outgoing": {
              "items": {
                "$ref": "#/components/schemas/ViewEdgeJson"
              },
              "type": "array"
            },
            "ref": {
              "type": "string"
            }
          },
          "required": [
            "ref",
            "kind",
            "container",
            "fields",
            "incoming",
            "outgoing",
            "omitted"
          ],
          "type": "object"
        },
        "type": "array"
      }
    },
    "required": [
      "header",
      "selected"
    ],
    "type": "object"
  },
  "ShowView": {
    "additionalProperties": false,
    "properties": {
      "container": {
        "anyOf": [
          {
            "additionalProperties": false,
            "properties": {
              "kind": {
                "type": "string"
              },
              "label": {
                "type": [
                  "string",
                  "null"
                ]
              },
              "ref": {
                "type": "string"
              }
            },
            "required": [
              "ref",
              "kind",
              "label"
            ],
            "type": "object"
          },
          {
            "type": "null"
          }
        ]
      },
      "fields": {
        "additionalProperties": {},
        "type": "object"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "incoming": {
        "items": {
          "$ref": "#/components/schemas/ViewEdgeJson"
        },
        "type": "array"
      },
      "kind": {
        "type": "string"
      },
      "omitted": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "outgoing": {
        "items": {
          "$ref": "#/components/schemas/ViewEdgeJson"
        },
        "type": "array"
      },
      "ref": {
        "type": "string"
      }
    },
    "required": [
      "header",
      "ref",
      "kind",
      "container",
      "fields",
      "incoming",
      "outgoing",
      "omitted"
    ],
    "type": "object"
  },
  "SpacePostStep": {
    "additionalProperties": false,
    "properties": {
      "kind": {
        "const": "space_post",
        "type": "string"
      },
      "spaceTab": {
        "type": "string"
      },
      "target": {
        "$ref": "#/components/schemas/CrossAppTarget"
      },
      "text": {
        "type": "string"
      }
    },
    "required": [
      "kind",
      "target",
      "spaceTab",
      "text"
    ],
    "type": "object"
  },
  "StackAlign": {
    "enum": [
      "start",
      "center",
      "end"
    ],
    "type": "string"
  },
  "StackDirection": {
    "enum": [
      "row",
      "column",
      "grid"
    ],
    "type": "string"
  },
  "StandupPersonOrder": {
    "enum": [
      "alphabetical",
      "shuffled"
    ],
    "type": "string"
  },
  "StarterId": {
    "enum": [
      "blank",
      "bug-report",
      "feedback",
      "feature-request",
      "rsvp",
      "job-application",
      "contact"
    ],
    "type": "string"
  },
  "StatItem": {
    "additionalProperties": false,
    "properties": {
      "caption": {
        "type": "string"
      },
      "value": {
        "type": "string"
      }
    },
    "required": [
      "value",
      "caption"
    ],
    "type": "object"
  },
  "StickyElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "addedBy": {
        "type": "string"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "fillColor": {
        "type": "string"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "fixedSize": {
        "type": "boolean"
      },
      "font": {
        "type": "string"
      },
      "headerFill": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "penTextColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "richText": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "rotation": {
        "type": "number"
      },
      "shadow": {
        "$ref": "#/components/schemas/ElementShadow"
      },
      "strokeColor": {
        "type": "string"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "sticky",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "StoredFormula": {
    "additionalProperties": false,
    "properties": {
      "r": {
        "items": {
          "$ref": "#/components/schemas/StoredRef"
        },
        "type": "array"
      },
      "t": {
        "type": "string"
      }
    },
    "required": [
      "t",
      "r"
    ],
    "type": "object"
  },
  "StoredRef": {
    "additionalProperties": false,
    "properties": {
      "a": {
        "type": "number"
      },
      "c1": {
        "type": "string"
      },
      "c2": {
        "type": "string"
      },
      "open": {
        "enum": [
          "r",
          "c"
        ],
        "type": "string"
      },
      "p": {
        "items": {
          "type": "number"
        },
        "maxItems": 4,
        "minItems": 4,
        "type": "array"
      },
      "r1": {
        "type": "string"
      },
      "r2": {
        "type": "string"
      },
      "s": {
        "type": "string"
      },
      "spill": {
        "const": true,
        "type": "boolean"
      },
      "st": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "SubmittedDay": {
    "additionalProperties": false,
    "properties": {
      "days": {
        "type": "number"
      },
      "tz": {
        "type": "string"
      }
    },
    "required": [
      "days"
    ],
    "type": "object"
  },
  "SwimlaneBy": {
    "enum": [
      "none",
      "assignee",
      "type",
      "priority",
      "status",
      "field"
    ],
    "type": "string"
  },
  "Tab": {
    "additionalProperties": false,
    "properties": {
      "backgroundAnimationSpeed": {
        "type": "number"
      },
      "backgroundColor": {
        "type": "string"
      },
      "backgroundOpacity": {
        "type": "number"
      },
      "backgroundPattern": {
        "$ref": "#/components/schemas/BackgroundPattern"
      },
      "backgroundPatternScale": {
        "type": "number"
      },
      "customColours": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "dashboard": {
        "$ref": "#/components/schemas/DashboardLayout"
      },
      "defaultTextSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "elements": {
        "items": {
          "$ref": "#/components/schemas/Element"
        },
        "type": "array"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "folder": {
        "type": "string"
      },
      "folderColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "form": {
        "$ref": "#/components/schemas/FormDefinition"
      },
      "id": {
        "$ref": "#/components/schemas/TabId"
      },
      "kind": {
        "$ref": "#/components/schemas/TabKind"
      },
      "layers": {
        "items": {
          "$ref": "#/components/schemas/Layer"
        },
        "type": "array"
      },
      "locked": {
        "type": "boolean"
      },
      "name": {
        "type": "string"
      },
      "patternColor": {
        "type": "string"
      },
      "session": {
        "$ref": "#/components/schemas/SessionTabState"
      },
      "tagColours": {
        "items": {
          "$ref": "#/components/schemas/TagColour"
        },
        "type": "array"
      },
      "targetName": {
        "type": "string"
      },
      "templateChosen": {
        "type": "boolean"
      },
      "theme": {
        "type": "string"
      },
      "timer": {
        "$ref": "#/components/schemas/TabTimer"
      },
      "vote": {
        "$ref": "#/components/schemas/TabVote"
      }
    },
    "required": [
      "id",
      "name",
      "elements"
    ],
    "type": "object"
  },
  "TabConnectionApp": {
    "enum": [
      "livediagram",
      "liveplanner",
      "livedocuments",
      "livedesign",
      "livehuddle",
      "liveknowledge"
    ],
    "type": "string"
  },
  "TabConnectionWire": {
    "additionalProperties": false,
    "properties": {
      "app": {
        "$ref": "#/components/schemas/TabConnectionApp"
      },
      "id": {
        "type": "string"
      },
      "itemId": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "app",
      "itemId"
    ],
    "type": "object"
  },
  "TabId": {
    "type": "string"
  },
  "TabKind": {
    "enum": [
      "diagram",
      "board",
      "sheet",
      "dashboard",
      "form",
      "session"
    ],
    "type": "string"
  },
  "TabRecord": {
    "additionalProperties": false,
    "properties": {
      "backgroundAnimationSpeed": {
        "type": "number"
      },
      "backgroundColor": {
        "type": "string"
      },
      "backgroundOpacity": {
        "type": "number"
      },
      "backgroundPattern": {
        "$ref": "#/components/schemas/BackgroundPattern"
      },
      "backgroundPatternScale": {
        "type": "number"
      },
      "connection": {
        "$ref": "#/components/schemas/TabConnectionWire"
      },
      "customColours": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "dashboard": {
        "$ref": "#/components/schemas/DashboardLayout"
      },
      "defaultTextSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "elements": {
        "items": {
          "$ref": "#/components/schemas/Element"
        },
        "type": "array"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "folder": {
        "type": "string"
      },
      "folderColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "form": {
        "$ref": "#/components/schemas/FormDefinition"
      },
      "id": {
        "$ref": "#/components/schemas/TabId"
      },
      "kind": {
        "$ref": "#/components/schemas/TabKind"
      },
      "layers": {
        "items": {
          "$ref": "#/components/schemas/Layer"
        },
        "type": "array"
      },
      "locked": {
        "type": "boolean"
      },
      "name": {
        "type": "string"
      },
      "orderIndex": {
        "type": "number"
      },
      "patternColor": {
        "type": "string"
      },
      "projectId": {
        "type": "string"
      },
      "rev": {
        "type": "number"
      },
      "session": {
        "$ref": "#/components/schemas/SessionTabState"
      },
      "tagColours": {
        "items": {
          "$ref": "#/components/schemas/TagColour"
        },
        "type": "array"
      },
      "targetName": {
        "type": "string"
      },
      "templateChosen": {
        "type": "boolean"
      },
      "theme": {
        "type": "string"
      },
      "timer": {
        "$ref": "#/components/schemas/TabTimer"
      },
      "updatedAt": {
        "type": "number"
      },
      "vote": {
        "$ref": "#/components/schemas/TabVote"
      }
    },
    "required": [
      "elements",
      "id",
      "name",
      "orderIndex",
      "projectId",
      "rev",
      "updatedAt"
    ],
    "type": "object"
  },
  "TabSummary": {
    "additionalProperties": false,
    "properties": {
      "connection": {
        "$ref": "#/components/schemas/TabConnectionWire"
      },
      "folder": {
        "type": "string"
      },
      "folderColor": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "orderIndex": {
        "type": "number"
      },
      "outOfScope": {
        "const": true,
        "type": "boolean"
      },
      "projectId": {
        "type": "string"
      },
      "targetName": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "projectId",
      "name",
      "orderIndex",
      "updatedAt"
    ],
    "type": "object"
  },
  "TabTimer": {
    "additionalProperties": false,
    "properties": {
      "anchorAt": {
        "type": "number"
      },
      "durationMs": {
        "type": "number"
      },
      "frozenMs": {
        "type": "number"
      },
      "mode": {
        "$ref": "#/components/schemas/TimerMode"
      },
      "running": {
        "type": "boolean"
      },
      "startedAt": {
        "type": "number"
      }
    },
    "required": [
      "mode",
      "running"
    ],
    "type": "object"
  },
  "TabVote": {
    "additionalProperties": false,
    "properties": {
      "active": {
        "type": "boolean"
      },
      "hideCounts": {
        "type": "boolean"
      },
      "hideCursors": {
        "type": "boolean"
      },
      "onePerElement": {
        "type": "boolean"
      },
      "revealed": {
        "type": "boolean"
      },
      "reviewIndex": {
        "type": "number"
      },
      "round": {
        "type": "string"
      },
      "startedBy": {
        "type": "string"
      },
      "voteField": {
        "type": "string"
      },
      "voteLayerId": {
        "type": "string"
      },
      "votes": {
        "additionalProperties": {
          "items": {
            "type": "string"
          },
          "type": "array"
        },
        "type": "object"
      },
      "votesPerPerson": {
        "type": "number"
      }
    },
    "required": [
      "active",
      "revealed",
      "votesPerPerson",
      "votes"
    ],
    "type": "object"
  },
  "TableCellStyle": {
    "additionalProperties": false,
    "properties": {
      "alignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "bg": {
        "type": "string"
      },
      "bold": {
        "type": "boolean"
      },
      "italic": {
        "type": "boolean"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "textColor": {
        "type": "string"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "underline": {
        "type": "boolean"
      }
    },
    "type": "object"
  },
  "TableElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "cellStyles": {
        "items": {
          "items": {
            "anyOf": [
              {
                "$ref": "#/components/schemas/TableCellStyle"
              },
              {
                "type": "null"
              }
            ]
          },
          "type": "array"
        },
        "type": "array"
      },
      "cells": {
        "items": {
          "items": {
            "type": "string"
          },
          "type": "array"
        },
        "type": "array"
      },
      "colWidths": {
        "items": {
          "type": [
            "number",
            "null"
          ]
        },
        "type": "array"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "fillColor": {
        "type": "string"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "font": {
        "type": "string"
      },
      "headerColumn": {
        "type": "boolean"
      },
      "headerFill": {
        "type": "string"
      },
      "headerRow": {
        "type": "boolean"
      },
      "headerTextColor": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "rotation": {
        "type": "number"
      },
      "rowHeights": {
        "items": {
          "type": [
            "number",
            "null"
          ]
        },
        "type": "array"
      },
      "strokeColor": {
        "type": "string"
      },
      "strokeStyle": {
        "$ref": "#/components/schemas/BorderStyle"
      },
      "strokeWidth": {
        "$ref": "#/components/schemas/BorderStroke"
      },
      "tablePreset": {
        "type": "string"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "table",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      },
      "zebra": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height",
      "cells"
    ],
    "type": "object"
  },
  "TagColour": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "tag": {
        "type": "string"
      }
    },
    "required": [
      "tag",
      "color"
    ],
    "type": "object"
  },
  "Team": {
    "additionalProperties": false,
    "properties": {
      "createdAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "organisation": {
        "type": [
          "string",
          "null"
        ]
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "name",
      "organisation",
      "createdAt",
      "updatedAt"
    ],
    "type": "object"
  },
  "TeamInvite": {
    "additionalProperties": false,
    "properties": {
      "invitedAt": {
        "type": "number"
      },
      "memberCount": {
        "type": "number"
      },
      "memberId": {
        "type": "string"
      },
      "team": {
        "$ref": "#/components/schemas/Team"
      }
    },
    "required": [
      "memberId",
      "team",
      "memberCount",
      "invitedAt"
    ],
    "type": "object"
  },
  "TeamInviteDecline": {
    "additionalProperties": false,
    "properties": {
      "status": {
        "$ref": "#/components/schemas/TeamMemberStatus"
      },
      "teamName": {
        "type": "string"
      }
    },
    "required": [
      "teamName",
      "status"
    ],
    "type": "object"
  },
  "TeamInviteLink": {
    "additionalProperties": false,
    "properties": {
      "expiresAt": {
        "type": "number"
      },
      "token": {
        "type": "string"
      }
    },
    "required": [
      "token",
      "expiresAt"
    ],
    "type": "object"
  },
  "TeamInviteLinkInfo": {
    "additionalProperties": false,
    "properties": {
      "alreadyMember": {
        "type": "boolean"
      },
      "memberCount": {
        "type": "number"
      },
      "team": {
        "$ref": "#/components/schemas/Team"
      }
    },
    "required": [
      "team",
      "memberCount",
      "alreadyMember"
    ],
    "type": "object"
  },
  "TeamListItem": {
    "additionalProperties": false,
    "properties": {
      "createdAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "memberCount": {
        "type": "number"
      },
      "myRole": {
        "$ref": "#/components/schemas/TeamRole"
      },
      "name": {
        "type": "string"
      },
      "organisation": {
        "type": [
          "string",
          "null"
        ]
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "createdAt",
      "id",
      "memberCount",
      "myRole",
      "name",
      "organisation",
      "updatedAt"
    ],
    "type": "object"
  },
  "TeamMember": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": [
          "string",
          "null"
        ]
      },
      "createdAt": {
        "type": "number"
      },
      "email": {
        "type": [
          "string",
          "null"
        ]
      },
      "id": {
        "type": "string"
      },
      "invitedByName": {
        "type": [
          "string",
          "null"
        ]
      },
      "name": {
        "type": [
          "string",
          "null"
        ]
      },
      "role": {
        "$ref": "#/components/schemas/TeamRole"
      },
      "sentAt": {
        "type": [
          "number",
          "null"
        ]
      },
      "status": {
        "$ref": "#/components/schemas/TeamMemberStatus"
      },
      "teamId": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      },
      "userId": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "id",
      "teamId",
      "userId",
      "email",
      "role",
      "status",
      "name",
      "createdAt",
      "updatedAt"
    ],
    "type": "object"
  },
  "TeamMemberStatus": {
    "enum": [
      "invited",
      "joined",
      "declined",
      "expired"
    ],
    "type": "string"
  },
  "TeamRole": {
    "enum": [
      "admin",
      "member"
    ],
    "type": "string"
  },
  "TemplateCatalogueResponse": {
    "additionalProperties": false,
    "properties": {
      "categories": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "description": {
              "type": "string"
            },
            "id": {
              "type": "string"
            },
            "label": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "label",
            "description"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "templates": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "category": {
              "type": "string"
            },
            "description": {
              "type": "string"
            },
            "kind": {
              "type": "string"
            },
            "title": {
              "type": "string"
            }
          },
          "required": [
            "kind",
            "title",
            "description",
            "category"
          ],
          "type": "object"
        },
        "type": "array"
      }
    },
    "required": [
      "categories",
      "templates"
    ],
    "type": "object"
  },
  "TemplateFamily": {
    "enum": [
      "retrospective",
      "kanban"
    ],
    "type": "string"
  },
  "TextAlignX": {
    "enum": [
      "left",
      "center",
      "right"
    ],
    "type": "string"
  },
  "TextAlignY": {
    "enum": [
      "top",
      "middle",
      "bottom"
    ],
    "type": "string"
  },
  "TextElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "addedBy": {
        "type": "string"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "fillColor": {
        "type": "string"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "font": {
        "type": "string"
      },
      "headerFill": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "penTextColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "richText": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "rotation": {
        "type": "number"
      },
      "sizing": {
        "$ref": "#/components/schemas/TextSizing"
      },
      "strokeColor": {
        "type": "string"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textScale": {
        "type": "number"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textSwatch": {
        "$ref": "#/components/schemas/QuickSwatchSlot"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "text",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "TextOp": {
    "enum": [
      "contains",
      "notContains",
      "exactly",
      "email",
      "url"
    ],
    "type": "string"
  },
  "TextRun": {
    "additionalProperties": false,
    "properties": {
      "bold": {
        "type": "boolean"
      },
      "color": {
        "type": "string"
      },
      "gradient": {
        "type": "string"
      },
      "heading": {
        "$ref": "#/components/schemas/RunHeading"
      },
      "highlight": {
        "type": "string"
      },
      "italic": {
        "type": "boolean"
      },
      "link": {
        "type": "string"
      },
      "muted": {
        "type": "boolean"
      },
      "size": {
        "$ref": "#/components/schemas/RunSize"
      },
      "strikethrough": {
        "type": "boolean"
      },
      "text": {
        "type": "string"
      },
      "underline": {
        "type": "boolean"
      }
    },
    "required": [
      "text"
    ],
    "type": "object"
  },
  "TextSize": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/TextSizePreset"
      },
      {
        "type": "number"
      }
    ]
  },
  "TextSizePreset": {
    "enum": [
      "scale",
      "sm",
      "md",
      "lg"
    ],
    "type": "string"
  },
  "TextSizing": {
    "enum": [
      "fit",
      "wrap"
    ],
    "type": "string"
  },
  "ThreadPerson": {
    "additionalProperties": false,
    "description": "Who started a thread: their name and colour, and (to themselves alone) their owner id.",
    "properties": {
      "authorId": {
        "type": "string"
      },
      "color": {
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "name",
      "color"
    ],
    "type": "object"
  },
  "TierOwner": {
    "description": "The owner whose tier an item runs on: `p:<account id>` or `t:<team id>`, as the subscription service names one.",
    "type": "string"
  },
  "TimerMode": {
    "enum": [
      "countdown",
      "stopwatch"
    ],
    "type": "string"
  },
  "TrashReason": {
    "enum": [
      "deleted",
      "empty"
    ],
    "type": "string"
  },
  "TrashedProject": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "purgeAt": {
        "type": "number"
      },
      "reason": {
        "$ref": "#/components/schemas/TrashReason"
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      },
      "teamName": {
        "type": [
          "string",
          "null"
        ]
      },
      "trashedAt": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "name",
      "teamId",
      "teamName",
      "trashedAt",
      "purgeAt",
      "reason"
    ],
    "type": "object"
  },
  "ValidationKind": {
    "enum": [
      "list",
      "range",
      "check",
      "num",
      "date",
      "text"
    ],
    "type": "string"
  },
  "ValidationRule": {
    "additionalProperties": false,
    "properties": {
      "a": {
        "type": [
          "number",
          "string"
        ]
      },
      "b": {
        "type": "number"
      },
      "c1": {
        "type": "string"
      },
      "c2": {
        "type": "string"
      },
      "help": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "is": {
        "$ref": "#/components/schemas/ValidationKind"
      },
      "op": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/NumOp"
          },
          {
            "$ref": "#/components/schemas/DateOp"
          },
          {
            "$ref": "#/components/schemas/TextOp"
          }
        ]
      },
      "opts": {
        "items": {
          "$ref": "#/components/schemas/DropdownOption"
        },
        "type": "array"
      },
      "r1": {
        "type": "string"
      },
      "r2": {
        "type": "string"
      },
      "show": {
        "enum": [
          "arrow",
          "plain"
        ],
        "type": "string"
      },
      "src": {
        "$ref": "#/components/schemas/IdRange"
      },
      "warn": {
        "const": true,
        "type": "boolean"
      }
    },
    "required": [
      "c1",
      "c2",
      "id",
      "is",
      "r1",
      "r2"
    ],
    "type": "object"
  },
  "VideoElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "embedProvider": {
        "$ref": "#/components/schemas/EmbedProvider"
      },
      "fillColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "headerFill": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "rotation": {
        "type": "number"
      },
      "shadow": {
        "$ref": "#/components/schemas/ElementShadow"
      },
      "strokeColor": {
        "type": "string"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "video",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "ViewAttributeJson": {
    "additionalProperties": false,
    "properties": {
      "key": {
        "type": "string"
      },
      "value": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "key",
      "value"
    ],
    "type": "object"
  },
  "ViewEdgeJson": {
    "additionalProperties": false,
    "properties": {
      "from": {
        "$ref": "#/components/schemas/ViewEnd"
      },
      "id": {
        "type": "string"
      },
      "label": {
        "type": [
          "string",
          "null"
        ]
      },
      "ref": {
        "type": "string"
      },
      "style": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "to": {
        "$ref": "#/components/schemas/ViewEnd"
      }
    },
    "required": [
      "ref",
      "id",
      "from",
      "to",
      "label",
      "style"
    ],
    "type": "object"
  },
  "ViewEnd": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "ref": {
            "type": "string"
          }
        },
        "required": [
          "ref"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "arrow": {
            "type": "string"
          }
        },
        "required": [
          "arrow"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "free": {
            "additionalProperties": false,
            "properties": {
              "x": {
                "type": "number"
              },
              "y": {
                "type": "number"
              }
            },
            "required": [
              "x",
              "y"
            ],
            "type": "object"
          }
        },
        "required": [
          "free"
        ],
        "type": "object"
      }
    ]
  },
  "ViewHeader": {
    "additionalProperties": false,
    "properties": {
      "counts": {
        "additionalProperties": false,
        "properties": {
          "arrows": {
            "type": "number"
          },
          "boxes": {
            "type": "number"
          },
          "frames": {
            "type": "number"
          },
          "lanes": {
            "type": "number"
          }
        },
        "required": [
          "boxes",
          "frames",
          "lanes",
          "arrows"
        ],
        "type": "object"
      },
      "elements": {
        "type": "number"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "hidden": {
        "type": "number"
      },
      "rev": {
        "type": [
          "number",
          "null"
        ]
      },
      "tab": {
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string"
          },
          "kind": {
            "$ref": "#/components/schemas/TabKind"
          },
          "name": {
            "type": "string"
          },
          "ref": {
            "type": "string"
          }
        },
        "required": [
          "id",
          "ref",
          "name",
          "kind"
        ],
        "type": "object"
      },
      "threads": {
        "additionalProperties": false,
        "properties": {
          "open": {
            "type": "number"
          },
          "total": {
            "type": "number"
          }
        },
        "required": [
          "open",
          "total"
        ],
        "type": "object"
      },
      "unknown": {
        "type": "number"
      },
      "view": {
        "$ref": "#/components/schemas/ViewName"
      }
    },
    "required": [
      "view",
      "tab",
      "elements",
      "counts",
      "hidden",
      "unknown",
      "threads",
      "rev"
    ],
    "type": "object"
  },
  "ViewName": {
    "enum": [
      "overview",
      "outline",
      "comments",
      "show",
      "find",
      "diff"
    ],
    "type": "string"
  },
  "WorkbenchPairing": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": [
          "string",
          "null"
        ]
      },
      "origin": {
        "type": "string"
      },
      "pairedAt": {
        "type": "number"
      },
      "scope": {
        "$ref": "#/components/schemas/WorkbenchScope"
      },
      "tokenId": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "tokenId",
      "origin",
      "name",
      "scope",
      "pairedAt"
    ],
    "type": "object"
  },
  "WorkbenchPairingRequestCreate": {
    "additionalProperties": false,
    "properties": {
      "name": {
        "type": "string"
      },
      "origin": {
        "type": "string"
      },
      "scope": {
        "$ref": "#/components/schemas/WorkbenchScope"
      }
    },
    "required": [
      "origin"
    ],
    "type": "object"
  },
  "WorkbenchPairingRequestCreated": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "pairing": {
            "$ref": "#/components/schemas/WorkbenchPairing"
          },
          "status": {
            "const": "paired",
            "type": "string"
          }
        },
        "required": [
          "status",
          "pairing"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "code": {
            "type": "string"
          },
          "expiresAt": {
            "type": "number"
          },
          "interval": {
            "type": "number"
          },
          "pairingUrl": {
            "type": "string"
          },
          "status": {
            "const": "pending",
            "type": "string"
          }
        },
        "required": [
          "status",
          "pairingUrl",
          "code",
          "expiresAt",
          "interval"
        ],
        "type": "object"
      }
    ]
  },
  "WorkbenchPairingRequestView": {
    "additionalProperties": false,
    "properties": {
      "expiresAt": {
        "type": "number"
      },
      "name": {
        "type": [
          "string",
          "null"
        ]
      },
      "origin": {
        "type": "string"
      },
      "scope": {
        "$ref": "#/components/schemas/WorkbenchScope"
      },
      "status": {
        "$ref": "#/components/schemas/PairingRequestStatus"
      },
      "tokenName": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "origin",
      "name",
      "tokenName",
      "scope",
      "expiresAt",
      "status"
    ],
    "type": "object"
  },
  "WorkbenchPairingStatusResponse": {
    "additionalProperties": false,
    "properties": {
      "expiresAt": {
        "type": "number"
      },
      "interval": {
        "type": "number"
      },
      "status": {
        "$ref": "#/components/schemas/PairingRequestStatus"
      }
    },
    "required": [
      "status",
      "expiresAt",
      "interval"
    ],
    "type": "object"
  },
  "WorkbenchPairingsResponse": {
    "additionalProperties": false,
    "properties": {
      "pairings": {
        "items": {
          "$ref": "#/components/schemas/WorkbenchPairing"
        },
        "type": "array"
      }
    },
    "required": [
      "pairings"
    ],
    "type": "object"
  },
  "WorkbenchPerson": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": [
          "string",
          "null"
        ]
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "id",
      "name",
      "color"
    ],
    "type": "object"
  },
  "WorkbenchRole": {
    "$ref": "#/components/schemas/AccessLevel"
  },
  "WorkbenchScope": {
    "enum": [
      "project",
      "workspace"
    ],
    "type": "string"
  },
  "WorkbenchSessionRequest": {
    "additionalProperties": false,
    "properties": {
      "ticket": {
        "type": "string"
      }
    },
    "required": [
      "ticket"
    ],
    "type": "object"
  },
  "WorkbenchSessionResponse": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "expiresAt": {
            "type": "number"
          },
          "folderId": {
            "type": "null"
          },
          "origin": {
            "type": "string"
          },
          "person": {
            "$ref": "#/components/schemas/WorkbenchPerson"
          },
          "projectId": {
            "type": "string"
          },
          "role": {
            "$ref": "#/components/schemas/WorkbenchRole"
          },
          "scope": {
            "const": "project",
            "type": "string"
          },
          "session": {
            "type": "string"
          },
          "tabId": {
            "type": [
              "string",
              "null"
            ]
          }
        },
        "required": [
          "expiresAt",
          "folderId",
          "origin",
          "person",
          "projectId",
          "role",
          "scope",
          "session",
          "tabId"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "expiresAt": {
            "type": "number"
          },
          "folderId": {
            "type": [
              "string",
              "null"
            ]
          },
          "origin": {
            "type": "string"
          },
          "person": {
            "$ref": "#/components/schemas/WorkbenchPerson"
          },
          "projectId": {
            "type": "null"
          },
          "role": {
            "$ref": "#/components/schemas/WorkbenchRole"
          },
          "scope": {
            "const": "workspace",
            "type": "string"
          },
          "session": {
            "type": "string"
          },
          "tabId": {
            "type": "null"
          }
        },
        "required": [
          "expiresAt",
          "folderId",
          "origin",
          "person",
          "projectId",
          "role",
          "scope",
          "session",
          "tabId"
        ],
        "type": "object"
      }
    ]
  },
  "WorkbenchTicketRequest": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "origin": {
            "type": "string"
          },
          "projectId": {
            "type": "string"
          },
          "scope": {
            "const": "project",
            "type": "string"
          },
          "tabId": {
            "type": "string"
          }
        },
        "required": [
          "projectId",
          "origin"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "folderId": {
            "type": "string"
          },
          "origin": {
            "type": "string"
          },
          "scope": {
            "const": "workspace",
            "type": "string"
          }
        },
        "required": [
          "scope",
          "origin"
        ],
        "type": "object"
      }
    ]
  },
  "WorkbenchTicketResponse": {
    "additionalProperties": false,
    "properties": {
      "expiresAt": {
        "type": "number"
      },
      "projectId": {
        "type": "string"
      },
      "tabId": {
        "type": [
          "string",
          "null"
        ]
      },
      "url": {
        "type": "string"
      }
    },
    "required": [
      "url",
      "projectId",
      "tabId",
      "expiresAt"
    ],
    "type": "object"
  },
  "WorkbenchWorkspaceTicketResponse": {
    "additionalProperties": false,
    "properties": {
      "expiresAt": {
        "type": "number"
      },
      "folderId": {
        "type": [
          "string",
          "null"
        ]
      },
      "scope": {
        "const": "workspace",
        "type": "string"
      },
      "url": {
        "type": "string"
      }
    },
    "required": [
      "url",
      "scope",
      "folderId",
      "expiresAt"
    ],
    "type": "object"
  }
};
