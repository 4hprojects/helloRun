# Songkran Splash Run 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-29](../../ROADMAP.md)

## Hold

The event is a private draft. Do not publish it until the 2027 festival schedule is
confirmed. The dates on the draft (April 10-16, proof by April 30, 2027) are provisional.

## Production record

Saved as a draft on December 30, 2026: event `6b342106551588b1a69acc87`, certificate template `6b342106551588b1a69acc8d`. Signed
out, the event page returned 404 and the event listing and sitemap did not mention it. No
badges exist yet.

## Create the draft

```bash
npm run event:create-songkran-splash-run-draft              # dry run, writes nothing
npm run event:create-songkran-splash-run-draft -- --apply   # save the draft
```

The command cannot publish and leaves an existing event unchanged.

## Before publishing

1. Record the official schedule and its source in the campaign research note.
2. Update the dates and remove the provisional wording in the content file and on the draft.
3. Put the dates on the artwork and replace the draft's images.
4. Publish through the admin event pages, then confirm that the badges were created and the
   certificate template is active. This path has not been rehearsed for this draft.
