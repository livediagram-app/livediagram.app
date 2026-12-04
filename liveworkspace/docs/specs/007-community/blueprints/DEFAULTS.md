# Community blueprint defaults

One row per default applied where a spec is silent. Each code is cited in its blueprint's "Defaults ledger".

| #    | Blueprint   | Default applied                                                                                     |
| ---- | ----------- | --------------------------------------------------------------------------------------------------- |
| COM1 | community   | Load More stops at offset 2,400 (`nextOffset: null`).                                               |
| COM2 | community   | a report answers the same `204` whether or not it hid the post.                                     |
| COM3 | community   | an unknown stored category reads as `other`, and a malformed `tags` column as no tags.              |
| COM4 | community   | the sweep stamps a post the app's door did not answer for, so it waits a full interval.             |
| COM5 | bug-reports | the redaction bars are slate 300 on a light page and slate 600 on a dark one, 3 px round.           |
| COM6 | bug-reports | a card write refused 400 or 404 clears the cached plan outline and is tried once more.              |
| COM7 | bug-reports | the offline queue keeps 3 reports; a fourth is not kept, and the dialog says it could not be saved. |
