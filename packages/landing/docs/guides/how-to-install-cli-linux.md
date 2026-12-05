---
title: Install the CLI on Linux
order: 11
---

# How to install the github CLI on Linux

For x86_64 Linux distributions.

## Option 1: manual download

1. Open the
   [latest release](https://github.com/hieudoanm/companion.github.com/releases/latest)
   and download `cli-github-x86_64-unknown-linux-gnu`.
2. Make it executable and move it onto your `PATH`:

   ```sh
   chmod +x cli-github-x86_64-unknown-linux-gnu
   mv cli-github-x86_64-unknown-linux-gnu ~/.local/bin/github
   ```

3. Verify:

   ```sh
   github --version
   ```

## Option 2: build from source

```sh
git clone https://github.com/hieudoanm/companion.github.com
cd github.com
cargo build --release -p github-cli
cp target/release/github ~/.local/bin/
```

## Next step

Set a token — `GITHUB_TOKEN`, `GH_TOKEN`, or `gh auth token` — then run
`github dashboard`. See the [CLI reference](cli-reference.md).
