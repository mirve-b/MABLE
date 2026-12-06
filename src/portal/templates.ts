/**
 * Starting points for proposals and contracts. Owner edits them in Settings, then per client:
 * fill the [blanks] in the boxes above the text, change clauses, Export PDF.
 *
 * Format: "# " heading, "## " sub-heading, "- " bullet, blank line between paragraphs.
 * Anything in [square brackets] that's left over is a blank to fill in by hand.
 *
 * Not legal advice: have a lawyer where you operate check the contract once before first use.
 */

export const PROPOSAL = `# Project Proposal

Prepared for: [Client]
Prepared by: [Studio]
Date: [Date]
Project: [Project title]

## 1. Project overview

[The brief]

## 2. Scope of work

Services: [Services]

[Plan]

## 3. Project timeline

| Phase | Task | Completion date |
[Timeline]

Estimated [Weeks] weeks from kickoff, assuming feedback within [Feedback days] working days at each step. Delays in feedback move the timeline by the same amount.

## 4. How we work

- Kickoff: we meet, agree goals, and collect everything we need from you.
- Design: first concepts, then one direction refined together.
- Build: we make it real, tested on every screen that matters.
- Launch: we hand over the final files and put it live.

Everything happens in your project loop at [Studio site]/loop: updates, requests, invoices and progress, in one place.

## 5. Investment

[Fee breakdown]

Total: [Total] [Currency], excluding taxes where applicable.

## 6. Payment

- [Deposit %]% deposit to start, invoiced on signing.
- The rest on completion, before final files are released.
- Invoices are due within [Payment days] days.

## 7. Not included

- Third-party costs such as fonts, stock assets, hosting, domains, plugins or printing, unless listed above.
- Copywriting, photography or translation, unless listed above.
- Work beyond the scope above. We'll quote it separately before starting.

## 8. Next steps

- Reply to accept, or ask us anything. This proposal is valid for 30 days from the date above.
- We send the contract and the deposit invoice.
- Once both are signed and paid, your loop opens and we start.

## 9. Acceptance

Signed for [Client]

Name: ______________________    Signature: ______________________    Date: __________

Signed for [Studio]

Name: ______________________    Signature: ______________________    Date: __________
`;

export const CONTRACT = `# Services Contract

Created by: [Studio]
Created for: [Client]
Date: [Date]

This agreement is made on [Date] between:

- [Studio], [Studio address], [Studio email] ("the Studio"), and
- [Client], [Client address], [Client email] ("the Client").

## 1. Services

1.1 The Studio will provide the following services: [Services].

1.2 The deliverables are:

[Plan]

1.3 Anything not listed above is out of scope. Extra work will be quoted in writing and only started once the Client approves it.

## 2. Timeline

2.1 The project starts once this agreement is signed and the deposit is paid.

2.2 The estimated timeline is [Weeks] weeks. It depends on the Client giving feedback, content and approvals within [Feedback days] working days of each request. Delays on the Client's side extend the timeline by the same amount.

## 3. Fees and payment

3.1 The total fee is [Total] [Currency], excluding taxes where applicable.

3.2 Payment schedule: [Deposit %]% deposit on signing, the rest on completion.

3.3 Invoices are due within [Payment days] days of issue. Late payments may pause work until they are settled.

3.4 Third-party costs (fonts, stock assets, hosting, domains, plugins, printing) are paid by the Client, or passed on at cost with prior approval.

## 4. Feedback and revisions

4.1 Each stage includes [Revision rounds] rounds of revisions. Further rounds, or changes to an approved stage, are billed at [Hourly rate] per hour.

4.2 Feedback and approvals are given through the project portal or by email. Approval of a stage is final for that stage.

## 5. Client responsibilities

5.1 The Client provides content, access, logins and information the Studio needs, on time.

5.2 The Client confirms it has the rights to any material it provides, and that this material does not break any law or anyone else's rights.

## 6. Ownership and intellectual property

6.1 On full payment, the Client owns the final approved deliverables, including the right to use, change and register them.

6.2 Until full payment, all work remains the property of the Studio.

6.3 Concepts, sketches and directions that were not chosen remain the property of the Studio.

6.4 The Studio keeps ownership of its own tools, code libraries, templates and know-how used to make the work, and grants the Client a permanent licence to use them as part of the deliverables.

6.5 Third-party assets (fonts, stock images, plugins) stay under their own licences.

6.6 The Studio may show the work in its portfolio and on social media once it is public, unless agreed otherwise in writing.

## 7. Confidentiality

7.1 Both sides keep the other's private information confidential and only use it for this project. This continues after the agreement ends.

## 8. Warranties and liability

8.1 The Studio will carry out the work with reasonable skill and care.

8.2 The Studio is not responsible for issues caused by third-party services, hosting, or changes made by others after handover.

8.3 Each side's total liability under this agreement is limited to the total fee paid. Neither side is liable for indirect or consequential losses, such as lost profits.

## 9. Ending the agreement

9.1 Either side may end this agreement with [Notice days] days' written notice.

9.2 If the Client ends it, the Client pays for all work done up to that date, and the deposit is non-refundable.

9.3 If either side seriously breaks this agreement and does not fix it within [Notice days] days of written notice, the other side may end it straight away.

9.4 On ending, the Client receives the work it has paid for.

## 10. General

10.1 The Studio works as an independent contractor, not an employee.

10.2 Neither side is responsible for delays caused by events outside its control.

10.3 This agreement is the full agreement between the two sides and replaces anything discussed before. Changes must be in writing and agreed by both.

10.4 If any part of this agreement is found invalid, the rest still applies.

10.5 This agreement is governed by the laws of [Country / state], and disputes go to the courts there.

## Signatures

For the Studio: [Studio]

Name: ______________________    Signature: ______________________    Date: __________

For the Client: [Client]

Name: ______________________    Signature: ______________________    Date: __________
`;

export const DEFAULT_TEMPLATES = { proposal: PROPOSAL, contract: CONTRACT } as const;

/** every distinct [blank] in the text, in the order they first appear */
export const blanksIn = (text: string) => [...new Set([...text.matchAll(/\[([^[\]\n]{1,40})\]/g)].map((m) => m[1]!))];

/** blanks that hold a list: one item per line, printed as bullets */
export const LIST_BLANKS = new Set(["Plan", "Fee breakdown"]);
/** blanks that take a few lines of plain text */
export const LONG_BLANKS = new Set(["The brief"]);
/** blanks that become table rows: "Task | date" per line, phases numbered for you */
export const TABLE_BLANKS = new Set(["Timeline"]);

/** Put the typed values into the text; anything left empty stays as a [blank]. */
export function fillBlanks(text: string, values: Record<string, string>) {
  return Object.entries(values).reduce((out, [key, raw]) => {
    const value = raw.trim();
    if (!value) return out;
    const lines = value
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const filled = TABLE_BLANKS.has(key)
      ? lines
          .map((l, i) => {
            const [task = "", date = ""] = l.split("|").map((c) => c.trim());
            return `| ${i + 1} | ${task} | ${date} |`;
          })
          .join("\n")
      : LIST_BLANKS.has(key)
        ? lines.map((l) => `- ${l.replace(/^-\s*/, "")}`).join("\n")
        : value;
    return out.split(`[${key}]`).join(filled);
  }, text);
}
