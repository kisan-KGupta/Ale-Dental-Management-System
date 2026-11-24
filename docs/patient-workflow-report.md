# How patients reach the dental chair

Reception has three starting points. A website request waits for staff confirmation. A receptionist can also book an appointment directly, including by phone or during a previous visit. A walk-in arrives without an appointment. At the chair these become two paths: scheduled arrival or walk-in.

| Step | Mira, new patient | Arun, returning patient |
| --- | --- | --- |
| Arrival | Requests a slot online. Reception confirms the branch, dentist and time. | Walks into another branch with his patient card. |
| Identity | Reception checks for an existing identity before assigning a patient ID. | Reception verifies the card and links his existing ID to the branch. |
| Visit | Reception checks Mira in. The dentist records completed work. | Reception opens a walk-in visit. The dentist records completed work. |
| Billing | Example invoice NPR 1,500. Cash receipt NPR 1,500. Balance zero. | Example invoice NPR 2,000. Cash receipt NPR 800. Balance NPR 1,200. |
| Day-close | If both receipts were posted today at one branch, that branch would show NPR 2,300 collected. | When the visits are at different branches, each branch reports its own receipts. The later NPR 1,200 collection belongs to its payment date. |

Both examples use fictional patients and illustrative prices. Referral, emergency and follow-up describe why someone comes in. Any can enter through a scheduled appointment or a walk-in.

## Reference

Open Dental documents checking existing identities during [online scheduling](https://www.opendental.com/manual/webschednewpatsetup.html) and applying a [patient payment](https://opendental.com/manual/payment.html) to outstanding charges. The three entry routes above describe Ale Dental.

## Verified with local PostgreSQL on 21 November 2026

A synthetic dentist started a saved visit and submitted a prescription. The prescription appeared in the visit history. Staff created a lab order, recorded collection, entered a flagged finding, verified it and released it. In the signed-in browser the report displayed the saved finding and verifier. Reception issued a lab invoice of NPR 250 and collected NPR 100. The saved patient statement returned NPR 150 outstanding. Visit and lab transitions used authenticated requests. Report viewing, invoice issue and collection used the browser.

A second synthetic browser journey used the staff screens for order entry, collection, result entry, verification, release and print. The released report remained visible in print mode. An authorised dentist reopened it through its QR link after login. A user at another branch received a 403. Reception issued a lab bill of NPR 250, collected NPR 100, then issued a dental bill of NPR 750 on credit. PostgreSQL and the patient statement reconciled to two invoices, NPR 1,000 billed, NPR 100 paid and NPR 900 due.
