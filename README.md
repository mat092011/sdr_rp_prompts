# Neurobound prompts

The Markdown files in [prompts](prompts) are the editable sources for Neurobound's AI features. The gateway reads the generated bundle at `generated/prompts.json`.

## Build and check

With Bun installed and the [app's local gateway](https://github.com/mat092011/sdr_rp#run-locally) running on port 3001, run these commands from this repository.

```sh
bun install --frozen-lockfile
bun run check
```

For an offline check, clone the two repositories side by side and run the following commands in a POSIX shell from the prompts repository. The app's export script writes the contract into the ignored `contract/` directory.

```sh
(cd ../sdr_rp && bun gateway/scripts/export-prompt-contract.ts)
CONTRACT_FILE=contract/contract.json bun run check
```

To use the bundle, set `PROMPTS_DIR` in your gateway environment to the absolute path of this repository's `generated` directory and restart the gateway.

## License

The original prompt text, its generated representation and the project code are licensed under the [Apache License, Version 2.0](LICENSE).
