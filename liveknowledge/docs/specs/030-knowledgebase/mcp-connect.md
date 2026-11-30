# Connect

Status: **built, seen in a browser on 2026-11-21** (light and dark, 1440 and 390 wide; the status flip through a
scripted MCP client that registered, signed in on the consent page (then this app's, since moved to the one MCP: liveworkspace/docs/specs/021-mcp/mcp.md "The app MCPs fold in") and read over the local MCP worker, not through a
real AI app). The [Connect UI blueprint](blueprints/mcp-connect-ui.md)
has the detail.

Owner, 2026-11-21: "I would also like a tab at the bottom for MCP Connect, which guides the user through connecting to
the MCP from the AI app so it can read and write to the knowledgebase".

The knowledgebase's fourth view, after Insights: a guided setup, step by step, that connects an AI app to this
knowledgebase over the MCP server, then shows it connected. It replaces the **Connect an Agent** dialog: AI
Knowledge's **Connect an Agent** buttons open this view.

## The tab

- **Connect MCP**, with a plug icon, the fourth tab in the footer: **Pages | Ask | Insights | Connect MCP**
  ([Search and Ask](search-and-ask.md) "The views"). Its address is `?view=connect`. Its hover card: "Connect an AI
  App", "Connect Claude, ChatGPT, Cursor or another AI app so it can read and write these pages."
- "Connect MCP" (owner 2026-11-22, was "Connect"): the tab and the view's heading say what it connects. On a phone
  it keeps "Connect" (the others are Pages, Ask, AI).
- **Signed out** (a share link's visitor included): a press opens a dialog over the knowledgebase, a sheet on a
  phone, as Ask's gate does: "Sign In to Connect an AI App", why (connecting makes a token for your account), and
  **Sign In**. The address followed from a link shows the same words in the view.
- **Offline**: the tab stays, quieter and going nowhere; its hover card says "Connect Needs Syncing", the one
  reason the other views give, and **Sync Knowledgebase**.
- Not offered where the views are not (an embed, zen mode, a workbench, the welcome flow, a Community visitor, a
  link confined to one page).

### Closing the tab

Owner, 2026-11-24: "let me remove the Connect MCP page from a Knowledgebase by clicking an X to the right of the name
in the tab when it is open, but not when it is not open. Save a setting to my account [...] this affects just me
across all knowledgebases".

- **The X.** While Connect MCP is the open tab, an **X** sits right of its name, inside the tab; on any other view
  the tab has no X. It is a button named "Hide Connect MCP", with the tooltip "Hide Connect MCP. Settings, Appearance
  brings it back", a pointer cursor and the tabs' focus ring. On a phone it is the same, in the footer's view row, where the open tab alone shows its name ("Connect") beside its X and
  the other views show their icons ([The page surface](page-surface.md) "The footer").
- **Pressing it** hides the tab and moves to **Pages** in place (the view's address is replaced, so Back does not
  return to a view that is gone), and turns off **Show Connect MCP**, an account setting of liveknowledge's own
  ([User preferences](../007-editor/user-preferences.md) `showConnectMcp`): the tab is gone in every knowledgebase,
  on every device the person signs in on, until they turn it back on in **Settings, Appearance, Interface**. Then it
  returns in every knowledgebase.
- **It is one person's.** Nobody else's tabs change: each person's footer reads their own setting.
- **Signed out** (a guest, a share link's visitor): no X. Connect does not open for them (the gate above), and
  where its address is followed from a link the view shows the sign-in words with no X: a guest has no account for
  the choice to follow.
- **Links still open it.** An address with `?view=connect` (a help article, a bookmark) and AI Knowledge's **Connect
  an Agent** still open the view with the setting off: the tab shows while it is open, with its X, and leaves once
  another view is chosen. The Connect tour's first step points at the tab, so with the tab hidden that step's card
  shows without a spotlight; the later steps open the view and spotlight it as before.

## The view

The header: "Connect" and its line, "Connect an AI app over MCP so it can read and write this knowledgebase." Under
it, the steps, numbered, in one column; beside them on a wide screen (one column below 1,024 px, after the steps)
**Already Connected** and **Other Ways In**.

1. **Pick Your AI App.** Six cards in a group a person picks one of: **Claude** (the web and the desktop app),
   **Claude Code**, **ChatGPT**, **Cursor**, **VS Code** and **Other App** (anything that speaks remote MCP). Each
   a generic icon for its kind (never a company's logo), its name and one line. Claude is picked at first; the
   choice is kept in this browser.
2. **Add liveknowledge to <App>.** The app's own steps, the ones the Build with AI page shows
   (`@liveworkspace/marketing-site` `aiClients`, one list for both): menu names in bold, a button that opens the
   app's settings where there is one (Claude's connectors, ChatGPT's settings, Cursor's and VS Code's one-click
   install), and the address, command or JSON to copy, each with **Copy** and "Copied" for two seconds. The address
   is liveworkspace's one MCP, `https://mcp.liveworkspace.app/mcp` when hosted, and the connection is named `liveworkspace` in every app (the same on every product's page), with liveknowledge to keep ticked on the approval page. A closing line where the app's
   menus move or its plan matters.
3. **Approve and Choose Access.** Your app opens a liveknowledge page titled Connect and the app's name. Check the
   site it says the access is sent to, switch on **Read-only access** if the app should only read, and choose
   **Connect**. Approving makes an API token named for the app, revoked in Settings, API Tokens. Then what it may do
   here, three rows, each with what it means and whether this person's connection gets it:
   - **Reads**: search and read every page, with how far each can be trusted. Every role.
   - **Suggests Edits**: propose a change for a person to accept, start a page, ask for approval, comment. An
     Editor's or a Participant's connection, unless Read-only access was chosen. A Viewer's never.
   - **Writes**: replace a page's writing and move pages, directly, as far as the knowledgebase's
     [AI Editing](ai-editing.md) allows. Only an Editor's connection, unless Read-only access was chosen
     ([Knowledgebase for agents](../024-agents/knowledgebase-for-agents.md) "Share roles": a Participant's token
     suggests and never writes). There is nothing to allow per connection (owner 2026-11-30, Work Tracker 1542):
     an Editor's row reads "As AI Editing Allows" and the line under the rows "How far it writes is this
     knowledgebase's AI Editing, the same for every agent: Suggest Edits Only, the default, keeps every change a
     suggestion." with **Open AI Editing** (the AI Editing dialog); anyone else's row reads "Only an Editor's" and
     its line that only an Editor's connection writes pages, as far as AI Editing allows.
     And one line: the connection acts for you and reaches every knowledgebase you can open, so name this one
     (its name, in quotes) when you ask.
4. **Check It Worked.** A status that watches for the app, and a first prompt to try.
   - **Waiting for Your App**: "Ask it the prompt below. It shows here once it reads a page." While waiting it checks
     every 10 seconds, for 5 minutes from when the view opened or **Check Now** was pressed, and only while the
     browser tab is showing; then **Stopped Checking**, with **Check Again**.
   - **Connected: <App>**, its last-seen line and pages read this week, once a connection that was not there when
     the view opened reads here (or one that was, reads again). **Manage in Insights** opens Insights.
     Checking stops.
   - A check that fails says "Could Not Check" with **Try Again**; what is on show stays.
   - The prompt, to copy: `Search my liveknowledge knowledgebase "<name>" and tell me in five lines what it covers.
Name the pages you read.`

**Already Connected**: the connections seen here in the last 30 days, as Insights counts them, each its icon,
name, how it connects and its chips as Insights draws them (**Reads**, **Suggests Edits**, then **Edits Unverified
Pages** or **Edits Any Page** as AI Editing allows), at most five, and **Manage in AI
Knowledge**. None yet: "No Apps Connected Yet", "An app shows here once it reads a page of this knowledgebase."

**Other Ways In**: the command line (`liveknowledge auth login`, `context`, `search`, to copy) and **Open API
Tokens** (Settings' Tokens page), with "A read-only token only reads, whatever is allowed here."

## What it costs

One `GET .../knowledge` when the view opens and one each check: at most 31 in 5 minutes, none while the browser tab
is hidden, none once connected. Each is the read Insights makes on opening ([Insights](insights.md) "The
view, as built"), measured in the blueprint.

## Share roles

| Action                                 | Editor | Participant | Viewer |
| -------------------------------------- | ------ | ----------- | ------ |
| Open Connect, follow the steps, copy   | yes    | yes         | yes    |
| Connect an app that reads              | yes    | yes         | yes    |
| Connect an app that suggests edits     | yes    | yes         | no     |
| Open AI Editing (how far agents write) | yes    | no          | no     |

Signed in only: a signed-out session gets the gate above. A knowledgebase kept Offline cannot be reached by any
app.

## Not built

- The status cannot see the sign-in itself: an app shows only once it reads a page here, so one that connected but
  was asked nothing stays "Waiting".
- ChatGPT's and the editors' flows are the Build with AI page's words, not checked against each app in this change.
