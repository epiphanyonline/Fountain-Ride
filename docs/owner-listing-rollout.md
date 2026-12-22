# Owner listing, insurance and inbox release

## Owner workflow

1. On `/list-your-car`, an owner registers with their first vehicle and acknowledges both the listing agreement and the versioned insurance requirements at `/owner-insurance-policy`.
2. Staff independently verify the owner's identity and ownership. In Car Owner Applications, approve the owner and send the private, replaceable access code through a trusted private channel. Codes are shown once and stored only as a hash. Approved owners can sign in with that code and submit further vehicles.
3. Each vehicle is reviewed separately. Staff obtain and inspect actual insurance certificates/insurer confirmation, licence, roadworthiness and ownership evidence (do not upload sensitive documents to the public images bucket); record verification notes and confirm the declaration. Owner-driver mode is not an insurance exemption.
4. Vehicle approval creates one hidden fleet record in the same transaction. Check details, add photos in Manage Cars, then publish. Existing approved records lack links to their generated cars and must be reconciled manually rather than duplicated. Expired cover blocks new public requests and quotations; evidence renewal and cancellation must be monitored by staff. Owner-driven vehicles must be driven by the verified owner; verify the actual driver before dispatch. Platform does not issue insurance.
5. Pricing preview uses the already approved 15% marketplace fee, i.e. guide customer price = owner preferred rate / 0.85. Actual quotation and payment logic is unchanged.

## Current and expired inboxes

Unagreed, unpaid driver/vehicle enquiries with an elapsed last service date are classified as Expired in admin views, not deleted or financially cancelled. Requests scheduled today stay current (Africa/Lagos). Recurring arrangements without a known end remain current. Agreed, paid, reported transfers, disputed or in-progress requests are not silently archived. Completed/cancelled records remain in history. Admin can explicitly assign a last service date to a general support conversation; a fresh customer message reopens it. Unlinked general enquiries must not be guessed into a booking by phone/name. Quick View only counts current requests and active unread messages.

## Rollout and safeguards

The SQL migration is intended for the Car Hire Supabase project, not other Fountain projects. It removes legacy public read/write access to owner applications and public mutations of cars. The replacement authenticated server routes are part of the same release. Deploy during a coordinated change window: database migration and new app release must be together; older deployed application versions directly use these legacy grants and cannot register owners or administer fleet records once revoked. Keep a database schema backup and prior deployment available; do not undo privacy protections casually.

No existing booking or payment is deleted or updated by the migration. Existing fleet entries without a partner link are left operational pending manual insurance review; this is not a certification of those vehicles' cover. Before live operation, reconcile legacy cars and obtain insurer/legal review of the policy and manually arrange a documented process to renew/withdraw cover.

Smoke-test on a staging copy before production:
- register a new owner; approve only their registration and issue private code;
- verify an incorrect code is refused and an approved owner sees only their own vehicles;
- submit another vehicle; check that approval rejects expired/missing insurance and that repeated approval doesn't create duplicates;
- approve a valid vehicle, add a photo, publish, then confirm it can be browsed and that an uncovered journey is refused;
- ensure public API roles cannot access owner records or mutate fleet;
- test yesterday/today/multi-day/recurring requests and verify paid or reported transactions survive;
- set a support booking date, check Expired, and verify a new customer message makes it Current;
- inspect the public and rider app homepages on mobile.
