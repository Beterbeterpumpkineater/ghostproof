export const fields = ["opening", "pay", "process", "update", "decision"] as const;
export type Field = (typeof fields)[number];
export type Graded = {
  grade: "B" | "A";
  reviewed: string;
  counts: Record<Field, [number, number]>;
  within: number;
  offers: number;
  missing: number;
  below: number;
  example: {
    published: string;
    delivered: string;
    minimumCents: number;
    maximumCents: number;
    offeredCents: number;
  } | null;
};

export const held = {
  "no-participation": [
    "No verified hiring history",
    "Participation is voluntary. We have no permission to show this employer’s records. You can ask about pay and interview steps directly.",
  ],
  dispute: [
    "The employer disputed a finding",
    "The grade stays off while a separate reviewer checks the original evidence and the correction.",
  ],
  uncertain: [
    "One original pay record is missing",
    "That record could change the grade. A later edit cannot establish what applicants first saw.",
  ],
  "link-mismatch": [
    "Two records disagree about a recipient",
    "The number of replies matches. The evidence linking a decision to the right interview does not. We need that link to check the deadline.",
  ],
  "link-custody": [
    "The records share a source",
    "Copies of the same export can omit the same interviews. We need a separate record of who entered the process and received a decision.",
  ],
  identity: [
    "We can’t confirm this employer",
    "A similar name or job title is too little to go on. We need a verified link to the employer that made the offer.",
  ],
  withheld: [
    "Permission expired",
    "The review period ended. The employer record stays private until the evidence and permission are checked again.",
  ],
} as const;

export type Snapshot = {
  cases: Record<string, Graded | { hold: keyof typeof held }>;
  method: string;
  thresholds: [number, number, number];
};

export const labels = {
  opening: "Openings",
  pay: "Base pay",
  process: "Hiring steps",
  update: "First update",
  decision: "Final decision",
};

export function effort(allWork: boolean, required: boolean, samePath: boolean) {
  const interviews = 45 + 45;
  const assignment = required ? 60 : 0;
  const duration = samePath ? interviews + assignment : Math.max(interviews, assignment);
  const counted = allWork ? duration : interviews;
  const cap = 90;
  return { duration, counted, over: Math.max(0, counted - cap) };
}

export const questions = {
  opening: "Is the team hiring for this position now, and is the location confirmed?",
  pay: "Does the advertised minimum apply to base pay for my level and location, before bonuses?",
  process: "Will there be a take-home task, and how long should it take?",
  update: "When will I hear about the next step, and how will you contact me?",
  decision: "When should I expect a final answer after the first interview?",
};
