# GR Studios Music policy review items

**Status: Draft only. Do not treat the policy text as approved, legally reviewed, or published.**

The website and Android legal screens currently display a draft banner. Resolve these items and obtain qualified legal review before removing that banner or using the proposed effective date.

## Business identity and legal process

- Confirm the legal contracting entity behind the GR Studios AI brand and its principal business/mailing address.
- Confirm the business domicile, governing law, forum, and any required consumer dispute procedure. The repository does not verify these facts.
- Confirm whether `support@grstudios.shop` is the intended support, privacy, refund, and copyright-notice address. It appears in the Music Support Center and business signature.
- Confirm the actual minimum age and parental-consent rules for each market.
- Confirm whether GR Studios AI has a registered copyright/DMCA agent, and provide the verified agent name/address and formal notice/counter-notice process if required. The existing DMCA page contains notice elements but no verified agent details.

## Subscription sales and customer support

- Confirm the advertised plans, prices, currency, monthly renewal interval, applicable taxes, feature descriptions, and whether the plans are actively offered. Source currently advertises Download at $5.99/month and Artist Pro at $19.99/month; server code creates or reuses Stripe monthly prices.
- Confirm that cancellation requests sent to the support address are monitored and processed. The current account page has no subscription portal or cancellation endpoint.
- Specify cancellation cutoff and effective date, whether a customer retains access through a paid period, and a reasonable response target. The current backend records period end but does not preserve a cancellation-at-period-end policy.
- Approve a refund review process for duplicate charges, unauthorized transactions, failed/canceled renewals, technical failures, and legally required withdrawals/refunds. There is no in-app refund flow or stated response deadline.
- Fix or explicitly resolve the download demo bypass before representing paid download access as a reliably enforced entitlement. The website's Downloads page sets a client-side `gr_is_paid_subscriber` flag in its “Demo Mode” control. The Android project has no purchase or authenticated download-entitlement endpoint.
- Verify that Stripe's subscription state is securely connected to Artist Pro access and to every claimed download benefit. The website checks profile fields in some places while Stripe subscription records are stored separately; the source does not demonstrate consistent entitlement enforcement.
- Decide what happens to features and locally downloaded files after cancellation, expiration, or refund. Current source does not define a complete rule.
- Verify Stripe Checkout's actual production configuration, plan labels and receipts. No fixed Stripe price IDs or customer self-service portal are defined in the inspected source.

## Privacy practices and data operations

- Confirm whether any analytics, advertising, support, email, hosting, or other processors are enabled in the deployed environment. No complete subprocessor inventory is in the repository.
- Confirm provider data regions and international-transfer terms for Firebase/Google, Stripe, Cloudflare R2, Supabase, and the deployed hosting environment.
- Set retention periods for account/profile records, listening history, messages, notifications, user uploads, operational logs, and subscription/transaction records.
- Implement and document an account closure/deletion workflow. The inspected source has no user-facing account-deletion endpoint; account sign-out is not deletion.
- Confirm how account deletion affects public creator releases, messages, profile/media objects, local browser state, Stripe records, and provider backups.
- Verify the Firestore rules and media access controls against the data described in the policy. This task did not audit or change Firebase Security Rules.
- The existing Firestore rules include `allow read: if true` for the `/playlists/{playlistId}` collection, which is also used by playlist conversion code. Confirm those documents contain only public information or tighten the rules before allowing private user playlists there. The website lint currently reports eight open-read warnings in Firestore rules; review each collection's intended public visibility before production.
- Confirm the intended scope, limitations, backup, and recovery story for the website's client-side message encryption. Native Android messaging does not implement the same complete feature.
- Confirm whether local-storage likes, playlists, artist cache, preferences, and listening outbox match intended product behavior and privacy disclosures.
- Confirm applicable privacy rights, age rules, notice obligations, and response timelines with counsel for the markets served.

## Content rights and policy approval

- Confirm the narrow operational license needed to host, process, display, stream, and deliver creator-submitted content. No company ownership claim is included; this proposed license still needs owner/legal approval.
- Confirm the license for downloadable master files, whether subscription downloads are temporary or retained, and restrictions after a plan ends.
- Verify GR Studios AI's rights or licenses for all catalog music, artwork, video, and public media before making rights representations.
- Confirm the proposed effective date (October 20, 2026) or replace it with the actual approval/publication date.
- Have qualified counsel review all three policies, especially recurring billing, cancellation, refund, content license, consumer rights, liability, privacy, and jurisdiction provisions.
