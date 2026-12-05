---
title: Install the CLI on macOS (Apple Silicon)
order: 12
---

# How to install the github CLI on macOS (Apple Silicon)

For Apple Silicon Macs (M1 and later).

## Option 1: manual download

1. Open the
   [latest release](https://github.com/hieudoanm/companion.github.com/releases/latest)
   and download `cli-github-aarch64-apple-darwin`.
2. Make it executable and move it onto your `PATH`:

   ```sh
   chmod +x cli-github-aarch64-apple-darwin
   mv cli-github-aarch64-apple-darwin /usr/local/bin/github
   # or ~/bin if /usr/local/bin is not on your PATH
   ```

3. Remove the Gatekeeper quarantine attribute if macOS blocks it:

   ```sh
   xattr -d com.apple.quarantine /usr/local/bin/github
   ```

4. Verify:

   ```sh
   github --version
   ```

## Option 2: build from source

```sh
git clone https://github.com/hieudoanm/companion.github.com
cd github.com
cargo build --release -p github-cli
cp target/release/github /usr/local/bin/
```

## Next step

Set a token — `GITHUB_TOKEN`, `GH_TOKEN`, or `gh auth token` — then run
`github dashboard`. See the [CLI reference](cli-reference.md).
