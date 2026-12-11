// Exact findings 01-08 copied verbatim from Regantih/ae-ideas-site/src/content.py.
// Do not alter any number.

export interface Finding {
  n: string;
  slug: string;
  short: string;
  head: string;
  paras: string[];
  explore: string;
  chapters: string;
  tags: string[];
  deep: string;
}

export const FINDINGS: Finding[] = [
  {
    "n": "01",
    "slug": "five-decisions",
    "short": "Five decisions",
    "head": "Frameworks build the agents. Leaders own five decisions that no framework makes.",
    "paras": [
      "Agent frameworks help engineers build agents. They handle how an agent calls a model, uses tools and keeps its state. That is the engineering problem, and it is the easier half.",
      "Frameworks do not decide which work an agent does, how far to trust it, who answers for it, how to stop it, or whether it pays. That is the management problem. No framework makes these decisions, and no vendor should make them for you.",
      "The book gives each decision a test and a tool. Together they define what <em>human-led, agent-operated</em> means in practice: people set intent and own outcomes, and agents operate inside limits that people set."
    ],
    "explore": "The five decisions",
    "chapters": "Chapter 01 (Section 01.1.3); Chapters 04, 05, 21 to 26",
    "tags": [
      "Leadership",
      "Governance"
    ],
    "deep": "<p>The book opens with one sentence: <strong>autonomy is earned when value compounds faster than risk.</strong> Some work adds risk faster than any agent adds value, so that work stays with people. The five decisions are how a leadership team applies that test.</p>\n<table><thead><tr><th>Decision</th><th>The question a leader answers</th><th>What the book gives you</th></tr></thead><tbody>\n<tr><td>Where agents act</td><td>Which decisions should an agent make, and which belong to a rule, a model or a person?</td><td>Outcome test; simplest-engine filter; use-case card, scoring and autonomy targets</td></tr>\n<tr><td>How far they are trusted</td><td>How much may this agent do alone, and what evidence moves it up or down?</td><td>L0 to L5 scale; materiality and reversibility matrix; exit criteria and demotion triggers</td></tr>\n<tr><td>Who answers</td><td>Who is accountable when this agent acts, and who may change its limits?</td><td>Agent business owner; registry and agent contract; decision rights; role catalog</td></tr>\n<tr><td>How you stop them</td><td>What stops this agent, how fast, and who may pull the switch?</td><td>Completion contract; operating envelope; human gates; five-level kill switch</td></tr>\n<tr><td>Whether it pays</td><td>Does this agent create more value than it costs, after review, incidents and fixed cost?</td><td>Cost per completed outcome; contribution account; pilots that end in a decision</td></tr>\n</tbody></table>\n<h4>Start from the outcome, not the agent</h4>\n<p>Start from an outcome that Finance can measure. Then send each candidate to the simplest engine that can do the work: a rule, a model or a solver before an agent. An agent earns its place only where the work needs investigation across sources, judgment on unstructured content and an action in a system.</p>\n<h4>From the charter</h4>\n<ul>\n<li>People set intent and own outcomes; agents operate inside limits people set.</li>\n<li>Every agent has a named human owner with the authority to stop it. Accountability never sits with a model or a vendor.</li>\n<li>Autonomy is set per step, earned on evidence and taken back by rule.</li>\n<li>What an agent can do never decides what it may do. Irreversible and outward-facing actions stay behind human gates.</li>\n<li>Use the simplest engine that works: rules before models, workflows before agents.</li>\n<li>Every action leaves a trace: who acted, for whom, under which policy, with what evidence.</li>\n</ul>"
  },
  {
    "n": "02",
    "slug": "autonomy-levels",
    "short": "Autonomy levels",
    "head": "Autonomy is set one step at a time, on a six-level scale. Materiality and reversibility set the ceiling.",
    "paras": [
      "The book uses one scale, L0 to L5, for every step of work. At L0 a person does the work. At L1 the agent assists. At L2 it prepares the action and a person approves it. At L3 it acts within limits. At L4 it runs and reports. At L5 it sets its own goals, which the book treats as a boundary, not a target.",
      "Two questions set the safe level for a step. How much damage can one wrong action do? How easily can you detect and undo it? Only small, easily reversed actions reach L4. High-value or irreversible actions stay at L2 or below.",
      "In the book's illustrative company, about 108,000 supplier invoice exceptions a year take about 36,000 human hours at L0. At L2 that falls to about 9,000 hours. At L3 it can rise a little, because the items that escalate are the hardest. The value at L3 comes from speed and from freeing people for hard cases."
    ],
    "explore": "The scale and the matrix",
    "chapters": "Chapter 01 (Sections 01.5.1 to 01.5.7); Chapter 22 (Section 22.8); Toolkit C (Section 29.4)",
    "tags": [
      "Autonomy",
      "Risk"
    ],
    "deep": "<table><thead><tr><th>Level</th><th>What the agent does</th><th>What people do</th></tr></thead><tbody>\n<tr><td>L0 Manual</td><td>Nothing</td><td>Decide and do the work. Right for rare, high-judgment events.</td></tr>\n<tr><td>L1 Assist</td><td>Retrieves, summarizes, drafts, suggests</td><td>Decide. The risk is over-trust.</td></tr>\n<tr><td>L2 Approve</td><td>Prepares the complete action</td><td>Approve each one with the evidence in view. The risk is rubber-stamping.</td></tr>\n<tr><td>L3 Act within limits</td><td>Executes inside limits on amount, risk score, counterparty class and confidence; escalates outside them</td><td>Review a sample of in-limit actions</td></tr>\n<tr><td>L4 Run and report</td><td>Runs the step end to end, including most exceptions</td><td>Audit outcomes, tune policies</td></tr>\n<tr><td>L5 Full</td><td>Sets its own sub-goals and limits</td><td>Set goals only. A boundary marker, not a target, for financial postings.</td></tr>\n</tbody></table>\n<h4>The default ceiling</h4>\n<table><thead><tr><th>Materiality per action</th><th>Easily reversible</th><th>Hard to reverse</th><th>Irreversible</th></tr></thead><tbody>\n<tr><td>Low (under USD 5,000)</td><td>Up to L4</td><td>Up to L3</td><td>Up to L2</td></tr>\n<tr><td>Medium (USD 5,000 to 250,000)</td><td>Up to L3</td><td>Up to L2</td><td>L1 to L2</td></tr>\n<tr><td>High (over USD 250,000) or regulatory</td><td>Up to L2</td><td>L1 to L2</td><td>L0 to L1</td></tr>\n</tbody></table>\n<p class=\"note\">Illustrative thresholds. The book says to set your own with internal audit.</p>\n<h4>Worked example: supplier invoice exceptions</h4>\n<p>The illustrative company receives about 900,000 supplier invoices a year. About 12% fail the three-way match.</p>\n<table><thead><tr><th>Level</th><th>How the exception is handled</th><th>Annual hours</th></tr></thead><tbody>\n<tr><td>L0</td><td>Clerk investigates order, receipt and invoice</td><td>36,000</td></tr>\n<tr><td>L1</td><td>Agent summarizes the mismatch; clerk acts</td><td>21,600</td></tr>\n<tr><td>L2</td><td>Agent proposes accept, credit or block; clerk approves</td><td>9,000</td></tr>\n<tr><td>L3</td><td>Agent resolves variances under USD 500 and under 2% of line value; 35% escalate</td><td>about 9,700</td></tr>\n<tr><td>L4</td><td>Agent resolves all but disputed or high-risk items</td><td>about 2,600</td></tr>\n</tbody></table>\n<h4>Up on evidence, down by rule</h4>\n<p>A step moves up one level at a time, on evidence, and a named body decides. Triggers drop it one level automatically: an error above a threshold, a failed data quality gate, a change in the process or the model, or an audit finding. Promotion is never automatic. A chain of work across platforms runs only as high as its weakest link.</p>"
  },
  {
    "n": "03",
    "slug": "harness",
    "short": "The harness",
    "head": "The harness, not the model, sets how far an agent can go. A better model does not raise the ceiling.",
    "paras": [
      "The harness is the set of controls around a model: identity, limits, tools, approvals, traces and the stop button. The book defines it in ten parts.",
      "A modest model inside a strong harness can run a narrow step at L3 safely. A far more capable model changes nothing until the harness changes. Capability sets what is possible. Governance sets what is allowed. The lower of the two applies.",
      "Limits sit in the harness, never in the prompt, and the agent cannot change them. The person who approves an agent's actions may not change its limits, instructions or tools. This matters because an agent can act thousands of times before a monthly review."
    ],
    "explore": "The ten parts",
    "chapters": "Chapter 01 (Section 01.2.3); Chapter 05 (Section 05.8.1); Chapter 22 (Sections 22.3, 22.8)",
    "tags": [
      "Governance",
      "Architecture"
    ],
    "deep": "<h4>The ten parts of the harness</h4>\n<ol class=\"cols\">\n<li>Identity and delegation</li><li>Registry and lifecycle</li><li>Policy and limits</li><li>Tool gateway</li><li>Model gateway</li><li>Context and memory controls</li><li>Verification and approval gates</li><li>Operating envelope and cost</li><li>Decision trace and observability</li><li>Evaluation, release and kill switch</li>\n</ol>\n<h4>Spend design effort in reverse order of changeability</h4>\n<p>Model choice is the easiest part to change later. Identity design, data contracts, interface boundaries and evidence stores are the hardest. So the book puts design effort into the hard parts first.</p>\n<h4>Why agents need new controls</h4>\n<p>Classic segregation-of-duties checks look at roles inside one application. They miss a chain: a procurement agent onboards a supplier, an ERP agent creates the vendor record, and a treasury agent builds the payment run. Each agent holds a clean role in its own system. Together, with no person between them, they can create and pay a supplier.</p>\n<ul>\n<li><strong>Chains, not people.</strong> The conflict can sit in a sequence of agents that call each other.</li>\n<li><strong>Speed.</strong> A person who holds a conflict acts a few times a day. An agent can act thousands of times before a monthly review.</li>\n<li><strong>Shared tools.</strong> Two agents that use the same tool or integration account share a role.</li>\n</ul>\n<blockquote>Capability sets the ceiling of what is possible; governance sets the level that is allowed; the lower applies.</blockquote>\n<p>No agent may propose changes to its own limits or permissions.</p>"
  },
  {
    "n": "04",
    "slug": "agents-decide",
    "short": "Agents decide, rules post",
    "head": "Agents decide. Deterministic rules post. Money and signatures stay with people.",
    "paras": [
      "In the illustrative month-end close, execution takes 30% of the hours, investigation 40% and coordination 30%. Batch jobs and bots attack the execution share. Agents attack the other 70%.",
      "The agent investigates, matches, drafts and monitors. It never posts through a back door. It proposes through a tool, and the system of record checks and authorizes the posting as it would for a person. The release of money stays with people and signed systems.",
      "Across the business, autonomy grows fastest where decisions are frequent, small and reversible, such as spend classification, IT incidents and cash matching. It stops where an action cannot be undone or a law names who signs: payments, filings, stop-work orders and decisions about people. The agent removes the investigation, not the person."
    ],
    "explore": "The posting rule by domain",
    "chapters": "Chapter 12 (Sections 12.2.2, 12.3); Chapter 01 (Section 01.4.2); Part II, Chapters 12 to 19",
    "tags": [
      "Finance",
      "Operations"
    ],
    "deep": "<table><thead><tr><th>Effort category</th><th>Share of close hours</th><th>Typical example</th></tr></thead><tbody>\n<tr><td>Execution</td><td>30%</td><td>Keying a recurring accrual</td></tr>\n<tr><td>Investigation</td><td>40%</td><td>Finding why a receipt line is open after 90 days</td></tr>\n<tr><td>Coordination</td><td>30%</td><td>Emailing a plant controller for a confirmation</td></tr>\n</tbody></table>\n<h4>Worked example: one overdue invoice</h4>\n<p>A customer owes USD 520,000 on an invoice that is 21 days overdue. The record system shows the open item but cannot explain the delay. The context layer links it to a service case about a damaged shipment with a 4% quantity shortfall, and to two similar disputes closed with a credit.</p>\n<p>A collections agent proposes a credit of USD 20,800 and a new payment date. The credit is above the agent's limit, so the harness routes it to the credit manager with the evidence. After approval, a released interface posts the credit. The agent decided; a deterministic rule posted; a person signed.</p>\n<h4>The pattern across domains</h4>\n<p>From finance and procurement to supply chain, people, IT, tax, safety and legal, the book finds one pattern. Agents investigate, match, draft and monitor. Deterministic engines compute and post. Named people sign, release money, and decide about safety and about people. Much of the value comes from faster decisions and released working capital, not saved hours.</p>"
  },
  {
    "n": "05",
    "slug": "weakest-link",
    "short": "The weakest link",
    "head": "Interfaces, not models, cap most ceilings. A chain of work runs only as high as its weakest link.",
    "paras": [
      "The illustrative company runs 620 interfaces and 140 software bots across four ERP-class systems, a mainframe and many cloud applications. About 200 of those interfaces are nightly file jobs.",
      "An agent that reads stale files decides on stale facts. A chain of work across platforms runs only as high as its weakest step. In the book's words, a company that buys agents before it fixes records, interfaces and context buys wrong actions at machine speed.",
      "The plan retires 93 of the 620 interfaces instead of rebuilding them. The book calls the 93 retirements the transformation number, not cleanup. Retirement is the one move that lowers risk while it adds value: each retired flow is a failure point, a credential and a test that no longer exist."
    ],
    "explore": "The 620-interface inventory",
    "chapters": "Chapter 10 (Sections 10.1, 10.2, 10.12); Chapter 01 (Section 01.4.2); Chapter 26 (Section 26.2)",
    "tags": [
      "Architecture",
      "Data"
    ],
    "deep": "<p>The first extraction found 1,140 raw interface entries. Removing duplicates brought that to 620, a 46% reduction that the book calls typical where several middleware layers exist (illustrative).</p>\n<table><thead><tr><th>Disposition</th><th>Interfaces</th></tr></thead><tbody>\n<tr><td>Retired</td><td>93</td></tr>\n<tr><td>Integration platform flows</td><td>372</td></tr>\n<tr><td>Event streams</td><td>62</td></tr>\n<tr><td>Tools that agents call</td><td>55</td></tr>\n<tr><td>Agent contracts</td><td>38</td></tr>\n<tr><td><strong>Total</strong></td><td><strong>620</strong></td></tr>\n</tbody></table>\n<p>The 93 retirements: 31 obsolete reports, 22 duplicate feeds, 12 bot flows tied to old screens, and 28 interfaces to systems already gone.</p>\n<h4>When a retirement counts</h4>\n<p>Count a retirement only when it lasts: the flow is switched off, its users confirm that no workaround replaced it, and the outcome it served holds or improves for two quarters. People approve every retirement at a human gate. Agents never do.</p>\n<blockquote>Before a layer gets a bigger budget, show evidence that the layer beneath it is ready. A board that funds agents first and data second pays twice.</blockquote>"
  },
  {
    "n": "06",
    "slug": "decision-in-a-task",
    "short": "A decision inside a task",
    "head": "The unit that moves to an agent is a decision inside a task, not a whole job.",
    "paras": [
      "“Process invoice” sounds like one task. The book shows that it hides five decisions: is it a duplicate, which order does it match, is the variance in tolerance, who approves it, and is it payable. Each decision can sit at its own level.",
      "Research supports this grain. In a preregistered study of 758 consultants, AI raised output and quality on tasks inside its frontier, but made consultants 19 percentage points less likely to be correct on a task outside it. Shadow mode shows where that frontier runs in your own process.",
      "In the illustrative plan, the accounts payable agent reaches L3 for small, in-limit variances in month 22. About 44% of the clerk's time is released, and the team absorbs it by not refilling posts. Every agent has a named business owner, and the rule is simple: no registry, no run."
    ],
    "explore": "Roles and the people plan",
    "chapters": "Chapter 24 (Sections 24.1.4, 24.3, 24.7.1, 24.10); Chapter 05 (Section 05.11)",
    "tags": [
      "People",
      "Organization"
    ],
    "deep": "<h4>Adoption is not absorption</h4>\n<p>Drawing on Iavor Bojinov of Harvard Business School, the book separates three stages: experimentation, adoption and absorption. Count a use case as absorbed only when three things are true: its role cards changed, its process map changed, and an operating KPI moved. Licenses issued and prompts sent are evidence of adoption, not absorption.</p>\n<h4>The accounts payable clerk, month by month (illustrative)</h4>\n<ul class=\"timeline\">\n<li><b>Month 14</b> The Americas entities go live on the new core.</li>\n<li><b>Month 16</b> The exception agent runs in shadow.</li>\n<li><b>Month 18</b> It reaches L2.</li>\n<li><b>Month 22</b> It reaches L3 for the green band in one entity; the clerk moves to the exception analyst role.</li>\n<li><b>Month 26</b> Broad L3 for the green band. Everything outside it stays at L2.</li>\n</ul>\n<h4>The people plan (illustrative)</h4>\n<table><thead><tr><th>Area (people)</th><th>Released (FTE)</th><th>Redeployed</th><th>By attrition</th></tr></thead><tbody>\n<tr><td>Record-to-report (110)</td><td>25.4</td><td>12.0</td><td>13.4</td></tr>\n<tr><td>Order-to-cash (95)</td><td>23.8</td><td>10.0</td><td>13.8</td></tr>\n<tr><td>Accounts payable (85)</td><td>25.5</td><td>8.0</td><td>17.5</td></tr>\n<tr><td>Procurement (140)</td><td>35.0</td><td>21.0</td><td>14.0</td></tr>\n<tr><td>Supply planning (90)</td><td>18.0</td><td>18.0</td><td>0.0</td></tr>\n<tr><td><strong>Total (520)</strong></td><td><strong>127.7</strong></td><td><strong>69.0</strong></td><td><strong>58.7</strong></td></tr>\n</tbody></table>\n<h4>New roles</h4>\n<p>Agents are owned by a role. The book's role catalog includes the agent business owner, agent supervisor, agent instruction designer, AgentOps analyst, evaluation engineer, AI controls analyst, AI FinOps analyst and platform agent specialist.</p>"
  },
  {
    "n": "07",
    "slug": "kill-switch",
    "short": "The kill switch",
    "head": "Every agent needs a stop button that someone has actually pulled. A kill switch never pulled is a hypothesis.",
    "paras": [
      "The book uses one kill-switch scale with five levels. K1 pauses one agent version. K2 revokes one tool. K3 revokes the agent's identity everywhere. K4 stops every agent on one platform. K5 stops the whole fleet.",
      "Each level has a named owner and a target time, from 5 minutes for K1 to 60 minutes for K5 (illustrative). K5 needs any two of the CFO, CIO and CISO. When K4 or K5 fires, agents fall back to L1: they suggest, and people act.",
      "Test each level every quarter outside production and every year in production. Stopping is only one control. The operating envelope caps the time, calls and budget of each task, and demotion triggers move a step down one level automatically. Promotion is never automatic."
    ],
    "explore": "K1 to K5",
    "chapters": "Chapter 05 (Sections 05.5.3, 05.8.4); Chapter 23 (Sections 23.3, 23.4); Chapter 01 (Section 01.5.5)",
    "tags": [
      "Risk",
      "Operations"
    ],
    "deep": "<table><thead><tr><th>Level</th><th>Action</th><th>Who may trigger</th><th>Target time</th></tr></thead><tbody>\n<tr><td>K1 Pause agent version</td><td>Registry status to suspended; new triggers queued</td><td>Agent owner or on-call AgentOps engineer</td><td>5 min</td></tr>\n<tr><td>K2 Revoke tool scope</td><td>Gateway disables one tool or scope for all agents</td><td>Tool owner, security operations</td><td>5 min</td></tr>\n<tr><td>K3 Revoke identity</td><td>Identity provider disables the agent everywhere</td><td>Security operations</td><td>15 min</td></tr>\n<tr><td>K4 Platform stop</td><td>All agents on one platform fall back to L1</td><td>CISO or named delegate</td><td>30 min</td></tr>\n<tr><td>K5 Fleet stop</td><td>All agents on all platforms fall back to L1</td><td>Any two of CFO, CIO, CISO</td><td>60 min</td></tr>\n</tbody></table>\n<p class=\"note\">Target times are illustrative.</p>\n<h4>Outside agents at the front door</h4>\n<p>Supplier, bank and customer agents that call your systems are treated like a new trading partner that never sleeps: one door, the least access it needs, and closer watch than your own agents. They earn trust in tiers, from T0 (unknown, logged and refused) to T3 (act within limits, after 90 days at the read tier without a material finding). No tier allows payment release, bank-data changes, credit-limit changes or user administration. Revocation happens at the gateway within five minutes (illustrative target).</p>"
  },
  {
    "n": "08",
    "slug": "whether-it-pays",
    "short": "Whether it pays",
    "head": "Measure agents in cost per completed outcome. Delay costs more than the meter.",
    "paras": [
      "Vendors price agent work in many ways, and meter prices differ by more than ten to one for the same task. The book compares agents on one measure only: cost per completed outcome, including human review and fallback. Human review minutes, not the meter, dominate that cost.",
      "In the illustrative business case, tripling every agent meter moves the program's net present value by USD 6.5 million. A one-year delay moves it by USD 23.3 million. Spend negotiation time on delivery terms, data access and exit rights.",
      "A first screen for the illustrative company shows about USD 153 million in one-time cash and USD 43.9 million a year in recurring gross benefit, before costs. The largest items are spend and inventory, not finance headcount. Autonomy pays most where it changes decisions on large flows of money."
    ],
    "explore": "The business case",
    "chapters": "Chapter 21 (Sections 21.7, 21.11); Chapter 01 (Section 01.9.2); Chapter 25 (Section 25.4); Chapter 26 (Section 26.6)",
    "tags": [
      "Value",
      "Finance"
    ],
    "deep": "<h4>First-screen sizing (illustrative, before costs)</h4>\n<table><thead><tr><th>Lever</th><th>One-time cash (USD M)</th><th>Recurring gross (USD M/yr)</th></tr></thead><tbody>\n<tr><td>Finance capacity (half realized)</td><td>0</td><td>4.4</td></tr>\n<tr><td>Receivables (DSO 52 to 45.5 days)</td><td>89.0</td><td>8.0</td></tr>\n<tr><td>Inventory (minus 8%)</td><td>64.0</td><td>11.5</td></tr>\n<tr><td>Spend leakage (1.0%)</td><td>0</td><td>20.0</td></tr>\n<tr><td><strong>Total</strong></td><td><strong>153.0</strong></td><td><strong>43.9</strong></td></tr>\n</tbody></table>\n<p>The recurring total is about 0.88% of revenue. If the interfaces that feed these levers stay manual, the levers stay at L1 and most of the USD 43.9 million does not arrive.</p>\n<h4>Two rules of method</h4>\n<ul>\n<li><strong>Capacity is not cost until you act on it.</strong> Released hours become savings only through attrition, redeployment or avoided hiring, and the case must say which.</li>\n<li><strong>Working capital release is one-time cash; its carrying-cost saving is recurring.</strong> Never add the two as if they were the same kind of number.</li>\n</ul>\n<h4>Pilots that end in a decision</h4>\n<p>A pilot answers one question: should this agent move toward production, and at which level? Acceptance criteria are signed before the build and never adjusted after the results arrive. A pilot that cannot end in “stop” is not a pilot. A stop on evidence is a result.</p>\n<p>Keep a contribution account for each agent: what it consumed, what it produced, and its net contribution after every cost.</p>"
  }
];

export const GLOSSARY: [string, string][] = [
  [
    "Harness",
    "The controls around an agent (limits, tools, approvals, traces, stop) that set its autonomy ceiling."
  ],
  [
    "Agent registry",
    "The enterprise record of every agent and version. No registry, no run."
  ],
  [
    "Agent contract",
    "The versioned spec that auditors read first: owner, goal, tools, limits, envelope, evaluation, kill-switch owners."
  ],
  [
    "Cost per completed outcome",
    "All costs, including human review and fallback, per finished business outcome."
  ],
  [
    "Contribution account",
    "What an agent consumed and produced, and its net contribution after every cost."
  ],
  [
    "Capability versus permission",
    "What an agent can do versus the level it is allowed. The lower applies."
  ],
  [
    "Operating envelope",
    "The cap on the time, calls and budget of each task."
  ],
  [
    "Weakest link",
    "A chain of work runs only as high as its weakest step."
  ]
];
