# Consolidated owner task list

| ID | Phase | Exact owner action | Why necessary | Attempts/evidence | Dependency/impact | Validation | Status |
|---|---|---|---|---|---|---|---|
| OT-1 | P01 | Decide whether to release the private leaderboard fix before the rest of the engine, then deploy it in HelloDeploy | `july-active-quest-virtual-run` is `private_until_published` but its standings are publicly readable | Anonymous request to its `/leaderboard/data` returned 3 entries on 2027-01-01 | Exposure lasts until a deploy | The same request returns no entries | Open. Fix is its own commit on `feat/unified-leaderboard` and can be cherry-picked onto `main` |
| OT-2 | P04 | When enabling `LEADERBOARD_READ_MODEL_ENABLED`, set the same value on the Ubuntu host and on Render | Both may write to one database; an instance with the flag off does not record changes | Hosting notes; I cannot reach either host's environment | Without it, changes from the other origin wait up to an hour | Approve a test-free real change and see it within a minute | Open |
