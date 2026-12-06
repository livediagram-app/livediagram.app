// GENERATED FILE — do not edit by hand.
// Produced by scripts/gen-openapi-schemas.mjs from @livediagram/api-schema.
// Regenerate with: pnpm --filter @livediagram/api gen:openapi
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
  "AgendaItem": {
    "additionalProperties": false,
    "properties": {
      "label": {
        "type": "string"
      },
      "minutes": {
        "type": "number"
      }
    },
    "required": [
      "label",
      "minutes"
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
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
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
  "AutomationDraftPick<ItemPick>": {
    "additionalProperties": false,
    "properties": {
      "path": {
        "type": "string"
      },
      "pick": {
        "$ref": "#/components/schemas/ItemPick"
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
          "$ref": "#/components/schemas/AutomationDraftPick%3CItemPick%3E"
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
  "AutomationGone": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "kind": {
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
  "AutomationHookRequest": {
    "additionalProperties": {},
    "properties": {
      "tab": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "AutomationListedRule<AutomationRule,AutomationNeed>": {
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
          "$ref": "#/components/schemas/ItemPart"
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
        "$ref": "#/components/schemas/AutomationWireHook"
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
        "$ref": "#/components/schemas/AutomationWireStats"
      },
      "steps": {
        "items": {
          "$ref": "#/components/schemas/ItemPart"
        },
        "type": "array"
      },
      "timeZone": {
        "type": "string"
      },
      "trigger": {
        "$ref": "#/components/schemas/ItemPart"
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
    "$ref": "#/components/schemas/ItemRef"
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
  "AutomationPerson": {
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
    "$ref": "#/components/schemas/ItemRuleBody"
  },
  "AutomationRuleResponse": {
    "additionalProperties": false,
    "properties": {
      "rule": {
        "$ref": "#/components/schemas/AutomationListedRule%3CAutomationRule%2CAutomationNeed%3E"
      }
    },
    "required": [
      "rule"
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
      "subject": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/AutomationSubject"
          },
          {
            "type": "null"
          }
        ]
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
      "id",
      "result",
      "ruleId",
      "ruleName",
      "steps",
      "subject",
      "tookMs"
    ],
    "type": "object"
  },
  "AutomationRunNowRequest": {
    "additionalProperties": false,
    "properties": {
      "tab": {
        "type": "string"
      }
    },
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
        "$ref": "#/components/schemas/AutomationWireHook"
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
        "$ref": "#/components/schemas/AutomationPerson"
      }
    },
    "required": [
      "by",
      "at"
    ],
    "type": "object"
  },
  "AutomationStepLine": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "by": {
            "$ref": "#/components/schemas/AutomationPerson"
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
      }
    ]
  },
  "AutomationSubject": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "ref": {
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
      "id",
      "title"
    ],
    "type": "object"
  },
  "AutomationSummaryLine": {
    "additionalProperties": false,
    "properties": {
      "kind": {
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
      "rule": {
        "$ref": "#/components/schemas/AutomationRuleBody"
      },
      "tab": {
        "type": "string"
      }
    },
    "required": [
      "rule"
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
  "AutomationVia": {
    "enum": [
      "webhook",
      "slack",
      "teams"
    ],
    "type": "string"
  },
  "AutomationWireHook": {
    "additionalProperties": false,
    "properties": {
      "secret": {
        "anyOf": [
          {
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
  "AutomationWireStats": {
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
  "AutomationsListResponse": {
    "additionalProperties": false,
    "properties": {
      "guest": {
        "const": true,
        "type": "boolean"
      },
      "owner": {
        "type": "string"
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
          "$ref": "#/components/schemas/AutomationListedRule%3CAutomationRule%2CAutomationNeed%3E"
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
      },
      "tabs": {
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
      }
    },
    "required": [
      "rules",
      "runsToday",
      "runsPerDay"
    ],
    "type": "object"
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
      "ribbons",
      "isometric"
    ],
    "type": "string"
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
      "dotted",
      "dash-dot",
      "long-dash",
      "dash-dot-dot"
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
        "$ref": "#/components/schemas/PathElement"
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
  "BpmnSymbol": {
    "enum": [
      "start",
      "start-message",
      "start-timer",
      "intermediate",
      "intermediate-message",
      "intermediate-timer",
      "intermediate-error",
      "end",
      "end-message",
      "end-error",
      "end-terminate",
      "task",
      "task-user",
      "task-service",
      "task-script",
      "task-manual",
      "task-send",
      "task-receive",
      "task-business-rule",
      "subprocess",
      "gateway",
      "gateway-exclusive",
      "gateway-parallel",
      "gateway-inclusive",
      "gateway-event",
      "gateway-complex",
      "data-object",
      "data-store"
    ],
    "type": "string"
  },
  "CapabilitiesResponse": {
    "additionalProperties": false,
    "properties": {
      "aiEnabled": {
        "type": "boolean"
      },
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
      "documentFormat": {
        "type": "number"
      },
      "emailEnabled": {
        "type": "boolean"
      },
      "liveStatusEnabled": {
        "type": "boolean"
      },
      "oauthIssuer": {
        "type": "string"
      }
    },
    "required": [
      "aiEnabled"
    ],
    "type": "object"
  },
  "CardMedia": {
    "enum": [
      "badge",
      "tile",
      "initial"
    ],
    "type": "string"
  },
  "ChairFacing": {
    "enum": [
      "n",
      "e",
      "s",
      "w"
    ],
    "type": "string"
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
      "elements": {
        "items": {},
        "type": "array"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "font": {
        "type": "string"
      },
      "graph": {},
      "layout": {
        "enum": [
          "auto",
          "preserve"
        ],
        "type": "string"
      },
      "mermaid": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "sources": {
        "$ref": "#/components/schemas/ChangesetReplaceSources"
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
  "ChangesetReplaceSources": {
    "additionalProperties": false,
    "properties": {
      "bridge": {
        "const": "infra",
        "type": "string"
      },
      "edges": {
        "additionalProperties": {
          "type": "string"
        },
        "type": "object"
      },
      "env": {
        "type": "string"
      },
      "files": {
        "items": {
          "$ref": "#/components/schemas/DiagramSourceFile"
        },
        "type": "array"
      },
      "nodes": {
        "additionalProperties": {
          "$ref": "#/components/schemas/DiagramSourceNode"
        },
        "type": "object"
      }
    },
    "required": [
      "bridge",
      "files"
    ],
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
      "lint": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/LintReport"
          },
          {
            "type": "null"
          }
        ]
      },
      "notes": {
        "items": {
          "type": "string"
        },
        "type": "array"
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
      "warnings",
      "lint"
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
      "agentName": {
        "type": "string"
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
      "credit": {
        "type": "string"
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
  "ChartBoardSource": {
    "additionalProperties": false,
    "properties": {
      "app": {
        "const": "liveplanner",
        "type": "string"
      },
      "boardId": {
        "type": "string"
      },
      "by": {
        "$ref": "#/components/schemas/LinkBoardCountBy"
      },
      "filter": {
        "additionalProperties": false,
        "properties": {
          "label": {
            "type": "string"
          },
          "person": {
            "type": "string"
          },
          "priority": {
            "type": "string"
          },
          "type": {
            "type": "string"
          }
        },
        "type": "object"
      },
      "frozen": {
        "const": true,
        "type": "boolean"
      },
      "itemId": {
        "type": "string"
      },
      "itemName": {
        "type": "string"
      },
      "kind": {
        "const": "board",
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "readAt": {
        "type": "number"
      },
      "series": {
        "items": {
          "type": "number"
        },
        "type": "array"
      },
      "sourceName": {
        "type": "string"
      }
    },
    "required": [
      "app",
      "boardId",
      "by",
      "itemId",
      "itemName",
      "kind",
      "label",
      "readAt",
      "sourceName"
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
  "ChartMetricSource": {
    "additionalProperties": false,
    "properties": {
      "app": {
        "const": "liveplanner",
        "type": "string"
      },
      "frozen": {
        "const": true,
        "type": "boolean"
      },
      "itemId": {
        "type": "string"
      },
      "itemName": {
        "type": "string"
      },
      "kind": {
        "const": "metric",
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "metric": {
        "type": "string"
      },
      "readAt": {
        "type": "number"
      },
      "series": {
        "items": {
          "type": "number"
        },
        "type": "array"
      },
      "sourceName": {
        "type": "string"
      }
    },
    "required": [
      "app",
      "itemId",
      "itemName",
      "kind",
      "label",
      "metric",
      "readAt",
      "sourceName"
    ],
    "type": "object"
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
  "ChartRangeSource": {
    "additionalProperties": false,
    "properties": {
      "a1": {
        "type": "string"
      },
      "app": {
        "const": "liveplanner",
        "type": "string"
      },
      "cols": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "frozen": {
        "const": true,
        "type": "boolean"
      },
      "itemId": {
        "type": "string"
      },
      "itemName": {
        "type": "string"
      },
      "kind": {
        "const": "sheet",
        "type": "string"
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
      "readAt": {
        "type": "number"
      },
      "series": {
        "items": {
          "type": "number"
        },
        "type": "array"
      },
      "sheetId": {
        "type": "string"
      },
      "sheetName": {
        "type": "string"
      }
    },
    "required": [
      "a1",
      "app",
      "itemId",
      "itemName",
      "range",
      "readAt",
      "sheetId",
      "sheetName"
    ],
    "type": "object"
  },
  "ChartSheetSource": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/ChartRangeSource"
      },
      {
        "$ref": "#/components/schemas/ChartBoardSource"
      },
      {
        "$ref": "#/components/schemas/ChartMetricSource"
      }
    ]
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
  "CommentThreadAnchor": {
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
          "detached": {
            "const": true,
            "type": "boolean"
          }
        },
        "required": [
          "detached"
        ],
        "type": "object"
      }
    ],
    "description": "Where a thread on words sits: those words, or nowhere once they were deleted."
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
      },
      "team": {
        "const": true,
        "type": "boolean"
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
  "CreationTabKind": {
    "enum": [
      "diagram",
      "event-storming"
    ],
    "type": "string"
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
  "DecisionStatus": {
    "enum": [
      "proposed",
      "accepted",
      "rejected",
      "superseded"
    ],
    "type": "string"
  },
  "DiagramSourceFile": {
    "additionalProperties": false,
    "description": "One source file: its name as given, its format, a fingerprint of its text, and the text while it fits the cap.",
    "properties": {
      "format": {
        "type": "string"
      },
      "hash": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "text": {
        "type": "string"
      }
    },
    "required": [
      "name",
      "format",
      "hash"
    ],
    "type": "object"
  },
  "DiagramSourceNode": {
    "additionalProperties": false,
    "description": "What a node became: its element, and the values the source gave the fields a re-read may update.",
    "properties": {
      "el": {
        "type": "string"
      },
      "iconId": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "note": {
        "type": "string"
      }
    },
    "required": [
      "el"
    ],
    "type": "object"
  },
  "DiagramSources": {
    "additionalProperties": false,
    "properties": {
      "bridge": {
        "const": "infra",
        "type": "string"
      },
      "edges": {
        "additionalProperties": {
          "type": "string"
        },
        "type": "object"
      },
      "env": {
        "type": "string"
      },
      "files": {
        "items": {
          "$ref": "#/components/schemas/DiagramSourceFile"
        },
        "type": "array"
      },
      "nodes": {
        "additionalProperties": {
          "$ref": "#/components/schemas/DiagramSourceNode"
        },
        "type": "object"
      },
      "readAt": {
        "type": "number"
      }
    },
    "required": [
      "bridge",
      "files",
      "readAt",
      "nodes",
      "edges"
    ],
    "type": "object"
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
  "Document": {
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
      "presentation": {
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
            "$ref": "#/components/schemas/DocumentSource"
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
      "presentation",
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
  "DocumentCommentThread": {
    "additionalProperties": false,
    "properties": {
      "anchor": {
        "$ref": "#/components/schemas/CommentThreadAnchor"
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
  "DocumentSource": {
    "enum": [
      "mcp",
      "cli"
    ],
    "type": "string"
  },
  "DocumentStats": {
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
  "DocumentSummary": {
    "additionalProperties": false,
    "properties": {
      "communityListed": {
        "type": "boolean"
      },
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
            "$ref": "#/components/schemas/DocumentSource"
          },
          {
            "type": "null"
          }
        ]
      },
      "stats": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/DocumentStats"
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
      "communityListed",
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
  "DrawingAnimation": {
    "enum": [
      "draw",
      "trace",
      "dash",
      "boil",
      "ink",
      "glow",
      "shimmer"
    ],
    "type": "string"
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
    "enum": [
      "no_base",
      "shape_coerced",
      "value_coerced",
      "label_capped",
      "colour_overrides_theme",
      "arrows_freed"
    ],
    "type": "string"
  },
  "EditorMode": {
    "enum": [
      "diagram",
      "draw",
      "workshop"
    ],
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
  "ElementAnimation": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/ShapeAnimation"
      },
      {
        "$ref": "#/components/schemas/StickyAnimation"
      },
      {
        "$ref": "#/components/schemas/DrawingAnimation"
      },
      {
        "$ref": "#/components/schemas/MediaAnimation"
      },
      {
        "$ref": "#/components/schemas/TableAnimation"
      }
    ]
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
          "documentId": {
            "type": "string"
          },
          "kind": {
            "const": "document",
            "type": "string"
          },
          "name": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "documentId",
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
  "EstimateScale": {
    "enum": [
      "fibonacci",
      "tshirt",
      "powers"
    ],
    "type": "string"
  },
  "EventStormingNoteKind": {
    "enum": [
      "domain-event",
      "command",
      "actor",
      "policy",
      "read-model",
      "external-system",
      "aggregate",
      "hotspot"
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
  "FreehandElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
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
        "description": "The stroke's points, normalised into its box, and a pen's pressure at each when it reported one, packed into one block: base64 of a version byte, a flags byte and a little-endian record per point (x u16, y u16, optional pressure u8). See docs/specs/006-document/stroke-points.md.",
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
  "GraphView": {
    "additionalProperties": false,
    "properties": {
      "arrows": {
        "items": {
          "$ref": "#/components/schemas/ViewEdgeJson"
        },
        "type": "array"
      },
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "nodes": {
        "items": {
          "additionalProperties": false,
          "properties": {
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
            }
          },
          "required": [
            "ref",
            "id",
            "kind",
            "label"
          ],
          "type": "object"
        },
        "type": "array"
      }
    },
    "required": [
      "header",
      "nodes",
      "arrows",
      "elision"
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
  "IconSearchResponse": {
    "additionalProperties": false,
    "properties": {
      "icons": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "id": {
              "type": "string"
            },
            "label": {
              "type": "string"
            },
            "set": {
              "enum": [
                "line",
                "technology"
              ],
              "type": "string"
            }
          },
          "required": [
            "id",
            "label",
            "set"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "more": {
        "type": "number"
      }
    },
    "required": [
      "icons",
      "more"
    ],
    "type": "object"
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
  "ImageCredit": {
    "additionalProperties": false,
    "properties": {
      "licenseUrl": {
        "type": "string"
      },
      "sourceUrl": {
        "type": "string"
      },
      "text": {
        "type": "string"
      }
    },
    "required": [
      "text",
      "sourceUrl"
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
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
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
      "credit": {
        "$ref": "#/components/schemas/ImageCredit"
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
  "ImageSummary": {
    "additionalProperties": false,
    "properties": {
      "byteSize": {
        "type": "number"
      },
      "contentType": {
        "type": "string"
      },
      "createdAt": {
        "type": "number"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "originalName": {
        "type": "string"
      },
      "source": {
        "enum": [
          "mcp",
          "cli"
        ],
        "type": "string"
      },
      "team": {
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
      "width": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "contentType",
      "byteSize",
      "width",
      "height",
      "createdAt"
    ],
    "type": "object"
  },
  "ItemPart": {
    "properties": {
      "kind": {
        "type": "string"
      }
    },
    "required": [
      "kind"
    ],
    "type": "object"
  },
  "ItemPick": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/ItemRefKind"
      },
      {
        "const": "target",
        "type": "string"
      }
    ]
  },
  "ItemRef": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "kind": {
        "$ref": "#/components/schemas/ItemRefKind"
      }
    },
    "required": [
      "kind",
      "id"
    ],
    "type": "object"
  },
  "ItemRefKind": {
    "enum": [
      "tab",
      "snapshot",
      "connection",
      "template",
      "person"
    ],
    "type": "string"
  },
  "ItemRuleBody": {
    "additionalProperties": false,
    "properties": {
      "chain": {
        "type": "boolean"
      },
      "conditions": {
        "items": {
          "$ref": "#/components/schemas/ItemPart"
        },
        "type": "array"
      },
      "name": {
        "type": "string"
      },
      "steps": {
        "items": {
          "$ref": "#/components/schemas/ItemPart"
        },
        "type": "array"
      },
      "timeZone": {
        "type": "string"
      },
      "trigger": {
        "$ref": "#/components/schemas/ItemPart"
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
  "LayoutView": {
    "additionalProperties": false,
    "properties": {
      "arrows": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "from": {
              "type": "string"
            },
            "ref": {
              "type": "string"
            },
            "style": {
              "type": "string"
            },
            "to": {
              "type": "string"
            }
          },
          "required": [
            "ref",
            "from",
            "to",
            "style"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "boxes": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "h": {
              "type": "number"
            },
            "r": {
              "type": "number"
            },
            "ref": {
              "type": "string"
            },
            "w": {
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
            "ref",
            "x",
            "y",
            "w",
            "h",
            "r"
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
      "origin": {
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
      "rows": {
        "anyOf": [
          {
            "items": {
              "additionalProperties": false,
              "properties": {
                "container": {
                  "type": [
                    "string",
                    "null"
                  ]
                },
                "rows": {
                  "items": {
                    "items": {
                      "type": "string"
                    },
                    "type": "array"
                  },
                  "type": "array"
                }
              },
              "required": [
                "container",
                "rows"
              ],
              "type": "object"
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
      "header",
      "origin",
      "boxes",
      "arrows",
      "rows",
      "elision"
    ],
    "type": "object"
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
  "LinkBoardCountBy": {
    "enum": [
      "column",
      "label",
      "assignee",
      "priority"
    ],
    "type": "string"
  },
  "LinkCardElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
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
  "LintCode": {
    "enum": [
      "box-overlap",
      "arrow-dangling",
      "arrow-behind-box",
      "edge-crossings",
      "edge-overlap",
      "label-collision",
      "label-overflow",
      "node-isolated",
      "group-escape",
      "group-split-edges",
      "duplicate-label",
      "flow-backwards",
      "aspect-extreme",
      "colour-on-themed",
      "text-overflow"
    ],
    "type": "string"
  },
  "LintFinding": {
    "additionalProperties": false,
    "properties": {
      "code": {
        "$ref": "#/components/schemas/LintCode"
      },
      "fix": {
        "type": "string"
      },
      "message": {
        "type": "string"
      },
      "refs": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "severity": {
        "$ref": "#/components/schemas/LintSeverity"
      }
    },
    "required": [
      "code",
      "severity",
      "refs",
      "message",
      "fix"
    ],
    "type": "object"
  },
  "LintMeasures": {
    "additionalProperties": false,
    "properties": {
      "arrows": {
        "type": "number"
      },
      "behind": {
        "type": "number"
      },
      "boxes": {
        "type": "number"
      },
      "crossings": {
        "type": [
          "number",
          "null"
        ]
      },
      "edgeOverlaps": {
        "type": "number"
      },
      "extent": {
        "anyOf": [
          {
            "additionalProperties": false,
            "properties": {
              "height": {
                "type": "number"
              },
              "width": {
                "type": "number"
              }
            },
            "required": [
              "width",
              "height"
            ],
            "type": "object"
          },
          {
            "type": "null"
          }
        ]
      },
      "overlaps": {
        "type": "number"
      }
    },
    "required": [
      "crossings",
      "behind",
      "overlaps",
      "extent",
      "arrows",
      "boxes"
    ],
    "type": "object"
  },
  "LintReport": {
    "additionalProperties": false,
    "properties": {
      "counts": {
        "additionalProperties": false,
        "properties": {
          "error": {
            "type": "number"
          },
          "info": {
            "type": "number"
          },
          "warning": {
            "type": "number"
          }
        },
        "required": [
          "error",
          "warning",
          "info"
        ],
        "type": "object"
      },
      "findings": {
        "items": {
          "$ref": "#/components/schemas/LintFinding"
        },
        "type": "array"
      },
      "measures": {
        "$ref": "#/components/schemas/LintMeasures"
      },
      "skipped": {
        "additionalProperties": false,
        "properties": {
          "crossings": {
            "type": "boolean"
          }
        },
        "required": [
          "crossings"
        ],
        "type": "object"
      }
    },
    "required": [
      "measures",
      "findings",
      "counts",
      "skipped"
    ],
    "type": "object"
  },
  "LintSeverity": {
    "enum": [
      "error",
      "warning",
      "info"
    ],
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
  "MediaAnimation": {
    "enum": [
      "kenburns",
      "zoom",
      "pan",
      "tilt",
      "develop",
      "focus",
      "wipe",
      "iris",
      "sheen"
    ],
    "type": "string"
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
  "NoteCrop": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "number"
      },
      "image": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "image"
    ],
    "type": "object"
  },
  "NoteText": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "number"
      },
      "legible": {
        "type": "boolean"
      },
      "text": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "text",
      "legible"
    ],
    "type": "object"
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
          "mode": {
            "$ref": "#/components/schemas/EditorMode"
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
      "document": {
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
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "tabs": {
        "items": {
          "$ref": "#/components/schemas/OverviewTab"
        },
        "type": "array"
      }
    },
    "required": [
      "document",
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
  "PathElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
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
      "fillSwatch": {
        "$ref": "#/components/schemas/QuickSwatchSlot"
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
      "nodes": {
        "items": {
          "$ref": "#/components/schemas/PathNode"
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
      "penColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "rotation": {
        "type": "number"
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
      "subpaths": {
        "items": {
          "items": {
            "$ref": "#/components/schemas/PathNode"
          },
          "type": "array"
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
      "type": {
        "const": "path",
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
      "nodes",
      "closed"
    ],
    "type": "object"
  },
  "PathHandleMode": {
    "enum": [
      "corner",
      "mirrored",
      "aligned"
    ],
    "type": "string"
  },
  "PathNode": {
    "additionalProperties": false,
    "properties": {
      "handleIn": {
        "$ref": "#/components/schemas/PathPoint"
      },
      "handleOut": {
        "$ref": "#/components/schemas/PathPoint"
      },
      "mode": {
        "$ref": "#/components/schemas/PathHandleMode"
      },
      "nx": {
        "type": "number"
      },
      "ny": {
        "type": "number"
      }
    },
    "required": [
      "mode",
      "nx",
      "ny"
    ],
    "type": "object"
  },
  "PathPoint": {
    "additionalProperties": false,
    "properties": {
      "nx": {
        "type": "number"
      },
      "ny": {
        "type": "number"
      }
    },
    "required": [
      "nx",
      "ny"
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
  "PollStyle": {
    "enum": [
      "yesNo",
      "yesNoAbstain",
      "choice",
      "collaborators",
      "rating",
      "text"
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
  "PyramidVariant": {
    "enum": [
      "pyramid",
      "inverted",
      "funnel"
    ],
    "type": "string"
  },
  "QaNote": {
    "additionalProperties": false,
    "properties": {
      "at": {
        "type": "number"
      },
      "author": {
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
      "doneAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "state": {
        "$ref": "#/components/schemas/QaNoteState"
      },
      "text": {
        "type": "string"
      },
      "voters": {
        "items": {
          "type": "string"
        },
        "type": "array"
      }
    },
    "required": [
      "id",
      "text",
      "at",
      "voters"
    ],
    "type": "object"
  },
  "QaNoteState": {
    "enum": [
      "discussing",
      "done"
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
  "RatingAnim": {
    "enum": [
      "pop",
      "twinkle",
      "pulse",
      "rock"
    ],
    "type": "string"
  },
  "Reaction": {
    "enum": [
      "confetti",
      "sparkles",
      "hearts",
      "applause",
      "fireworks"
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
  "ReadCredits": {
    "additionalProperties": false,
    "description": "What a counted read says back: who paid (`p:<accountId>` or `t:<teamId>`), the read's pass for its later requests, the credits the read cost, and, for the payer or a member of the paying team, what is used of the month and its limit. A request that spent and then failed carries it too, beside its `error`.",
    "properties": {
      "cost": {
        "type": "number"
      },
      "max": {
        "type": "number"
      },
      "owner": {
        "type": "string"
      },
      "pass": {
        "type": "string"
      },
      "used": {
        "type": "number"
      }
    },
    "required": [
      "owner"
    ],
    "type": "object"
  },
  "ReadNotesRequest": {
    "additionalProperties": false,
    "properties": {
      "crops": {
        "items": {
          "$ref": "#/components/schemas/NoteCrop"
        },
        "type": "array"
      },
      "documentId": {
        "type": "string"
      },
      "notes": {
        "type": "number"
      },
      "pass": {
        "type": "string"
      },
      "read": {
        "type": "string"
      }
    },
    "required": [
      "crops"
    ],
    "type": "object"
  },
  "ReadNotesResponse": {
    "additionalProperties": false,
    "properties": {
      "credits": {
        "$ref": "#/components/schemas/ReadCredits"
      },
      "texts": {
        "items": {
          "$ref": "#/components/schemas/NoteText"
        },
        "type": "array"
      }
    },
    "required": [
      "texts"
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
          "ends": {
            "items": {
              "type": "string"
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
          },
          "styleOf": {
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
          "ends": {
            "items": {
              "type": "string"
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
            "const": "-",
            "type": "string"
          },
          "pinnedTo": {
            "type": "string"
          },
          "reason": {
            "enum": [
              "pinned",
              "unwrapped"
            ],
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
          "delta": {
            "items": {
              "type": "number"
            },
            "maxItems": 2,
            "minItems": 2,
            "type": "array"
          },
          "layout": {
            "additionalProperties": false,
            "properties": {
              "direction": {
                "enum": [
                  "down",
                  "right"
                ],
                "type": "string"
              },
              "style": {
                "enum": [
                  "flow",
                  "tree",
                  "mindmap"
                ],
                "type": "string"
              }
            },
            "required": [
              "style"
            ],
            "type": "object"
          },
          "mark": {
            "const": "»",
            "type": "string"
          },
          "reason": {
            "enum": [
              "make room",
              "carried",
              "laid out",
              "landed on a lane"
            ],
            "type": "string"
          },
          "refs": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "mark",
          "refs",
          "reason"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "joined": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "left": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "mark": {
            "const": "container",
            "type": "string"
          },
          "ref": {
            "type": "string"
          }
        },
        "required": [
          "mark",
          "ref",
          "joined",
          "left"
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
      "lint": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/LintReport"
          },
          {
            "type": "null"
          }
        ]
      },
      "reverted": {
        "type": "number"
      }
    },
    "required": [
      "changeset",
      "reverted",
      "kept",
      "lint"
    ],
    "type": "object"
  },
  "RollCallEntry": {
    "additionalProperties": false,
    "properties": {
      "at": {
        "type": "number"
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
      "color",
      "at"
    ],
    "type": "object"
  },
  "RoomDoor": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/ChairFacing"
      },
      {
        "const": "none",
        "type": "string"
      }
    ]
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
  "SelectionMode": {
    "enum": [
      "select",
      "pan",
      "laser",
      "spotlight",
      "avatar",
      "eraser",
      "format",
      "magnifier",
      "isometric"
    ],
    "type": "string"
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
      "options": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "question": {
        "type": "string"
      },
      "style": {
        "$ref": "#/components/schemas/PollStyle"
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
  "SessionTool": {
    "enum": [
      "timer",
      "stopwatch",
      "vote",
      "poll"
    ],
    "type": "string"
  },
  "ShapeAnimation": {
    "enum": [
      "pulse",
      "blink",
      "glow",
      "trace",
      "gradient",
      "heartbeat",
      "breathe",
      "shimmer",
      "highlight",
      "bounce",
      "wobble",
      "shake",
      "jelly",
      "float",
      "swing"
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
      "agendaCurrent": {
        "type": "number"
      },
      "agendaItems": {
        "items": {
          "$ref": "#/components/schemas/AgendaItem"
        },
        "type": "array"
      },
      "agendaTimerStartedAt": {
        "type": "number"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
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
      "bpmn": {
        "$ref": "#/components/schemas/BpmnSymbol"
      },
      "cardHeader": {
        "type": "boolean"
      },
      "cardMedia": {
        "$ref": "#/components/schemas/CardMedia"
      },
      "chairFacing": {
        "$ref": "#/components/schemas/ChairFacing"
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
      "chartSheetPending": {
        "type": "boolean"
      },
      "chartSheetSource": {
        "$ref": "#/components/schemas/ChartSheetSource"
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
      "estimateScale": {
        "$ref": "#/components/schemas/EstimateScale"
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
      "ideaCardIds": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "ideaCards": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "ideasRevealed": {
        "type": "boolean"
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
      "mode": {
        "$ref": "#/components/schemas/SelectionMode"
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
      "qaNotes": {
        "items": {
          "$ref": "#/components/schemas/QaNote"
        },
        "type": "array"
      },
      "qaRev": {
        "type": "number"
      },
      "quizCorrect": {
        "type": "number"
      },
      "quizLockedAt": {
        "type": "number"
      },
      "quizOptions": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "quizRevealed": {
        "type": "boolean"
      },
      "quizSeconds": {
        "type": "number"
      },
      "quizStartedAt": {
        "type": "number"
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
      "reaction": {
        "$ref": "#/components/schemas/Reaction"
      },
      "responses": {
        "items": {
          "$ref": "#/components/schemas/ParticipantResponse"
        },
        "type": "array"
      },
      "responsesRevealed": {
        "type": "boolean"
      },
      "revealed": {
        "type": "boolean"
      },
      "richText": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "rollCall": {
        "items": {
          "$ref": "#/components/schemas/RollCallEntry"
        },
        "type": "array"
      },
      "roomDoor": {
        "$ref": "#/components/schemas/RoomDoor"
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
      "statusUrl": {
        "type": "string"
      },
      "stepSequence": {
        "type": "boolean"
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
      "textAnimation": {
        "$ref": "#/components/schemas/TextAnimation"
      },
      "textAnimationRepeat": {
        "type": "boolean"
      },
      "textAnimationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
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
      "themeLockText": {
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
      "mode-button",
      "session-button",
      "reveal",
      "picker",
      "reaction-pad",
      "comment-pin",
      "action-card",
      "done-check",
      "chair",
      "fence",
      "avatar-pad",
      "desk",
      "sofa",
      "room",
      "meeting-table",
      "plant",
      "bookshelf",
      "water-cooler",
      "coffee-machine",
      "portal",
      "rug",
      "estimate",
      "temperature",
      "idea-box",
      "qa-board",
      "agenda",
      "decision",
      "roll-call",
      "quiz",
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
      "focus-button",
      "icon",
      "sticker"
    ],
    "type": "string"
  },
  "ShapeLibrary": {
    "additionalProperties": false,
    "properties": {
      "createdAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "items": {
        "items": {
          "$ref": "#/components/schemas/ShapeLibraryItem"
        },
        "type": "array"
      },
      "name": {
        "type": "string"
      },
      "ownerId": {
        "type": "string"
      },
      "source": {
        "$ref": "#/components/schemas/ShapeLibrarySource"
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "ownerId",
      "name",
      "source",
      "items",
      "createdAt",
      "updatedAt"
    ],
    "type": "object"
  },
  "ShapeLibraryItem": {
    "additionalProperties": false,
    "description": "One reusable shape: its elements placed from its top-left corner at (0, 0).",
    "properties": {
      "elements": {
        "items": {
          "$ref": "#/components/schemas/Element"
        },
        "type": "array"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "width": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "title",
      "width",
      "height",
      "elements"
    ],
    "type": "object"
  },
  "ShapeLibrarySource": {
    "const": "drawio",
    "description": "Where a library came from; one value today.",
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
      "documentId": {
        "type": "string"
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
      "purpose": {
        "$ref": "#/components/schemas/SharePurpose"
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
      "documentId",
      "role",
      "createdAt",
      "expiry",
      "expiresAt",
      "tabId",
      "purpose"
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
  "SharePurpose": {
    "enum": [
      "share",
      "community"
    ],
    "type": "string"
  },
  "ShareRole": {
    "$ref": "#/components/schemas/AccessLevel"
  },
  "SharedTabsSummary": {
    "additionalProperties": false,
    "properties": {
      "documents": {
        "type": "number"
      },
      "tabs": {
        "type": "number"
      }
    },
    "required": [
      "tabs",
      "documents"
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
  "StickyAnimation": {
    "enum": [
      "flutter",
      "sway",
      "peel",
      "lift",
      "wiggle",
      "drop",
      "slap",
      "pulse",
      "glow",
      "highlight"
    ],
    "type": "string"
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
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "esDraft": {
        "const": true,
        "type": "boolean"
      },
      "esKind": {
        "$ref": "#/components/schemas/EventStormingNoteKind"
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
      "textAnimation": {
        "$ref": "#/components/schemas/TextAnimation"
      },
      "textAnimationRepeat": {
        "type": "boolean"
      },
      "textAnimationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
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
      "defaultTextSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "elements": {
        "items": {
          "$ref": "#/components/schemas/Element"
        },
        "type": "array"
      },
      "esLanesSettled": {
        "type": "boolean"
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
      "opensIn": {
        "$ref": "#/components/schemas/EditorMode"
      },
      "patternColor": {
        "type": "string"
      },
      "sources": {
        "$ref": "#/components/schemas/DiagramSources"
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
      "event-storming"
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
      "defaultTextSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "documentId": {
        "type": "string"
      },
      "elements": {
        "items": {
          "$ref": "#/components/schemas/Element"
        },
        "type": "array"
      },
      "esLanesSettled": {
        "type": "boolean"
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
      "opensIn": {
        "$ref": "#/components/schemas/EditorMode"
      },
      "orderIndex": {
        "type": "number"
      },
      "patternColor": {
        "type": "string"
      },
      "rev": {
        "type": "number"
      },
      "sources": {
        "$ref": "#/components/schemas/DiagramSources"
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
      "documentId",
      "elements",
      "id",
      "name",
      "orderIndex",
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
      "documentId": {
        "type": "string"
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
      "targetName": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "documentId",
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
      "onlyWithText": {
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
  "TableAnimation": {
    "enum": [
      "rows",
      "columns",
      "cells",
      "scan",
      "sweep",
      "header",
      "pulse",
      "glow"
    ],
    "type": "string"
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
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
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
      "chartSheetSource": {
        "$ref": "#/components/schemas/ChartSheetSource"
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
      "textAnimation": {
        "$ref": "#/components/schemas/TextAnimation"
      },
      "textAnimationRepeat": {
        "type": "boolean"
      },
      "textAnimationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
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
      "invitedByName": {
        "type": [
          "string",
          "null"
        ]
      },
      "memberCount": {
        "type": "number"
      },
      "memberId": {
        "type": "string"
      },
      "role": {
        "$ref": "#/components/schemas/TeamRole"
      },
      "team": {
        "$ref": "#/components/schemas/Team"
      }
    },
    "required": [
      "memberId",
      "team",
      "memberCount",
      "invitedAt",
      "role",
      "invitedByName"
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
  "TelemetryAction": {
    "enum": [
      "Created",
      "Deleted",
      "Added",
      "Removed",
      "Shared",
      "Joined",
      "Declined",
      "Used",
      "Changed",
      "Exported",
      "Locked",
      "Unlocked",
      "Grouped",
      "Ungrouped",
      "Duplicated",
      "Renamed",
      "Reordered",
      "Linked",
      "Unlinked",
      "Resolved",
      "Unresolved",
      "Mentioned",
      "Imported",
      "Aligned",
      "Undone",
      "Redone",
      "Cleared",
      "Loaded",
      "Opened",
      "Searched",
      "Selected",
      "Toggled",
      "Zoomed",
      "Moved",
      "Closed",
      "Copied",
      "Reverted",
      "SignedIn",
      "SignedUp",
      "SignedOut",
      "Started",
      "Ended",
      "Revealed",
      "Voted",
      "View",
      "Helpful",
      "Unhelpful",
      "Returned",
      "Restored",
      "Applied",
      "Conflicted",
      "Present",
      "Held",
      "Viewed",
      "Sent",
      "Api",
      "Client",
      "Warning",
      "Liked",
      "Unliked",
      "Reported",
      "Measured",
      "Abandoned",
      "Refused",
      "Played",
      "Tested",
      "Ran"
    ],
    "type": "string"
  },
  "TelemetryCategory": {
    "enum": [
      "Document",
      "Element",
      "Tab",
      "Theme",
      "Canvas",
      "Template",
      "Comment",
      "Note",
      "Action",
      "Search",
      "UI",
      "Folder",
      "Layer",
      "Session",
      "Facilitator",
      "AI",
      "Team",
      "Participant",
      "Help",
      "Token",
      "Mcp",
      "Cli",
      "Email",
      "Error",
      "Timeline",
      "Home",
      "Activity",
      "Page",
      "Cta",
      "Trash",
      "Draw",
      "Editor",
      "Explorer",
      "Agent",
      "Community",
      "Timing",
      "Snapshot",
      "Walkthrough",
      "Library"
    ],
    "type": "string"
  },
  "TelemetryEvent": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/TelemetryAction"
      },
      "category": {
        "$ref": "#/components/schemas/TelemetryCategory"
      },
      "type": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "category",
      "action"
    ],
    "type": "object"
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
    "const": "retrospective",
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
  "TextAnimation": {
    "enum": [
      "typewriter",
      "words",
      "cascade",
      "focus",
      "scramble",
      "highlighter",
      "underline",
      "wave",
      "shine",
      "flicker",
      "rainbow",
      "glow",
      "bounce",
      "float"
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
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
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
      "fontWeight": {
        "enum": [
          400,
          500,
          700
        ],
        "type": "number"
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
      "letterSpacing": {
        "type": "number"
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
      "textAnimation": {
        "$ref": "#/components/schemas/TextAnimation"
      },
      "textAnimationRepeat": {
        "type": "boolean"
      },
      "textAnimationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "textArc": {
        "type": "number"
      },
      "textBold": {
        "type": "boolean"
      },
      "textCase": {
        "enum": [
          "upper",
          "lower"
        ],
        "type": "string"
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
  "TrashedDocument": {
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
  "UnfurlResult": {
    "additionalProperties": false,
    "properties": {
      "description": {
        "type": "string"
      },
      "favicon": {
        "type": "string"
      },
      "image": {
        "type": "string"
      },
      "siteName": {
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
  "VideoElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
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
      "mode": {
        "$ref": "#/components/schemas/EditorMode"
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
      "graph",
      "layout",
      "comments",
      "show",
      "find",
      "diff",
      "lint"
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
      "document",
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
          "documentId": {
            "type": "string"
          },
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
          "role": {
            "$ref": "#/components/schemas/WorkbenchRole"
          },
          "scope": {
            "const": "document",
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
          "documentId",
          "expiresAt",
          "folderId",
          "origin",
          "person",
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
          "documentId": {
            "type": "null"
          },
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
          "documentId",
          "expiresAt",
          "folderId",
          "origin",
          "person",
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
          "documentId": {
            "type": "string"
          },
          "origin": {
            "type": "string"
          },
          "scope": {
            "const": "document",
            "type": "string"
          },
          "tabId": {
            "type": "string"
          }
        },
        "required": [
          "documentId",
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
      "documentId": {
        "type": "string"
      },
      "expiresAt": {
        "type": "number"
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
      "documentId",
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
