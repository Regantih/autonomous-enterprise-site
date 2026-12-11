// Exact readiness check questions, decisions, levels, feedback and steps
// copied verbatim from Regantih/ae-ideas-site/src/content.py.

export const CHECK_DATA = {
  "site": "https://humanledenterprise.com",
  "amazon": "https://www.amazon.com/dp/B0HS8HG6DP",
  "guide": "/talk/",
  "questions": [
    {
      "key": "level",
      "decision": null,
      "finding": "autonomy-levels",
      "q": "Think of the agent your company trusts most. What does it do on its own today?",
      "opts": [
        "Nothing yet. We have no agents in real work, and people do the work.",
        "It finds, summarizes and drafts. People decide and act.",
        "It prepares the full action. A person approves each one.",
        "It acts inside set limits and escalates the rest. People review a sample.",
        "It runs a step end to end and reports. People audit the results.",
        "It sets its own goals and its own limits."
      ]
    },
    {
      "key": "unit",
      "decision": "where",
      "finding": "decision-in-a-task",
      "q": "When you give work to an agent, what do you hand over?",
      "opts": [
        "We have not decided yet.",
        "A whole job or role, such as “the accounts payable clerk”.",
        "A whole task, such as “process invoice”.",
        "One decision inside a task, such as “is this invoice a duplicate?”. Each decision gets its own level."
      ]
    },
    {
      "key": "data",
      "decision": "where",
      "finding": "weakest-link",
      "q": "What do your agents read when they decide?",
      "opts": [
        "We do not know which records and interfaces they depend on.",
        "Mostly nightly files, copies and manual handoffs between systems.",
        "Current data for most steps. Some chains still depend on a file transfer or a manual handoff.",
        "Current data through known interfaces. We know the weakest link in each chain, and we retire old interfaces instead of rebuilding them."
      ]
    },
    {
      "key": "limits",
      "decision": "trust",
      "finding": "harness",
      "q": "What sets how far an agent may act alone?",
      "opts": [
        "What the model or tool can do. A better model gets more freedom.",
        "Instructions in the prompt.",
        "Limits in the controls around the agent (the harness), set once for the whole agent.",
        "Limits in the harness, set step by step by how much harm one wrong action can do and how easily it can be undone. A step moves up on evidence and drops by rule."
      ]
    },
    {
      "key": "owner",
      "decision": "who",
      "finding": "five-decisions",
      "q": "When an agent acts, who answers for what it did?",
      "opts": [
        "No one in particular, or the vendor.",
        "The team that built it.",
        "A named business owner, but we do not keep one full list of our agents.",
        "A named business owner for every agent, in one registry. No registry, no run. The person who approves its actions cannot change its limits."
      ]
    },
    {
      "key": "money",
      "decision": "who",
      "finding": "agents-decide",
      "q": "What may an agent do with money and signatures?",
      "opts": [
        "We have not decided. It can do what its access allows.",
        "It can post or pay directly. We check afterwards.",
        "It proposes most actions, but some agents still post directly into the system of record.",
        "It proposes through a tool. Fixed rules check and post. Releasing money and signing stay with people."
      ]
    },
    {
      "key": "stop",
      "decision": "stop",
      "finding": "kill-switch",
      "q": "Could you stop your agents today? How do you know?",
      "opts": [
        "We have no clear way to stop them.",
        "We could switch an agent off, but no one has tried.",
        "We have stopped one agent in a test, but never a whole platform or all agents at once.",
        "We have stop levels from one agent to all agents. Each has a named owner and a target time, and we test them on a schedule."
      ]
    },
    {
      "key": "pays",
      "decision": "pays",
      "finding": "whether-it-pays",
      "q": "How do you judge whether an agent pays?",
      "opts": [
        "We do not measure it yet.",
        "By use: licenses issued, prompts sent, people trained.",
        "By hours saved, or by the vendor's price per call or per seat.",
        "By cost per completed outcome, including human review and fallback. Each agent has a contribution account."
      ]
    }
  ],
  "decisions": [
    {
      "key": "where",
      "name": "Where agents act",
      "why": "Agents work on decisions, and a decision is only as good as the data behind it. A chain of work runs only as high as its weakest link."
    },
    {
      "key": "trust",
      "name": "How far they are trusted",
      "why": "Capability sets what is possible. Governance sets what is allowed. The lower of the two applies."
    },
    {
      "key": "who",
      "name": "Who answers",
      "why": "Every agent needs a named human owner. Accountability never sits with a model or a vendor, and money and signatures stay with people."
    },
    {
      "key": "stop",
      "name": "How you stop them",
      "why": "Every agent needs a stop button that someone has actually pulled. A kill switch never pulled is a hypothesis."
    },
    {
      "key": "pays",
      "name": "Whether it pays",
      "why": "Judge agents by cost per completed outcome, including human review and fallback. Use alone does not show value."
    }
  ],
  "levels": [
    [
      "L0",
      "Manual",
      "People decide and do the work. Agents do nothing yet."
    ],
    [
      "L1",
      "Assist",
      "Agents find, summarize, draft and suggest. People decide."
    ],
    [
      "L2",
      "Approve",
      "Agents prepare the complete action. A person approves each one with the evidence in view."
    ],
    [
      "L3",
      "Act within limits",
      "Agents act inside set limits and escalate the rest. People review a sample."
    ],
    [
      "L4",
      "Run and report",
      "Agents run a step end to end, including most exceptions. People audit outcomes and tune policies."
    ],
    [
      "L5",
      "Full",
      "Agents set their own goals and limits. The book treats this as a boundary, not a target."
    ]
  ],
  "feedback": {
    "unit": [
      "You have not chosen the unit of work yet. The book hands over one decision inside a task.",
      "You hand over whole jobs. The book shows that the unit that moves to an agent is a decision inside a task.",
      "You hand over whole tasks. A task such as “process invoice” hides five decisions, and each can sit at its own level.",
      "You hand over single decisions, each at its own level. This is the grain the book recommends."
    ],
    "data": [
      "You do not yet know what your agents read. An agent that reads stale files decides on stale facts.",
      "Your agents mostly read files and handoffs. They decide on stale facts, and the chain stays low.",
      "Most data is current, but a file transfer or a manual handoff still caps some chains.",
      "You know the weakest link in each chain and you retire old interfaces. Retirement lowers risk while it adds value."
    ],
    "limits": [
      "Freedom follows what the model can do. In the book, what an agent can do never decides what it may do.",
      "Your limits live in the prompt. The book puts limits in the harness, where the agent cannot change them.",
      "Your limits sit in the harness, but they cover the whole agent. The book sets them step by step.",
      "Your limits sit in the harness, step by step, set by materiality and reversibility. They move up on evidence and down by rule."
    ],
    "owner": [
      "No one answers for your agents. The book requires a named human owner for every agent.",
      "The builders answer for your agents. The book names a business owner with the authority to stop the agent.",
      "You have named owners but no full registry. The book's rule is simple: no registry, no run.",
      "Every agent has a named owner in one registry, and approvers cannot change limits."
    ],
    "money": [
      "Money and signatures are not ring-fenced yet. Irreversible actions belong behind human gates.",
      "Agents can post or pay directly. In the book, an agent never posts through a back door.",
      "Some agents still post directly. The book routes every posting through a tool and the system of record's own checks.",
      "Agents decide, rules post, and people release money and sign. This is the book's pattern."
    ],
    "stop": [
      "You have no clear way to stop your agents. Every agent needs a stop button with a named owner.",
      "Your stop button has never been pulled. A kill switch never pulled is a hypothesis.",
      "You have tested a stop for one agent, but not for a whole platform or the whole fleet.",
      "You have tested stop levels from one agent to the whole fleet, with named owners and target times."
    ],
    "pays": [
      "You do not measure value yet. The book uses one measure: cost per completed outcome.",
      "You measure use. Licenses and prompts show adoption, not value.",
      "You measure hours or the meter price. Capacity is not cost until you act on it, and review minutes, not the meter, dominate cost.",
      "You measure cost per completed outcome and keep a contribution account for each agent."
    ]
  },
  "steps": {
    "unit": [
      "Take one task, such as “process invoice”, and list the decisions inside it.",
      "Give each decision its own level on the L0 to L5 scale.",
      "Run the agent in shadow mode first, to see where its frontier runs in your own process."
    ],
    "data": [
      "List the interfaces, files and handoffs that each agent chain reads.",
      "Find the weakest link in each chain, and fund the fix before you raise autonomy.",
      "Decide which interfaces to retire instead of rebuild. Count a retirement only when it lasts."
    ],
    "limits": [
      "Move limits out of the prompt and into the harness, where the agent cannot change them.",
      "Set a level for each step with two questions: how much harm can one wrong action do, and how easily can you detect and undo it?",
      "Write the triggers that drop a step one level automatically. Promotion stays a decision by a named body, on evidence."
    ],
    "owner": [
      "Name a business owner for every agent, with the authority to stop it.",
      "Put every agent and every version in one registry. No registry, no run.",
      "Make sure the person who approves an agent's actions cannot change its limits, instructions or tools."
    ],
    "money": [
      "Route every posting through a tool, so the system of record checks it as it would for a person.",
      "Keep the release of money and all signatures with named people.",
      "Write your “do not automate” list and agree it with your leadership team."
    ],
    "stop": [
      "Define stop levels, from pausing one agent to stopping all agents, each with a named owner and a target time.",
      "Pull each level: every quarter outside production and every year in production.",
      "Cap the time, calls and budget of each task with an operating envelope."
    ],
    "pays": [
      "Measure each agent in cost per completed outcome, including human review and fallback.",
      "Keep a contribution account for each agent: what it consumed, what it produced, and its net contribution.",
      "Sign the acceptance criteria before a pilot starts, so the pilot can end in “stop”."
    ],
    "none": [
      "Move one step up one level at a time, on evidence, with a named body deciding.",
      "Keep the demotion triggers live, so a step drops one level automatically when it must.",
      "Keep money, signatures and irreversible actions behind human gates as you scale."
    ]
  },
  "findings": [
    {
      "slug": "five-decisions",
      "short": "Five decisions",
      "head": "Frameworks build the agents. Leaders own five decisions that no framework makes."
    },
    {
      "slug": "autonomy-levels",
      "short": "Autonomy levels",
      "head": "Autonomy is set one step at a time, on a six-level scale. Materiality and reversibility set the ceiling."
    },
    {
      "slug": "harness",
      "short": "The harness",
      "head": "The harness, not the model, sets how far an agent can go. A better model does not raise the ceiling."
    },
    {
      "slug": "agents-decide",
      "short": "Agents decide, rules post",
      "head": "Agents decide. Deterministic rules post. Money and signatures stay with people."
    },
    {
      "slug": "weakest-link",
      "short": "The weakest link",
      "head": "Interfaces, not models, cap most ceilings. A chain of work runs only as high as its weakest link."
    },
    {
      "slug": "decision-in-a-task",
      "short": "A decision inside a task",
      "head": "The unit that moves to an agent is a decision inside a task, not a whole job."
    },
    {
      "slug": "kill-switch",
      "short": "The kill switch",
      "head": "Every agent needs a stop button that someone has actually pulled. A kill switch never pulled is a hypothesis."
    },
    {
      "slug": "whether-it-pays",
      "short": "Whether it pays",
      "head": "Measure agents in cost per completed outcome. Delay costs more than the meter."
    }
  ]
};
