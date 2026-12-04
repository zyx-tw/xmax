# Change xmax with Codex

You can change [xmax.zyx.tw](https://xmax.zyx.tw) without writing code: tell Codex what you want to see, look at its pictures, and press Merge. The site updates by itself a few minutes later.

## Set up once

You need a GitHub account that the owner added to `zyx1121/xmax` as a collaborator, and a ChatGPT account.

1. Open the ChatGPT app (or [chatgpt.com/codex](https://chatgpt.com/codex)) and choose **Codex**.
2. Choose **Work in**, then **Cloud**, then **Select environment**, then **Create environment**.
3. Connect GitHub when it asks, and pick the repository `zyx1121/xmax`.
4. Select **Get started**. Codex reads the repository and prepares it. If it asks for an install script, tell it: `bash .codex/setup.sh`.
5. When it is done, select **Publish**.

## Make a wish

1. Start a new task in the `xmax` environment.
2. Say what you want, the way you would tell a friend. For example:
   - "Make the countdown bigger and gold."
   - "Add a falling heart animation when someone sticks a note."
   - "Change the button under a note to say Share in Chinese."
3. Codex changes the site, tests it and shows you pictures. Ask for changes until you like it ("smaller", "try blue").
4. Say **create a pr**. Codex opens a pull request and gives you a link.

## Put it live

1. Open the link. Wait until every check at the bottom has a green tick.
2. Press **Squash and merge**, then **Confirm**.
3. A few minutes later, open [xmax.zyx.tw](https://xmax.zyx.tw) and reload. Your change is there.

A red cross means a check failed: copy the link back to Codex and say "fix the failing check". You cannot merge until every check is green.

## What Codex cannot do here

- Move, add or remove things in the 3D scene, or change their colors. Those are drawn ahead of time in Blender on a GPU computer; ask the owner. Codex can still add effects on top, such as lights, tints or snow.
- Delete or edit visitors' notes. Ask the owner.

## Undo a change

Tell Codex "undo the change from <the pull request link>". It opens a new pull request that takes it back; merge it the same way.
